"""Acrescenta publicações tributárias de feeds públicos ao histórico do Hub."""
import argparse
import json
import ipaddress
import hashlib
import re
import socket
import sys
import textwrap
import unicodedata
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen
from atualizar_legislacao import acrescentar_normas, atualizar_projetos, confirmar_pendentes, integrar_publicacoes_dou, listar_normas
from classificar_noticias import classificar_noticia
from configuracao_coletores import carregar as carregar_configuracao
from relevancia_tributaria import normalizar

ARQUIVO = Path(__file__).resolve().parents[1] / "data" / "radar.json"
FONTES = {
    "Agência Brasil": "https://agenciabrasil.ebc.com.br/rss/economia/feed.xml",
    "Agência Câmara": "https://www2.camara.gov.br/agencia-app/agenciaCamaraRSS/ECONOMIA",
    "Agência Senado": "https://www12.senado.leg.br/noticias/rss.xml",
    "Portal Contábeis": "https://www.contabeis.com.br/rss/noticias/",
    "Receita Federal": "https://www.gov.br/receitafederal/pt-br/assuntos/noticias/RSS",
    "JOTA": "https://www.jota.info/feed",
    "ConJur": "https://conjur.com.br/feed/",
}
LIMITE_FEED = 5_000_000
LIMITE_HTML = 384_000
ARQUIVO_LOCAL = ARQUIVO.with_name("radar-local.js")
MEDIA = "{http://search.yahoo.com/mrss/}"
EXTENSAO_IMAGEM = re.compile(r"\.(?:avif|gif|jpe?g|png|webp)$", re.I)
IMAGEM_GENERICA = re.compile(r"(?:^|[/_.-])(?:logo(?:tipo)?|favicon|avatar|placeholder|default|pixel|tracker|sprite|icon(?:e)?|ads?|banner-publicidade)(?:[/_.-]|$)", re.I)
PAGINAS_NOTICIAS = {
    "CGIBS": "https://www.cgibs.gov.br/noticias",
    "Ministério da Fazenda": "https://www.gov.br/fazenda/pt-br/assuntos/noticias",
    "Conab": "https://www.gov.br/conab/pt-br/assuntos/noticias",
    "MAPA": "https://www.gov.br/agricultura/pt-br/assuntos/noticias",
}
PAGINACAO_AGRO = {"Conab": 20, "MAPA": 30}
NOTICIAS_AGRICOLAS = "https://www.noticiasagricolas.com.br/noticias/agronegocio.json"


class TextoHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.partes = []

    def handle_data(self, data):
        self.partes.append(data)


class MetadadosArtigo(HTMLParser):
    def __init__(self):
        super().__init__()
        self.imagens = {}
        self.meta = {}
        self.canonico = None
        self.jsonld = []
        self.script = None
        self.nivel_artigo = 0
        self.fotos_artigo = []

    def handle_starttag(self, tag, atributos):
        atributos = dict(atributos)
        if tag == "article":
            self.nivel_artigo += 1
        if tag == "img" and self.nivel_artigo:
            self.fotos_artigo.append(atributos.get("data-src") or atributos.get("src"))
        if tag == "script" and atributos.get("type") == "application/ld+json":
            self.script = []
        if tag == "link" and atributos.get("rel") == "canonical":
            self.canonico = atributos.get("href")
        if tag != "meta":
            return
        propriedade = (atributos.get("property") or atributos.get("name") or "").lower()
        self.meta.setdefault(propriedade, atributos.get("content"))
        if propriedade in {"og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src"}:
            self.imagens.setdefault(propriedade, atributos.get("content"))

    def handle_data(self, data):
        if self.script is not None:
            self.script.append(data)

    def handle_endtag(self, tag):
        if tag == "article":
            self.nivel_artigo = max(0, self.nivel_artigo - 1)
        if tag == "script" and self.script is not None:
            try:
                self.jsonld.append(json.loads("".join(self.script)))
            except ValueError:
                pass
            self.script = None


