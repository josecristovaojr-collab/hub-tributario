"""Coleta complementar do DOU. A etapa autenticada escreve apenas metadados."""
import argparse
from collections import Counter
from datetime import date, datetime, timedelta
from hashlib import sha256
from html.parser import HTMLParser
from http.cookiejar import CookieJar
from io import BytesIO
import json
import os
from pathlib import Path
import re
from time import monotonic
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit, urlunsplit
from urllib.request import HTTPCookieProcessor, HTTPRedirectHandler, Request, build_opener
import xml.etree.ElementTree as ET
from zipfile import BadZipFile, ZipFile
from zoneinfo import ZoneInfo

from atualizar_legislacao import TITULO, data_ato, normalizar
from relevancia_tributaria import classificar


ORIGEM = "https://inlabs.in.gov.br"
SECOES = ("DO1", "DO1E", "DO2", "DO2E", "DO3", "DO3E")
MAX_ZIP = 64 * 1024 * 1024
MAX_XML = 8 * 1024 * 1024
TIPOS = {
    "emenda constitucional": "Emenda Constitucional", "lei complementar": "Lei Complementar",
    "lei": "Lei Ordinária", "medida provisoria": "Medida Provisória", "decreto": "Decreto",
    "ato conjunto": "Ato Conjunto", "ato tecnico conjunto": "Ato Técnico Conjunto",
    "resolucao": "Resolução", "portaria": "Portaria", "portaria conjunta": "Portaria",
    "instrucao normativa": "Instrução Normativa", "convenio icms": "Convênio ICMS",
    "ajuste sinief": "Ajuste SINIEF", "protocolo icms": "Protocolo ICMS", "ato cotepe": "Ato COTEPE",
    "ato declaratorio": "Ato Declaratório", "ato declaratorio executivo": "Ato Declaratório Executivo",
}
RELACOES = {"altera": "altera", "revoga": "revoga", "regulamenta": "regulamenta", "retifica": "retifica"}


class SemRedirecionamentoExterno(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not newurl.startswith(ORIGEM + "/"):
            raise URLError("Redirecionamento fora do INLabs")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class TextoHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.partes = []

    def handle_data(self, data):
        self.partes.append(data)


def texto(no, campo):
    elemento = next((filho for filho in no.iter() if filho.tag.rsplit("}", 1)[-1] == campo), None)
    if elemento is None:
        return ""
    parser = TextoHTML()
    parser.feed(" ".join(elemento.itertext()))
    return " ".join(" ".join(parser.partes).split())


def arquivos_listados(html, dia):
    # O índice pode anunciar suplementos ou extras com sufixo adicional.
    padrao = rf"{re.escape(dia)}-DO[123][A-Z0-9_-]*\.zip"
    return sorted(set(re.findall(padrao, html, re.I)), key=lambda nome: ("-DO1" not in nome.upper(), nome))


def referencia_certificada(valor):
    partes = urlsplit(valor)
    if partes.username or partes.password or partes.scheme not in {"http", "https"}:
        return None
    if partes.hostname == "pesquisa.in.gov.br" and partes.path == "/imprensa/jsp/visualiza/index.jsp":
        campos = parse_qs(partes.query)
        if {"data", "jornal", "pagina"} <= campos.keys():
            consulta = urlencode({k: campos[k][0] for k in ("data", "jornal", "pagina")})
            return urlunsplit(("https", partes.hostname, partes.path, consulta, ""))
    if partes.hostname in {"in.gov.br", "www.in.gov.br"} and "/web/dou/-/" in partes.path:
        if partes.path.rstrip("/").split("/")[-1]:
            return urlunsplit(("https", "www.in.gov.br", partes.path, "", ""))
    return None


def identidade_titulo(titulo, ano):
    linha = normalizar(titulo)
    especie = TITULO.match(linha)
    if not especie or especie["tipo"] not in TIPOS:
        return None
    numero = especie["numero"].replace(".", "")
    ano_titulo = especie["ano"]
    if ano_titulo:
        ano = ("20" + ano_titulo if len(ano_titulo) == 2 else ano_titulo)
    emissor = especie["orgao"].strip(" /-,")
    return TIPOS[especie["tipo"]], numero, str(ano), emissor


def interpretar_xml(conteudo, dia, secao, auditoria=None):
    if re.search(br"<!\s*(?:DOCTYPE|ENTITY)\b", conteudo, re.I):
        raise ValueError("Declaração XML não permitida")
    raiz = ET.fromstring(conteudo)
    artigos = [no for no in raiz.iter() if no.tag.rsplit("}", 1)[-1] == "article"]
    if not artigos:
        raise ValueError("Arquivo sem artigos do DOU")
    for artigo in artigos:
        meta = artigo.attrib
        titulo = texto(artigo, "Identifica") or meta.get("name", "")
        ementa = texto(artigo, "Ementa")
        corpo = texto(artigo, "Texto")
        orgao = meta.get("artCategory", "")
        especie = normalizar(" ".join((meta.get("artType", ""), titulo, meta.get("artNotes", ""))))
        data = data_ato(meta.get("pubDate", "")) or meta.get("pubDate", "") or dia
        datetime.fromisoformat(data)
        publicacao = "retificação" if "retificac" in especie else "republicação" if "republicac" in especie else ""
        descricao = ementa or corpo[:800]
        descricao = re.sub(r"\b\d{3}\.\d{3}\.\d{3}-\d{2}\b", "[CPF omitido]", descricao)
        descricao = re.sub(r"\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b", "[e-mail omitido]", descricao)
        identificador = meta.get("id", "") or meta.get("idMateria", "")
        if not re.fullmatch(r"[0-9]{1,30}", identificador):
            identificador = sha256((titulo + data + orgao + corpo).encode()).hexdigest()[:24]
        titulo_classificacao = " ".join((meta.get("artType", ""), titulo))
        decisao = classificar(titulo_classificacao, ementa, corpo, orgao, meta.get("pubName") or secao)
        if auditoria is not None:
            auditoria.append({"id": identificador, "data": data, "secao": meta.get("pubName") or secao, **decisao})
        if not descricao or decisao["resultado"] != "relevante":
            yield None
            continue
        ident = identidade_titulo(titulo, data[:4])
        if not ident and publicacao:
            alvo = TITULO.search(normalizar(corpo[:1500]))
            if alvo:
                trecho = normalizar(corpo[:1500])[alvo.start():]
                data_ato_alvo = data_ato(trecho[:220])
                if data_ato_alvo or alvo["ano"]:
                    ident = identidade_titulo(trecho, (data_ato_alvo or data)[:4])
        url = referencia_certificada(meta.get("pdfPage", ""))
        if not ident and not publicacao:
            yield None
            continue
        tipo, numero, ano, emissor = ident or (publicacao.title(), identificador, data[:4], "")
        nome = f"{emissor.upper() or tipo} nº {numero}/{ano}" if ident else publicacao.title() + " · " + titulo
        item = {
            "id": "inlabs:" + identificador, "tipo": tipo, "numero": nome, "data": data,
            "assunto": descricao[:1000], "fonte": "Diário Oficial da União", "orgao": orgao[:200],
            "situacao": "Publicado no Diário Oficial da União. Consulte o texto certificado para vigência e efeitos.",
            "dou": [{"id": identificador, "data": data, "secao": meta.get("pubName") or secao,
                     "edicao": meta.get("editionNumber", "")[:24], "pagina": meta.get("numberPage", "")[:24],
                     "natureza": publicacao or "publicação original", **({"url": url} if url else {})}],
        }
        if url:
            item["url"] = url
        if publicacao and ident:
            item["retificacaoDou"] = True
        vinculo = re.match(r"^(altera|revoga|regulamenta|retifica)\s+(?:a|o)\s+(.+)", normalizar(descricao))
        if vinculo and (alvo := identidade_titulo(vinculo[2], (data_ato(vinculo[2][:180]) or data)[:4])):
            if data_ato(vinculo[2][:180]) or re.search(r"\d/\d{4}\b", vinculo[2][:150]):
                item["alvoDou"] = [RELACOES[vinculo[1]], *alvo]
        yield item


def ler_zip(conteudo, dia, secao, estatisticas, auditoria=None):
    itens = []
    with ZipFile(BytesIO(conteudo)) as arquivo:
        xmls = [info for info in arquivo.infolist() if info.filename.lower().endswith(".xml") and not info.is_dir()]
        if not xmls or len(xmls) > 12000 or sum(info.file_size for info in xmls) > 256 * 1024 * 1024:
            raise ValueError("Limite de XMLs excedido ou ZIP sem XML")
        for info in xmls:
            try:
                if info.file_size > MAX_XML:
                    raise ValueError("XML acima do limite")
                for item in interpretar_xml(arquivo.read(info), dia, secao, auditoria):
                    estatisticas["processados"] += 1
                    if item:
                        itens.append(item)
            except (ET.ParseError, ValueError, OSError, BadZipFile, RuntimeError):
                estatisticas["xml_invalidos"] += 1
    return itens


def coletar(email, senha, inicio, dias, hashes, limite_segundos=510, auditoria=None,
            historico=False, secoes=SECOES):
    estatisticas = Counter()
    registros = []
    cookies = CookieJar()
    cliente = build_opener(SemRedirecionamentoExterno(), HTTPCookieProcessor(cookies))
    prazo = monotonic() + limite_segundos
    payload = urlencode({"email": email, "password": senha}).encode()
    try:
        with cliente.open(Request(ORIGEM + "/logar.php", data=payload), timeout=15) as resposta:
            # O cookie de sessão, seguido de acesso ao índice, confirma o login.
            retorno = normalizar(resposta.read(100_000).decode("utf-8", "replace"))
    except HTTPError as erro:
        print("INLabs: autenticação recusada." if erro.code in {401, 403} else f"INLabs: serviço indisponível no login (HTTP {erro.code}).")
        return registros, estatisticas
    except (URLError, OSError, ValueError):
        print("INLabs: serviço indisponível durante a autenticação.")
        return registros, estatisticas
    if not any(cookie.name == "inlabs_session_cookie" for cookie in cookies):
        invalido = re.search(r"(senha|credenciais|login).{0,35}(incorret|invalid|nao confere)", retorno)
        print("INLabs: credenciais recusadas." if invalido else
              "INLabs: autenticação não confirmada; serviço não concedeu sessão.")
        return registros, estatisticas
    autenticado = False
    for intervalo in range(dias):
        dia = (inicio - timedelta(days=intervalo)).isoformat()
        if historico and hashes.get(f"lote:{dia}:{','.join(secoes)}") == "concluido":
            estatisticas["dias_ja_concluidos"] += 1
            continue
        if monotonic() > prazo:
            break
        indice = ORIGEM + "/index.php?" + urlencode({"p": dia})
        try:
            with cliente.open(indice, timeout=12) as resposta:
                if urlsplit(resposta.geturl()).path == "/acessar.php":
                    print("INLabs: autenticação recusada ou sessão expirada.")
                    break
                html = resposta.read(2_000_000).decode("utf-8", "replace")
                if re.search(r'<form\b[^>]*action=["\'][^"\']*logar\.php', html, re.I):
                    print("INLabs: autenticação recusada ou sessão expirada.")
                    break
        except HTTPError as erro:
            print(f"INLabs {dia}: serviço indisponível no índice (HTTP {erro.code}).")
            estatisticas["falhas_indice"] += 1
            continue
        except (URLError, OSError, ValueError):
            print(f"INLabs {dia}: serviço indisponível no índice.")
            estatisticas["falhas_indice"] += 1
            continue
        if not autenticado:
            print("INLabs: autenticação bem-sucedida.")
            autenticado = True
        # Inclui os arquivos documentados e qualquer variante anunciada no índice.
        arquivos = list(dict.fromkeys([
            *(f"{dia}-{secao}.zip" for secao in secoes),
            *(nome for nome in arquivos_listados(html, dia) if nome[len(dia) + 1:len(dia) + 4].upper() in secoes),
        ]))
        resultados_dia = 0
        for nome in arquivos:
            if monotonic() > prazo:
                break
            secao = nome[len(dia) + 1:-4]
            if historico and nome in hashes:
                resultados_dia += 1
                estatisticas["arquivos_ja_concluidos"] += 1
                continue
            url = indice + "&" + urlencode({"dl": nome})
            try:
                pedido = Request(url, headers={"origem": "736372697074"})
                with cliente.open(pedido, timeout=12) as resposta:
                    if urlsplit(resposta.geturl()).path == "/acessar.php":
                        print("INLabs: sessão expirada durante o download.")
                        return registros, estatisticas
                    conteudo = resposta.read(MAX_ZIP + 1)
                inicio_resposta = conteudo.lstrip()[:4096].lower()
                if inicio_resposta.startswith((b"<!doctype html", b"<html")):
                    estatisticas["respostas_html"] += 1
                    print(f"INLabs {dia} {secao}: resposta HTML inesperada; edição pendente de verificação.")
                    continue
                if len(conteudo) > MAX_ZIP or not conteudo.startswith(b"PK"):
                    raise ValueError("Resposta não é um ZIP válido ou excede o limite")
                estatisticas["downloads"] += 1
                assinatura = sha256(conteudo).hexdigest()
                if hashes.get(nome) == assinatura:
                    estatisticas["inalterados"] += 1
                    print(f"INLabs {dia} {secao}: arquivo idêntico, já processado.")
                    resultados_dia += 1
                    continue
                anteriores = estatisticas["xml_invalidos"]
                processados = estatisticas["processados"]
                itens = ler_zip(conteudo, dia, secao, estatisticas, auditoria)
                registros.extend(itens)
                if estatisticas["xml_invalidos"] == anteriores:
                    hashes[nome] = assinatura
                    resultados_dia += 1
                estatisticas["tributarios"] += len(itens)
                print(f"INLabs {dia} {secao}: ZIP recebido, {estatisticas['processados'] - processados} publicação(ões), "
                      f"{len(itens)} tributária(s), {estatisticas['xml_invalidos'] - anteriores} XML(s) inválido(s).")
            except HTTPError as erro:
                if erro.code in {401, 403}:
                    print(f"INLabs {dia} {secao}: acesso recusado (HTTP {erro.code}).")
                    return registros, estatisticas
                if erro.code == 404:
                    estatisticas["nao_localizados_http404"] += 1
                    print(f"INLabs {dia} {secao}: arquivo não localizado (HTTP 404).")
                else:
                    estatisticas["falhas_download"] += 1
                    print(f"INLabs {dia} {secao}: falha de download (HTTP {erro.code}).")
            except (URLError, OSError):
                estatisticas["falhas_download"] += 1
                print(f"INLabs {dia} {secao}: falha de download.")
            except (BadZipFile, ValueError):
                estatisticas["arquivos_invalidos"] += 1
                print(f"INLabs {dia} {secao}: falha de interpretação do ZIP/XML.")
        if historico and resultados_dia == len(arquivos):
            hashes[f"lote:{dia}:{','.join(secoes)}"] = "concluido"
    if monotonic() > prazo:
        print("INLabs: limite de tempo do lote atingido; resultados parciais preservados.")
    return registros, estatisticas


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--saida", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--dias", type=int, choices=range(7, 22), default=7)
    parser.add_argument("--offset", type=int, choices=range(121), default=0)
    parser.add_argument("--lotes", type=int, choices=range(1, 7), default=1)
    parser.add_argument("--data-base", type=date.fromisoformat)
    parser.add_argument("--historico", action="store_true")
    parser.add_argument("--auditoria", type=Path)
    args = parser.parse_args()
    if args.lotes > 1 and not args.historico:
        parser.error("A sequência de lotes exige modo histórico.")
    if args.data_base and not args.historico:
        parser.error("Data-base fixa exige modo histórico.")
    args.saida.write_text("[]\n", encoding="utf-8")
    email = os.environ.get("INLABS_EMAIL")
    senha = os.environ.get("INLABS_PASSWORD")
    if not email or not senha:
        print("INLabs: Secrets ausentes; as outras fontes seguem normalmente.")
        return
    try:
        hashes = json.loads(args.cache.read_text(encoding="utf-8"))
        if not isinstance(hashes, dict):
            hashes = {}
    except (OSError, ValueError):
        hashes = {}
    hoje = datetime.now(ZoneInfo("America/Cuiaba")).date()
    if args.data_base and args.data_base > hoje:
        parser.error("A data-base não pode estar no futuro.")
    inicio = (args.data_base or hoje) - timedelta(days=args.offset)
    auditoria = []
    secoes = ("DO1", "DO1E") if args.historico else SECOES
    registros = []
    estatisticas = Counter()
    for lote in range(args.lotes):
        deslocamento = lote * args.dias
        dias = min(args.dias, 120 - args.offset - deslocamento) if args.historico else args.dias
        if dias <= 0:
            break
        fim_lote = inicio - timedelta(days=deslocamento)
        inicio_lote = fim_lote - timedelta(days=dias - 1)
        itens, contagem = coletar(email, senha, fim_lote, dias, hashes, auditoria=auditoria,
                                 historico=args.historico, secoes=secoes)
        registros.extend(itens)
        estatisticas.update(contagem)
        if args.historico:
            print(f"INLabs lote histórico {inicio_lote} a {fim_lote}: "
                  + json.dumps(contagem, ensure_ascii=False, sort_keys=True))
    if args.auditoria:
        args.auditoria.write_text(json.dumps(auditoria, ensure_ascii=False), encoding="utf-8")
    args.saida.write_text(json.dumps(registros, ensure_ascii=False), encoding="utf-8")
    args.cache.write_text(json.dumps(dict(sorted(hashes.items())[-1500:])), encoding="utf-8")
    print("INLabs totais: " + json.dumps(estatisticas, ensure_ascii=False, sort_keys=True))
    print("INLabs classificação: " + json.dumps(Counter(
        item["resultado"] + ":" + item["motivo"] for item in auditoria
    ), ensure_ascii=False, sort_keys=True))


if __name__ == "__main__":
    main()