class LinksNoticias(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            href = dict(attrs).get("href")
            if href:
                self.links.append(href)


def dados_estruturados(dados):
    if isinstance(dados, list):
        for item in dados:
            yield from dados_estruturados(item)
    elif isinstance(dados, dict):
        tipos = dados.get("@type", "")
        if isinstance(tipos, str):
            tipos = [tipos]
        if any(tipo.endswith("Article") or tipo == "BlogPosting" for tipo in tipos):
            yield dados
        yield from dados_estruturados(dados.get("@graph"))


def imagens_estruturadas(valor):
    if isinstance(valor, str):
        yield valor
    elif isinstance(valor, list):
        for item in valor:
            yield from imagens_estruturadas(item)
    elif isinstance(valor, dict):
        yield valor.get("contentUrl") or valor.get("url")


def texto_limpo(valor):
    leitor = TextoHTML()
    leitor.feed(valor if isinstance(valor, str) else "")
    leitor.close()
    return " ".join(" ".join(leitor.partes).split())


def momento_publicacao(valor):
    if not isinstance(valor, str):
        return None
    try:
        return datetime.fromisoformat(valor)
    except ValueError:
        try:
            return parsedate_to_datetime(valor)
        except (ValueError, TypeError, OverflowError):
            return None


def dia_publicacao(valor):
    momento = momento_publicacao(valor)
    return momento.date().isoformat() if momento else None


def hora_publicacao(valor):
    momento = momento_publicacao(valor)
    if momento and isinstance(valor, str) and re.search(r"\d{2}:\d{2}", valor):
        return momento.isoformat()
    return None


def chave_url(url):
    partes = urlsplit(url)
    parametros = [
        (chave, valor)
        for chave, valor in parse_qsl(partes.query, keep_blank_values=True)
        if not chave.lower().startswith("utm_")
        and chave.lower() not in {"fbclid", "gclid", "trk"}
    ]
    dominio = partes.netloc.lower().removeprefix("www.")
    caminho = partes.path.rstrip("/").removeprefix("/google/amp")
    return dominio, caminho, urlencode(sorted(parametros))


def url_imagem(valor, base):
    if not isinstance(valor, str) or not valor.strip():
        return None
    try:
        url = urljoin(base, valor.strip())
        partes = urlsplit(url)
        if partes.scheme in {"http", "https"} and partes.hostname and not partes.username and not IMAGEM_GENERICA.search(partes.path):
            return url
    except ValueError:
        pass
    return None


def imagem_feed(item, base):
    candidatos = [
        (no, no.get("url"), no.get("medium") == "image")
        for no in item.iter(MEDIA + "content")
    ]
    candidatos.extend((no, no.get("url"), False) for no in item.findall("{*}enclosure"))
    candidatos.extend(
        (no, no.get("href"), False) for no in item.findall("{*}link")
        if no.get("rel") == "enclosure"
    )
    candidatos.extend((no, no.get("url"), True) for no in item.iter(MEDIA + "thumbnail"))
    for no, valor, imagem in candidatos:
        url = url_imagem(valor, base)
        if not url:
            continue
        tipo = no.get("type", "").lower()
        if imagem or tipo.startswith("image/") or (not tipo and EXTENSAO_IMAGEM.search(urlsplit(url).path)):
            yield url


def ler_artigo(url):
    # Só consulta páginas dos portais cadastrados para completar as fotos.
    dominios = {urlsplit(endereco).hostname.removeprefix("www.") for endereco in (*FONTES.values(), *PAGINAS_NOTICIAS.values())}
    if urlsplit(url).hostname.removeprefix("www.") not in dominios:
        return None
    try:
        requisicao = Request(url, headers={"User-Agent": "HubTributario-RSS/1.0"})
        with urlopen(requisicao, timeout=7) as resposta:
            if resposta.headers.get_content_type() not in {"text/html", "application/xhtml+xml"}:
                return None
            base = resposta.geturl()
            html = resposta.read(LIMITE_HTML).decode(resposta.headers.get_content_charset() or "utf-8", errors="replace")
        leitor = MetadadosArtigo()
        leitor.feed(html)
        leitor.data_publicacao = re.search(r"(?:Publicado em|Publicação:)\s*(\d{2}/\d{2}/\d{4})", texto_limpo(html))
        return leitor, base
    except (OSError, ValueError, LookupError):
        pass
    return None


def destino_publico(url):
    partes = urlsplit(url)
    if partes.scheme not in {"https", "http"} or partes.username or partes.port not in {None, 80, 443}:
        return False
    return all(ipaddress.ip_address(item[4][0]).is_global
               for item in socket.getaddrinfo(partes.hostname, partes.port or (443 if partes.scheme == "https" else 80)))


class RedirecionamentoPublico(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not destino_publico(newurl):
            raise ValueError("Destino de imagem inválido")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def imagem_valida(url):
    try:
        if not destino_publico(url):
            return False
        pedido = Request(url, headers={"User-Agent": "HubTributario-Radar/1.0", "Range": "bytes=0-255"})
        with build_opener(RedirecionamentoPublico()).open(pedido, timeout=6) as resposta:
            trecho = resposta.read(256)
        if trecho.startswith(b"\x89PNG\r\n\x1a\n"):
            return len(trecho) >= 24 and min(int.from_bytes(trecho[16:20], "big"), int.from_bytes(trecho[20:24], "big")) >= 80
        if trecho.startswith((b"GIF87a", b"GIF89a")):
            return len(trecho) >= 10 and min(int.from_bytes(trecho[6:8], "little"), int.from_bytes(trecho[8:10], "little")) >= 80
        return (
            trecho.startswith(b"\xff\xd8\xff")
            or (trecho.startswith(b"RIFF") and trecho[8:12] == b"WEBP")
            or (trecho[4:8] == b"ftyp" and (b"avif" in trecho[:40] or b"avis" in trecho[:40]))
        )
    except (OSError, ValueError):
        return False


def enriquecer(item, pagina=None):
    candidatos = list(item.pop("_imagensFeed", []))
    foto = next((url for url in candidatos[:4] if imagem_valida(url)), None)
    pagina = pagina or (ler_artigo(item["url"]) if not foto else None)
    if pagina:
        leitor, base = pagina
        canonico = url_imagem(leitor.canonico, base)
        if canonico and chave_url(canonico)[0] == chave_url(base)[0]:
            item["canonico"] = canonico
        if not foto:
            candidatos = list(leitor.imagens.values())
            for artigo in dados_estruturados(leitor.jsonld):
                candidatos.extend(imagens_estruturadas(artigo.get("image")))
            candidatos.extend(leitor.fotos_artigo)
            urls = dict.fromkeys(url for valor in candidatos if (url := url_imagem(valor, base)))
            foto = next((url for url in list(urls)[:4] if imagem_valida(url)), None)
    if foto:
        item["imagem"] = foto
    return item


def ler_feed(xml, fonte, endereco):
    raiz = ET.fromstring(xml)
    if raiz.tag.rsplit("}", 1)[-1] not in {"rss", "feed", "RDF"}:
        raise ValueError("A resposta não é um feed RSS ou Atom.")

    for item in raiz.findall(".//{*}item") + raiz.findall("./{*}entry"):
        titulo = texto_limpo(item.findtext("{*}title"))
        resumo = texto_limpo(
            item.findtext("{*}description") or item.findtext("{*}summary")
        )
        classificacao = classificar_noticia(titulo, resumo)
        if not titulo or not classificacao["radares"]:
            continue

        publicado = item.findtext("{*}pubDate") or item.findtext("{*}published") or item.findtext("{*}date") or ""
        data = dia_publicacao(publicado)
        link = next(
            (no.get("href") or no.text for no in item.findall("{*}link")
             if no.get("rel", "alternate") == "alternate" and (no.get("href") or no.text)),
            "",
        )
        if not data or not link.strip():
            continue
        try:
            url = urljoin(endereco, link.strip())
            partes = urlsplit(url)
            if partes.scheme not in {"http", "https"} or not partes.hostname:
                continue
        except ValueError:
            continue

        artigo = {
            "data": data,
            "fonte": fonte,
            "titulo": titulo,
            "resumo": textwrap.shorten(resumo, width=220, placeholder="…")
            or "Leia a publicação no portal de origem.",
            "url": urlunsplit(partes._replace(fragment="")),
            **classificacao,
        }
        if horario := hora_publicacao(publicado):
            artigo["publicadoEm"] = horario
        guid = item.findtext("{*}guid") or item.findtext("{*}id")
        artigo["id"] = id_noticia(fonte, guid or repr(chave_url(artigo["url"])))
        imagens = list(dict.fromkeys(imagem_feed(item, endereco)))
        if imagens:
            artigo["_imagensFeed"] = imagens
        yield artigo


def coletar(fonte, endereco):
    requisicao = Request(endereco, headers={"User-Agent": "HubTributario-RSS/1.0"})
    with urlopen(requisicao, timeout=25) as resposta:
        xml = resposta.read(LIMITE_FEED + 1)
        endereco_final = resposta.geturl()
    if len(xml) > LIMITE_FEED:
        raise ValueError("Feed excede o limite de tamanho.")
    return list(ler_feed(xml, fonte, endereco_final))


def coletar_noticias_agricolas():
    requisicao = Request(NOTICIAS_AGRICOLAS, headers={"User-Agent": "HubTributario/1.0"})
    with urlopen(requisicao, timeout=15) as resposta:
        lista = json.loads(resposta.read(LIMITE_FEED))["noticias"]
    for bruto in lista[:50]:
        titulo = texto_limpo(bruto.get("assunto"))
        resumo = texto_limpo(bruto.get("lead") or bruto.get("materia"))
        classe = classificar_noticia(titulo, resumo)
        url = bruto.get("link", "")
        partes = urlsplit(url)
        publicacao = bruto.get("data", "")
        data = dia_publicacao(publicacao)
        if not titulo or not data or not classe["radares"] or partes.scheme != "https" or partes.hostname != "www.noticiasagricolas.com.br":
            continue
        item = {"id": id_noticia("Notícias Agrícolas", repr(chave_url(url))), "data": data,
                "fonte": "Notícias Agrícolas", "titulo": titulo, "url": url, **classe,
                "resumo": textwrap.shorten(resumo, width=170, placeholder="…") or "Leia no portal de origem."}
        if momento := hora_publicacao(publicacao):
            item["publicadoEm"] = momento
        fotos = [url_imagem(bruto.get(campo), url) for campo in ("foto", "foto_facebook")]
        item["_imagensFeed"] = list(dict.fromkeys(foto for foto in fotos if foto))
        yield item


def id_noticia(fonte, identificador):
    return hashlib.sha256((fonte + "\n" + identificador).encode()).hexdigest()[:24]


def ler_noticia_pagina(fonte, url):
    pagina = ler_artigo(url)
    if not pagina:
        return None
    leitor, _ = pagina
    artigo = next(dados_estruturados(leitor.jsonld), {})
    titulo = texto_limpo(leitor.meta.get("og:title") or artigo.get("headline"))
    resumo = texto_limpo(leitor.meta.get("og:description") or artigo.get("description"))
    publicado = leitor.meta.get("article:published_time") or artigo.get("datePublished") or ""
    data = dia_publicacao(publicado)
    if not data and leitor.data_publicacao:
        data = datetime.strptime(leitor.data_publicacao[1], "%d/%m/%Y").date().isoformat()
    classificacao = classificar_noticia(titulo, resumo)
    if not titulo or not data or not classificacao["radares"]:
        return None
    noticia = {
        "data": data, "fonte": fonte, "titulo": titulo, "url": url,
        "resumo": textwrap.shorten(resumo, width=220, placeholder="…") or "Leia a publicação no portal de origem.",
        "id": id_noticia(fonte, repr(chave_url(url))),
        **classificacao,
    }
    if horario := hora_publicacao(publicado):
        noticia["publicadoEm"] = horario
    return enriquecer(noticia, pagina)


def links_de_noticias(fonte, endereco, conhecidos):
    requisicao = Request(endereco, headers={"User-Agent": "HubTributario-Radar/1.0"})
    with urlopen(requisicao, timeout=15) as resposta:
        html = resposta.read(LIMITE_FEED).decode(resposta.headers.get_content_charset() or "utf-8", errors="replace")
    parser = LinksNoticias()
    parser.feed(html)
    urls = {}
    for href in parser.links:
        url = urljoin(endereco, href)
        partes = urlsplit(url)
        if partes.hostname != urlsplit(endereco).hostname or partes.scheme != "https":
            continue
        slug = partes.path.strip("/").split("/")[-1]
        if fonte in PAGINACAO_AGRO:
            prefixo = urlsplit(PAGINAS_NOTICIAS[fonte]).path.rstrip("/") + "/"
            aceita = partes.path.startswith(prefixo) and slug not in {"ultimas-noticias-conab", "2026", "2025"}
        else:
            aceita = re.search(r"(?:reforma|tribut|cnpj|dere|ib[s]|cbs|rurais|rural|cooperativ|icms)", slug, re.I)
        if aceita and len(slug) > 20:
            if "/noticias/" in partes.path or fonte == "CGIBS":
                chave = chave_url(url)
                if chave not in conhecidos:
                    urls.setdefault(chave, url)
    return urls


def coletar_pagina(fonte, endereco, conhecidos, paginas=1):
    urls = {}
    for pagina in range(paginas if fonte in PAGINACAO_AGRO else 1):
        url = endereco if not pagina else endereco + "?b_start:int=" + str(pagina * PAGINACAO_AGRO[fonte])
        try:
            urls.update(links_de_noticias(fonte, url, conhecidos))
        except OSError:
            if not urls:
                raise
            break
    limite = 12 if fonte not in PAGINACAO_AGRO else PAGINACAO_AGRO[fonte] * paginas
    with ThreadPoolExecutor(max_workers=6) as executor:
        return [item for item in executor.map(lambda url: ler_noticia_pagina(fonte, url), list(urls.values())[:limite]) if item]


def acrescentar(historico, artigos):
    def chaves(item):
        fonte = " ".join(re.findall(r"\w+", item["fonte"].casefold()))
        titulo = unicodedata.normalize("NFKD", item["titulo"].casefold())
        titulo = "".join(letra for letra in titulo if not unicodedata.combining(letra))
        yield ("url", chave_url(item["url"]))
        if item.get("canonico"):
            yield ("url", chave_url(item["canonico"]))
        if item.get("id"):
            yield ("id", item["id"])
        yield ("titulo", fonte, item["data"], " ".join(re.findall(r"\w+", titulo)))

    existentes = {chave: item for grupo in historico.values() for item in grupo for chave in chaves(item)}
    novas = atualizadas = 0
    for item in artigos:
        chaves_item = list(chaves(item))
        anterior = next((existentes[chave] for chave in chaves_item if chave in existentes), None)
        if anterior is not None:
            mudou = False
            for campo in ("imagem", "id", "canonico", "publicadoEm"):
                if item.get(campo) and not anterior.get(campo):
                    anterior[campo] = item[campo]
                    mudou = True
            for campo in ("radares", "assuntos"):
                valores = sorted(set(anterior.get(campo, [])) | set(item.get(campo, [])))
                if valores and valores != anterior.get(campo):
                    anterior[campo] = valores
                    mudou = True
            if mudou:
                atualizadas += 1
            existentes.update((chave, anterior) for chave in chaves_item)
            continue
        historico.setdefault(item["data"], []).append(item)
        existentes.update((chave, item) for chave in chaves_item)
        novas += 1
    return novas, atualizadas


def validar(dados):
    def url_valida(url):
        if not isinstance(url, str):
            return False
        endereco = urlsplit(url)
        return endereco.scheme in {"http", "https"} and bool(endereco.hostname) and not endereco.username

    grupos = dados["noticias"]
    if not isinstance(grupos, dict) or not isinstance(dados["normas"], list) or not isinstance(dados["projetos"], list):
        raise ValueError("Formato do acervo inválido")
    ids = set()
    for dia, grupo in grupos.items():
        if datetime.strptime(dia, "%Y-%m-%d").date().isoformat() != dia or not isinstance(grupo, list):
            raise ValueError(f"Grupo inválido: {dia}")
        for item in grupo:
            if item["data"] != dia or not all(isinstance(item[campo], str) and item[campo] for campo in ("titulo", "fonte", "resumo")) or not url_valida(item["url"]):
                raise ValueError(f"Notícia inválida em {dia}")
            if item.get("imagem") and not url_valida(item["imagem"]):
                raise ValueError(f"Imagem inválida em {dia}")
            radares = item.get("radares", [])
            if not isinstance(radares, list) or any(radar not in ("tributario", "agro") for radar in radares):
                raise ValueError(f"Classificação de notícias inválida em {dia}")
            if item.get("publicadoEm") and dia_publicacao(item["publicadoEm"]) != dia:
                raise ValueError(f"Horário de notícia incompatível com a data em {dia}")
    for item in [*dados["normas"], *dados["projetos"]]:
        datetime.strptime(item["data"], "%Y-%m-%d")
        link_valido = url_valida(item.get("url")) if item.get("url") else bool(item.get("dou")) and "casa" not in item
        if not all(item[campo] for campo in ("tipo", "numero", "assunto")) or not link_valido:
            raise ValueError("Registro legislativo inválido")
        if item.get("id"):
            if item["id"] in ids:
                raise ValueError(f"Identificador repetido: {item['id']}")
            ids.add(item["id"])
        if "versoes" in item:
            versoes = item["versoes"]
            if (not isinstance(versoes, list)
                    or any(not isinstance(v, dict) or not v.get("rotulo") or not url_valida(v.get("url")) for v in versoes)
                    or sum(v.get("atual") is True for v in versoes) != 1):
                raise ValueError("Histórico de versões inválido")
        if "casa" in item:
            datetime.strptime(item["movimentacao"], "%Y-%m-%d")
            if not item["casa"] or not item["situacao"] or not item["id"]:
                raise ValueError("Dados da proposição incompletos")
    for item in dados["normas"]:
        ids_publicacoes = set()
        for publicacao in item.get("dou", []):
            if (not publicacao.get("id") or publicacao["id"] in ids_publicacoes or not publicacao.get("secao")
                    or (publicacao.get("url") and not url_valida(publicacao["url"]))):
                raise ValueError(f"Referência ao DOU inválida: {item['numero']}")
            datetime.strptime(publicacao["data"], "%Y-%m-%d")
            ids_publicacoes.add(publicacao["id"])
        chaves_relacao = set()
        for relacao in item.get("relacoes", []):
            tipo, destino = relacao.get("tipo"), relacao.get("destino")
            chave = tipo, destino or relacao.get("url")
            if (tipo not in {"altera", "regulamenta", "revoga", "retifica", "complementa", "aprova", "sucede", "remete", "noticia"}
                    or chave in chaves_relacao
                    or (destino and (destino not in ids or destino == item.get("id")))
                    or (not destino and (not relacao.get("numero") or not url_valida(relacao.get("url"))))):
                raise ValueError(f"Relação documental inválida: {item['numero']}")
            chaves_relacao.add(chave)
        for texto in item.get("textosOficiais", []):
            if not texto.get("rotulo") or not url_valida(texto.get("url")):
                raise ValueError(f"Texto oficial inválido: {item['numero']}")
    datetime.fromisoformat(dados["atualizadoEm"].replace("Z", "+00:00"))


def gravar(dados):
    validar(dados)
    conteudo = json.dumps(dados, ensure_ascii=False, indent=2)
    for caminho, texto in (
        (ARQUIVO, conteudo + "\n"),
        (ARQUIVO_LOCAL, "// Gerado a partir de radar.json.\nwindow.radarLocal = " + conteudo + ";\n"),
    ):
        temporario = caminho.with_suffix(caminho.suffix + ".tmp")
        temporario.write_text(texto, encoding="utf-8")
        temporario.replace(caminho)


def aplicar_diretrizes(item, regras):
    texto = normalizar(item["titulo"] + " " + item["resumo"])
    for regra in regras:
        categoria = regra.get("categoria")
        termos = regra.get("expressoes")
        if categoria not in item["radares"] or not isinstance(termos, list):
            continue
        if not any(isinstance(t, str) and len(normalizar(t).strip()) >= 5
                   and normalizar(t).strip() in texto for t in termos):
            continue
        if regra.get("acao") == "excluir":
            item["radares"].remove(categoria)
        elif "Prioridade editorial" not in item.setdefault("assuntos", []):
            item["assuntos"].append("Prioridade editorial")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--validar", action="store_true")
    parser.add_argument("--inlabs", type=Path)
    parser.add_argument("--historico-noticias", action="store_true")
    parser.add_argument("--modo", choices=("tudo", "tributario", "agro", "legislacao", "documentacao", "diagnostico"), default="tudo")
    argumentos = parser.parse_args()
    dados = json.loads(ARQUIVO.read_text(encoding="utf-8"))
    if argumentos.validar:
        validar(dados)
        local = ARQUIVO_LOCAL.read_text(encoding="utf-8").split("window.radarLocal = ", 1)[1].strip().removesuffix(";")
        if json.loads(local) != dados:
            sys.exit("A cópia local do Radar difere do histórico.")
        return
    configuracao = carregar_configuracao()
    modo = argumentos.modo
    consultar_noticias = modo in {"tudo", "tributario", "agro", "diagnostico"}
    consultar_normas = modo in {"tudo", "legislacao", "documentacao"}
    artigos = []
    limites = {}
    sucessos = 0

    def fontes_ativas(conjunto):
        for fonte, endereco in conjunto.items():
            if modo == "diagnostico":
                yield fonte, endereco
                continue
            categorias = configuracao.categorias(endereco)
            if categorias is not None:
                limites[fonte] = categorias
                if not set(categorias) & ({"agro", "tributario"} if modo == "tudo" else {modo}):
                    continue
            yield fonte, endereco

    for fonte, endereco in fontes_ativas(FONTES if consultar_noticias else {}):
        try:
            recebidos = list(coletar(fonte, endereco))
            artigos.extend(recebidos)
            print(f"Fonte de notícias {fonte}: {len(recebidos)} item(ns) pertinente(s).")
            sucessos += 1
        except (OSError, ValueError, ET.ParseError) as erro:
            print(f"Falha em {fonte}: {erro}", file=sys.stderr)
    if list(fontes_ativas({"Notícias Agrícolas": NOTICIAS_AGRICOLAS} if consultar_noticias else {})):
        try:
            recebido = list(coletar_noticias_agricolas())
            artigos.extend(recebido)
            sucessos += 1
            print(f"Fonte Notícias Agrícolas: {len(recebido)} item(ns) pertinente(s).")
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as erro:
            print(f"Falha em Notícias Agrícolas: {erro}", file=sys.stderr)
    conhecidos = {chave_url(item["url"]): item for grupo in dados["noticias"].values() for item in grupo}
    for fonte, endereco in fontes_ativas(PAGINAS_NOTICIAS if consultar_noticias else {}):
        try:
            recebidos = coletar_pagina(fonte, endereco, conhecidos, paginas=8 if argumentos.historico_noticias else 1)
            artigos.extend(recebidos)
            print(f"Fonte de notícias {fonte}: {len(recebidos)} item(ns) pertinente(s).")
            sucessos += 1
        except (OSError, ValueError, LookupError) as erro:
            print(f"Falha na página de notícias de {fonte}: {erro}", file=sys.stderr)
    if modo == "diagnostico":
        print(f"Diagnóstico em {datetime.now(timezone.utc).isoformat()}: {sucessos}/{1+len(FONTES)+len(PAGINAS_NOTICIAS)} fontes responderam. Sem gravação.")
        if sucessos < 1 + len(FONTES) + len(PAGINAS_NOTICIAS):
            print("::warning::Uma ou mais fontes indisponíveis. Consulte os registros acima.")
        return
    com_imagem = {chave for chave, item in conhecidos.items() if item.get("imagem")}
    candidatos = {
        chave_url(item["url"]): item for item in artigos
        if chave_url(item["url"]) not in com_imagem and not item.get("imagem")
    }
    pendentes = list(candidatos.values())[:30]
    with ThreadPoolExecutor(max_workers=6) as executor:
        list(executor.map(enriquecer, pendentes))
    for item in artigos:
        item.pop("_imagensFeed", None)
    for grupo in dados["noticias"].values():
        for registro in grupo:
            if "radares" not in registro:
                registro.update(classificar_noticia(registro["titulo"], registro["resumo"]))
    limite_historico = (datetime.now(timezone.utc).date() - timedelta(days=59)).isoformat()
    for item in artigos:
        if item["fonte"] in limites:
            item["radares"] = [r for r in item["radares"] if r in limites[item["fonte"]]]
        aplicar_diretrizes(item, configuracao.diretrizes)
    artigos = [item for item in artigos if item["data"] >= limite_historico and item["radares"]
               and (modo == "tudo" or modo in item["radares"])]
    novas, atualizadas = acrescentar(dados["noticias"], artigos)
    candidatas = listar_normas(datetime.now(timezone.utc).year) if consultar_normas else ()
    if modo == "documentacao":
        candidatas = (n for n in candidatas if n.get("versoes") or n.get("tipo") in {"Ato Técnico Conjunto", "Nota Técnica", "Informe Técnico"})
    normas = acrescentar_normas(dados["normas"], candidatas)
    if argumentos.inlabs and modo in {"tudo", "legislacao"}:
        try:
            publicacoes = json.loads(argumentos.inlabs.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            print("INLabs: metadados indisponíveis; demais fontes preservadas.", file=sys.stderr)
        else:
            resumo = integrar_publicacoes_dou(dados["normas"], publicacoes)
            normas += resumo["novos"] + resumo["atualizados"]
            print("INLabs incorporação: " + json.dumps(resumo, ensure_ascii=False, sort_keys=True))
    projetos = atualizar_projetos(dados["projetos"]) + confirmar_pendentes(dados) if modo in {"tudo", "legislacao"} else 0
    if sucessos or normas or projetos:
        dados["atualizadoEm"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        dados["noticias"] = dict(sorted(dados["noticias"].items(), reverse=True))
        gravar(dados)
    elif consultar_noticias:
        sys.exit("Nenhuma atualização bem-sucedida. O acervo foi preservado.")
    print(f"{novas} notícia(s), {atualizadas} notícia(s) enriquecida(s), {normas} norma(s), "
          f"{projetos} projeto(s) atualizado(s). Fontes de notícias consultadas: {sucessos}/{1 + len(FONTES) + len(PAGINAS_NOTICIAS)}.")


if __name__ == "__main__":
    main()
