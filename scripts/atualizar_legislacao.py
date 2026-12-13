"""Coleta de atos publicados e acompanhamento de proposições oficiais."""
import json
import re
import sys
import unicodedata
from datetime import date, timedelta
from html.parser import HTMLParser
from urllib.parse import urlencode, urljoin, urlsplit
from urllib.request import Request, urlopen

CAMARA = "https://dadosabertos.camara.leg.br/api/v2/proposicoes"
SENADO = "https://legis.senado.leg.br/dadosabertos/materia/movimentacoes"
NFS_E = "https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc"
IOMAT = "https://iomat.mt.gov.br/legislacao/diario_oficial"
DOU = "https://www.in.gov.br/leiturajornal"
PLANALTO = "https://www.planalto.gov.br/ccivil_03/"
MARCOS_RTC = ("https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/"
              "reforma-tributaria-do-consumo/legislacao/principais-marcos-regulatorios/")
REGULAMENTO_CBS = PLANALTO + "_ato2023-2026/2026/decreto/d12955.htm"
LEI_IBS_CBS = PLANALTO + "leis/lcp/lcp214.htm"
RAIZ_RECEITA_RTC = MARCOS_RTC.split("/legislacao/", 1)[0]
NOTICIAS_RTC = (
    "https://www.gov.br/fazenda/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria",
    RAIZ_RECEITA_RTC + "/ultimas-noticias",
    "https://www.cgibs.gov.br/comunicados-oficiais",
    "https://www.cgibs.gov.br/noticias",
    "https://www.gov.br/nfse/pt-br/noticias",
)
MESES = "janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro".split()
ASSUNTO = re.compile(r"\b(tribut\w*|ibs|cbs|icms|irpf|impostos?|cnpj|cofins|pis|fethab|itcd|ipva|tacin|prodeic|credito fiscal|simples nacional)\b")
TITULO = re.compile(
    r"(?P<tipo>ato tecnico conjunto|ato conjunto|ato declaratorio(?: executivo)?|resolucao|portaria(?: conjunta)?|"
    r"emenda constitucional|medida provisoria|lei complementar|lei|decreto|convenio icms|ajuste sinief|protocolo icms|ato cotepe|instrucao normativa)"
    r"\s*(?P<orgao>[^0-9,;]{0,65}?)\s*(?:n[o°.]?\s*)?"
    r"(?P<numero>\d[\d.]*)\s*(?:/\s*(?P<ano>\d{2,4}))?\s*(?=,|\s|$)"
)
DATA_PT = re.compile(r"(\d{1,2})(?:o|°)?\s+de\s+([a-z]+)\s+de\s+(\d{4})")


def normalizar(texto):
    return "".join(c for c in unicodedata.normalize("NFKD", texto.casefold()) if not unicodedata.combining(c))


def ler(url, formato):
    pedido = Request(url, headers={"Accept": formato, "User-Agent": "HubTributario-Radar/1.0"})
    with urlopen(pedido, timeout=14) as resposta:
        conteudo = resposta.read(5_000_001)
        if len(conteudo) > 5_000_000:
            raise ValueError("resposta acima do limite")
        return conteudo.decode(resposta.headers.get_content_charset() or "utf-8", errors="replace")


class BlocosHTML(HTMLParser):
    """Mantém a ordem de títulos, parágrafos, linhas de tabela e seus links."""

    def __init__(self):
        super().__init__()
        self.abertos = []
        self.blocos = []

    def handle_starttag(self, tag, attrs):
        if tag in {"h1", "h2", "h3", "h4", "p", "tr", "li", "dt", "dd"}:
            bloco = (tag, [], [])
            self.abertos.append(bloco)
            self.blocos.append(bloco)
        if tag == "a":
            href = dict(attrs).get("href")
            if href:
                for _, _, links in self.abertos:
                    links.append(href)

    def handle_data(self, texto):
        for _, partes, _ in self.abertos:
            partes.append(texto)

    def handle_endtag(self, tag):
        for indice in range(len(self.abertos) - 1, -1, -1):
            if self.abertos[indice][0] == tag:
                del self.abertos[indice:]
                break


def blocos(html):
    parser = BlocosHTML()
    parser.feed(html)
    return [(tag, " ".join(" ".join(partes).split()), links)
            for tag, partes, links in parser.blocos]


def data_ato(texto):
    nomeada = DATA_PT.search(texto)
    if nomeada and nomeada[2] in MESES:
        return date(int(nomeada[3]), MESES.index(nomeada[2]) + 1, int(nomeada[1])).isoformat()
    numerica = re.search(r"\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b", texto)
    if numerica:
        return date(int(numerica[3]), int(numerica[2]), int(numerica[1])).isoformat()
    return None


def dados_ato(titulo, ementa, link, fonte, escopo):
    cabecalho = normalizar(titulo)
    especie = TITULO.search(cabecalho)
    if not especie or not ementa:
        return None
    # Para tabelas, utiliza a data que acompanha a identificação na fonte.
    try:
        data = data_ato(cabecalho)
    except ValueError:
        return None
    if not data:
        return None
    tipo = especie["tipo"]
    numero = especie["numero"].replace(".", "")
    orgao = especie["orgao"].strip(" /-")
    conjunto = tipo.startswith("ato") or tipo == "portaria conjunta"
    namespace = ":" + re.sub(r"[^a-z]+", "-", orgao).strip("-") if conjunto and orgao else ""
    codigo = f"{escopo}:{tipo.replace(' ', '-')}{namespace}:{data[:4]}:{numero}"
    if tipo == "ato tecnico conjunto":
        filtro = "Ato Técnico Conjunto"
    elif tipo == "portaria conjunta":
        filtro = "Portaria"
    else:
        filtro = {"lei": "Lei ordinária", "resolucao": "Resolução",
                  "convenio icms": "Convênio ICMS", "ajuste sinief": "Ajuste SINIEF",
                  "protocolo icms": "Protocolo ICMS", "ato cotepe": "Ato COTEPE",
                  "ato declaratorio": "Ato Declaratório", "ato declaratorio executivo": "Ato Declaratório Executivo",
                  "medida provisoria": "Medida Provisória", "instrucao normativa": "Instrução normativa"}.get(tipo, tipo.capitalize())
    prefixo = filtro if not orgao else orgao.upper()
    host = urlsplit(link).hostname
    if not host or urlsplit(link).scheme != "https":
        return None
    return {
        "id": codigo, "tipo": filtro, "numero": f"{prefixo} nº {especie['numero']}/{data[:4]}",
        "data": data, "assunto": ementa[:1000], "fonte": fonte, "url": link,
        "situacao": "Publicado no catálogo oficial. Consulte o texto para vigência e alterações.",
    }


def atos_cgibs(html, endereco):
    itens = blocos(html)
    for indice, (tag, titulo, _) in enumerate(itens):
        if tag not in {"h2", "h3", "h4"} or not TITULO.match(normalizar(titulo)):
            continue
        descricao = None
        link = None
        documentos = {}
        for subtag, texto, links in itens[indice + 1:]:
            if subtag.startswith("h"):
                break
            for alvo in links:
                candidato = urljoin(endereco, alvo)
                partes = urlsplit(candidato)
                if partes.hostname in {"cgibs.gov.br", "www.cgibs.gov.br", "admin.cgibs.gov.br"} and partes.scheme == "https":
                    if partes.path.lower().endswith(".pdf"):
                        link = link or candidato
                    elif partes.path.lower().endswith(".zip") and texto:
                        documentos[candidato] = texto
            if subtag == "p" and re.match(r"^(dispõe|altera|aprova|institui|regulamenta|estabelece|define|designa|formaliza|reconhece|autoriza|prorroga|divulga|revoga)\b", texto, re.I):
                descricao = descricao or texto
        if link and descricao:
            ato = dados_ato(titulo, descricao, link, "CGIBS", "cgibs")
            if ato:
                alteracao = re.match(
                    r"^(altera|revoga|retifica)\s+(?:a|o)\s+(resolucao cgibs|ato conjunto rfb/cgibs)"
                    r"\s*n[o.]?\s*(\d+)\s*,\s*de\s+(\d{1,2}\s+de\s+[a-z]+\s+de\s+\d{4})",
                    normalizar(descricao)
                )
                if alteracao:
                    verbo, especie, numero, quando = alteracao.groups()
                    ano = data_ato(quando)[:4]
                    grupo = "resolucao" if especie == "resolucao cgibs" else "ato-conjunto:rfb-cgibs"
                    ato["relacoes"] = [{"tipo": verbo, "destino": f"cgibs:{grupo}:{ano}:{numero}",
                                        "descricao": descricao}]
                if documentos:
                    ato.setdefault("relacoes", []).extend(
                        {"tipo": "aprova", "numero": nome, "url": url,
                         "descricao": "Pacote técnico disponibilizado no catálogo oficial."}
                        for url, nome in documentos.items()
                    )
                yield ato


def atos_marcos_receita(html, endereco):
    itens = blocos(html)
    for indice, (tag, titulo, links) in enumerate(itens[:-1]):
        if tag != "dt" or not links or itens[indice + 1][0] != "dd":
            continue
        link = urljoin(endereco, links[0])
        if urlsplit(link).hostname not in {"www.gov.br", "www.planalto.gov.br", "planalto.gov.br",
                                          "normas.receita.fazenda.gov.br", "normasinternet2.receita.fazenda.gov.br",
                                          "cgibs.gov.br", "www.cgibs.gov.br", "www.in.gov.br"}:
            continue
        if not TITULO.match(normalizar(titulo)):
            continue
        # Os marcos publicados como páginas de encaminhamento não substituem a íntegra.
        if urlsplit(link).hostname == "www.gov.br":
            continue
        ato = dados_ato(titulo.split(" — ", 1)[0], itens[indice + 1][1], link, "Receita Federal", "rtc")
        if ato:
            yield ato


def ato_planalto(html, endereco):
    """Extrai identificação e ementa do quadro inicial do texto oficial."""
    itens = blocos(html)
    for indice, (tag, titulo, _) in enumerate(itens):
        if tag not in {"p", "h1", "h2"} or not TITULO.match(normalizar(titulo)):
            continue
        data = data_ato(normalizar(titulo))
        if not data:
            continue
        ementa = next((texto for proxima, texto, _ in itens[indice + 1:indice + 30]
                       if proxima == "p" and re.match(
                           r"^(altera|regulamenta|institui|delega|dispõe|estabelece)\b", texto, re.I)), None)
        if ementa:
            return dados_ato(titulo, ementa, endereco, "Planalto", "federal")
    return None


def artigos_rtc(itens, endereco):
    origem = urlsplit(endereco)
    for tag, titulo, links in itens:
        if tag not in {"h2", "h3", "h4"} or not re.search(
            r"reforma tributaria|documentacao tecnica|nota tecnica|\b(?:ibs|cbs|dere|nfs-e)\b",
            normalizar(titulo),
        ):
            continue
        for link in links:
            url = urljoin(endereco, link)
            partes = urlsplit(url)
            if partes.scheme != "https" or partes.hostname != origem.hostname or url == endereco:
                continue
            if partes.hostname == "www.gov.br" and "/noticias/" in partes.path:
                yield url
            elif partes.hostname == "www.cgibs.gov.br" and re.fullmatch(r"/[a-z0-9-]+", partes.path):
                yield url


def atos_rastreados_rtc():
    bases = {
        LEI_IBS_CBS: "federal:lei-complementar:2025:214",
        REGULAMENTO_CBS: "federal:decreto:2026:12955",
    }
    evidencias = {}
    for endereco in (*bases, *NOTICIAS_RTC):
        try:
            itens = [(endereco, blocos(ler(endereco, "text/html")))]
            if endereco not in bases:
                artigos = dict.fromkeys(artigos_rtc(itens[0][1], endereco))
                for artigo in list(artigos)[:4]:
                    try:
                        itens.append((artigo, blocos(ler(artigo, "text/html"))))
                    except (OSError, ValueError) as erro:
                        print(f"Falha ao ler comunicado RTC {artigo}: {erro}", file=sys.stderr)
            candidatos = 0
            for origem, (_, trecho, links) in ((origem, bloco) for origem, blocos_origem in itens for bloco in blocos_origem):
                for link in links:
                    url = urljoin(origem, link).split("#", 1)[0]
                    partes = urlsplit(url)
                    if partes.hostname not in {"www.planalto.gov.br", "planalto.gov.br"} or partes.scheme != "https":
                        continue
                    if url in bases or not re.search(r"/(?:d\d+|lcp\d+|mpv\d+)\.htm$", partes.path, re.I):
                        continue
                    if endereco in bases:
                        marcador = re.search(r"(redacao dada|incluido|revogado|alterado|retificado)\s+pel[oa]", normalizar(trecho))
                        if not marcador:
                            continue
                        # Uma remissão ao pé do dispositivo não comprova alteração de toda norma ali citada.
                        # Exige que o número no marcador coincida com o do link.
                        numero = re.search(r"\d+(?=\.htm$)", partes.path)[0]
                        texto_ato = re.search(r"pel[oa]\s+(?:decreto|lei complementar)\s+n[o.]?\s*([\d.]+)",
                                              normalizar(trecho[marcador.start():]))
                        if not texto_ato or texto_ato[1].rstrip(".").replace(".", "") != numero:
                            continue
                        evidencias[url] = (bases[endereco], "Vínculo identificado nas anotações do texto oficial.")
                    else:
                        # Portais de notícias atuam como índices. Só entra o texto normativo ligado e
                        # confirmado como pertinente pela sua identificação e ementa.
                        evidencias.setdefault(url, (None, ""))
                    candidatos += 1
                if endereco not in bases and candidatos >= 12:
                    break
            print(f"Rastreamento RTC {endereco}: {candidatos} referência(s) candidata(s).")
        except (OSError, ValueError) as erro:
            print(f"Falha no rastreamento RTC {endereco}: {erro}", file=sys.stderr)
    for url, (destino, descricao) in list(evidencias.items())[:24]:
        try:
            ato = ato_planalto(ler(url, "text/html"), url)
            if not ato or ato["data"] < "2023-12-20":
                continue
            if destino:
                ato["relacoes"] = [{"tipo": "altera", "destino": destino, "descricao": descricao}]
            elif not re.search(r"\b(?:ibs|cbs|imposto seletivo|reforma tributaria|lei complementar n[ºo]?\s*214)\b", normalizar(ato["assunto"])):
                continue
            yield ato
        except (OSError, ValueError) as erro:
            print(f"Falha ao confirmar documento RTC {url}: {erro}", file=sys.stderr)


def atos_tabela(html, endereco, fonte, escopo):
    dominio = urlsplit(endereco).hostname
    for tag, linha, links in blocos(html):
        if tag != "tr" or not links or not ASSUNTO.search(normalizar(linha)):
            continue
        link = urljoin(endereco, links[0])
        if urlsplit(link).hostname != dominio:
            continue
        # A data do ato deve estar junto ao título, antes da ementa.
        parte = re.split(r"publicad[ao]\s+no\b", linha, maxsplit=1, flags=re.I)[0]
        ato = dados_ato(parte[:220], linha, link, fonte, escopo)
        if ato:
            yield ato


def listar_normas(ano):
    ciclo = 2023 + ((ano - 2023) // 4) * 4
    planalto = f"https://www.planalto.gov.br/ccivil_03/_ato{ciclo}-{ciclo + 3}/{ano}/"
    fontes = {
        **{f"https://www.cgibs.gov.br/{pagina}": atos_cgibs
           for pagina in ("atos-conjuntos", "atos-tecnicos-conjuntos", "resolucoes", "regulamentos", "portarias", "portarias-conjuntas")},
        MARCOS_RTC: atos_marcos_receita,
        planalto + f"lei/_leis{ano}.htm": lambda html, url: atos_tabela(html, url, "Planalto", "federal"),
        planalto + f"decreto/_decretos{ano}.htm": lambda html, url: atos_tabela(html, url, "Planalto", "federal"),
        "https://www.planalto.gov.br/ccivil_03/leis/lcp/quadro_lcp.htm": lambda html, url: atos_tabela(html, url, "Planalto", "federal"),
        f"https://www.confaz.fazenda.gov.br/legislacao/convenios/{ano}": lambda html, url: atos_tabela(html, url, "CONFAZ", "confaz"),
        "https://www.sefaz.mt.gov.br/spl/portalpaginalegislacao?parametroCodigoDestaque=44": lambda html, url: atos_tabela(html, url, "SEFAZ-MT", "mt"),
        "https://diariooficial.al.mt.gov.br/publicacoes/": lambda html, url: atos_tabela(html, url, "ALMT", "mt"),
        f"{IOMAT}/956/{ano}/": atos_iomat,
        NFS_E: notas_nfse,
    }
    for endereco, extrair in fontes.items():
        try:
            atos = list(extrair(ler(endereco, "text/html"), endereco))
            if not atos:
                print(f"Sem atos tributários com metadados reconhecidos em {endereco}", file=sys.stderr)
            else:
                print(f"Fonte legislativa {endereco}: {len(atos)} registro(s) reconhecido(s).")
            yield from atos
        except (OSError, ValueError, LookupError) as erro:
            print(f"Falha na fonte legislativa {endereco}: {erro}", file=sys.stderr)
    yield from atos_rastreados_rtc()
    hoje = date.today()
    for dia in (hoje, hoje - timedelta(days=1)):
        for secao in ("dou1", "dou1e"):
            endereco = DOU + "?" + urlencode({"data": dia.strftime("%d-%m-%Y"), "secao": secao})
            try:
                atos = list(atos_dou(ler(endereco, "text/html")))
                print(f"DOU {dia} {secao}: {len(atos)} ato(s) tributário(s) reconhecido(s).")
                yield from atos
            except (OSError, ValueError, LookupError, TypeError) as erro:
                print(f"Falha na fonte legislativa {endereco}: {erro}", file=sys.stderr)


def notas_nfse(html, endereco):
    for tag, texto, links in blocos(html):
        padrao = r"^nota tecnica se/cgnfs-e\s*n[ºo°]?\s*(\d+)\s*versao\s*(\d+(?:\.\d+)+)"
        nota = re.match(padrao, normalizar(texto))
        if tag != "p" or not nota or not links:
            continue
        data = data_ato(texto)
        url = urljoin(endereco, links[0])
        if not data or urlsplit(url).hostname != "www.gov.br":
            continue
        numero, versao = nota.groups()
        yield {
            "id": f"nfse:nota-tecnica:{numero}", "tipo": "Nota Técnica",
            "numero": f"NT {numero} · NFS-e", "data": data, "fonte": "Portal Nacional da NFS-e",
            "assunto": "Documentação técnica da NFS-e para a Reforma Tributária do Consumo.",
            "url": url, "situacao": "Documento técnico · consulte o cronograma de implantação.",
            "versoes": [{"rotulo": versao, "url": url, "atual": True}],
        }


def atos_iomat(html, endereco):
    for trecho in re.findall(r'<li\s+class="item-li[^"]*"[^>]*>(.*?)</li>', html, re.S):
        linhas = blocos(trecho)
        link = re.search(r'href="(/legislacao/diario_oficial/detalhes/\d+)"', trecho)
        for tag, texto, _ in linhas:
            titulo, separador, ementa = texto.partition(". ")
            if tag != "p" or not link or not separador:
                continue
            ementa = re.split(r"\s+(?:O GOVERNADOR|O VICE-GOVERNADOR|Visualizar na íntegra)\b", ementa, maxsplit=1, flags=re.I)[0]
            if not ASSUNTO.search(normalizar(ementa)):
                continue
            ato = dados_ato(titulo, ementa, urljoin(endereco, link[1]), "IOMAT", "mt")
            if ato:
                tema = re.search(r"\b(ICMS|FETHAB|ITCD|IPVA|TACIN)\b", ementa, re.I)
                if tema:
                    ato["tema"] = tema[0].upper()
                yield ato
                break


def atos_dou(html):
    from relevancia_tributaria import classificar

    trecho = re.search(r'<script\b[^>]*\bid=["\']params["\'][^>]*>(.*?)</script>', html, re.S)
    if not trecho:
        raise ValueError("índice da edição indisponível ou em formato desconhecido")
    for item in json.loads(trecho[1])["jsonArray"]:
        titulo = item.get("title") or ""
        ementa = item.get("content") or ""
        caminho = item.get("urlTitle") or ""
        if not re.fullmatch(r"[\w.-]+", caminho):
            continue
        if classificar(titulo, ementa, secao="DO1")["resultado"] != "relevante":
            continue
        ato = dados_ato(titulo, ementa, f"https://www.in.gov.br/web/dou/-/{caminho}", "Diário Oficial da União", "federal")
        if ato:
            yield ato


def chave_norma(item):
    numero = re.search(r"(\d[\d.]*)/(\d{4})", item["numero"])
    fonte = normalizar(item["fonte"])
    tipo = normalizar(item["tipo"])
    # Órgãos diferentes podem ter atos com o mesmo número.
    orgao = normalizar(item["numero"]).split(" nº ")[0]
    if tipo == "ato conjunto" and ("tecnico" in orgao or ":ato-tecnico:" in item.get("id", "")):
        tipo = "ato tecnico conjunto"
    if tipo in {"lei ordinaria", "lei complementar", "decreto", "emenda constitucional"}:
        fonte = "mt" if item.get("ambito") == "mt" or item.get("id", "").startswith("mt:") else "nacional"
        orgao = ""
    elif numero and (emissor := emissor_dou(item)):
        fonte, orgao = "emissor", emissor
    return fonte, tipo, orgao, numero[2] if numero else item["data"][:4], numero[1].replace(".", "") if numero else item["numero"]


def emissor_dou(item):
    numero = normalizar(item["numero"])
    orgao = normalizar(item.get("orgao", ""))
    emissor = numero.split(" nº ")[0]
    if ("rfb" in emissor and "cgibs" in emissor):
        return "rfb/cgibs"
    if "cgibs" in emissor and "mf/" in emissor:
        return "mf/cgibs"
    if "cgibs" in emissor or "comite gestor do imposto sobre bens e servicos" in orgao:
        return "cgibs"
    if re.search(r"\brfb\b", emissor) or ("receita federal do brasil" in orgao and
            not re.search(r"delegacia|superintendencia|alfandega|inspetoria|subsecretaria", orgao)):
        return "rfb"
    if "confaz" in emissor or "conselho nacional de politica fazendaria" in orgao or item["fonte"] == "CONFAZ":
        return "confaz"
    return None


def integrar_publicacoes_dou(acervo, publicacoes):
    """Incorpora metadados, preservando a fonte já exibida e a data do ato."""
    contagem = {"novos": 0, "atualizados": 0, "duplicidades": 0, "sem_link": 0}
    ids_anteriores = {n["id"] for n in acervo}
    chaves = {chave_norma(n): n for n in acervo}
    ids_dou = {p["id"]: n for n in acervo for p in n.get("dou", [])}
    relacoes = []
    atualizados = set()
    for registro in sorted(publicacoes, key=lambda n: (bool(n.get("retificacaoDou")), n["data"])):
        item = dict(registro)
        alvo = item.pop("alvoDou", None)
        correcao = item.pop("retificacaoDou", False)
        publicacao = item["dou"][0]
        referencia = publicacao["id"]
        anterior = ids_dou.get(referencia) or chaves.get(chave_norma(item))
        if anterior:
            contagem["duplicidades"] += 1
            referencias = anterior.setdefault("dou", [])
            vinculo = next((p for p in referencias if p["id"] == referencia), None)
            if vinculo is None:
                referencias.append(publicacao)
                atualizados.add(anterior["id"])
            elif not vinculo.get("url") and publicacao.get("url"):
                vinculo.update(url=publicacao["url"])
                atualizados.add(anterior["id"])
        else:
            if correcao:
                # Preserva uma correção mesmo quando a norma de origem ainda não está no acervo.
                item["tipo"] = publicacao["natureza"].title()
                item["numero"] = item["tipo"] + " de " + item["numero"]
            if not item.get("url"):
                contagem["sem_link"] += 1
            acervo.append(item)
            chaves[chave_norma(item)] = item
            anterior = item
            contagem["novos"] += 1
        ids_dou[referencia] = anterior
        if alvo:
            relacoes.append((anterior, alvo))
    for origem, (tipo, especie, numero, ano, emissor) in relacoes:
        identidade = {"tipo": especie, "numero": f"{emissor or especie} nº {numero}/{ano}",
                      "data": ano, "fonte": "Diário Oficial da União"}
        destino = chaves.get(chave_norma(identidade))
        if not destino or destino["id"] == origem["id"]:
            continue
        existentes = origem.setdefault("relacoes", [])
        if not any(r["tipo"] == tipo and r.get("destino") == destino["id"] for r in existentes):
            existentes.append({"tipo": tipo, "destino": destino["id"], "descricao": "Vínculo indicado no texto publicado no DOU."})
            atualizados.add(origem["id"])
    contagem["atualizados"] = len(atualizados & ids_anteriores)
    if contagem["novos"]:
        acervo.sort(key=lambda item: item["data"], reverse=True)
    return contagem


def acrescentar_normas(acervo, candidatas):
    candidatas = list(candidatas)
    ids = {item.get("id"): item for item in acervo}
    chaves = {chave_norma(item): item for item in acervo}
    urls = {item["url"].replace("://www.", "://").split("#")[0] for item in acervo if item.get("url") and not item.get("dou")}
    aliases = {item["id"]: chaves[chave_norma(item)]["id"] for item in candidatas
               if item["id"] not in ids and chave_norma(item) in chaves}
    destinos = set(ids) | {item["id"] for item in candidatas}
    total = 0
    for item in candidatas:
        if item.get("relacoes"):
            item["relacoes"] = [
                {**r, "destino": aliases.get(r["destino"], r["destino"])} if r.get("destino") else r
                for r in item["relacoes"] if not r.get("destino") or r["destino"] in destinos
            ]
        chave = chave_norma(item)
        url = item["url"].replace("://www.", "://").split("#")[0]
        anterior = ids.get(item["id"])
        equivalente = anterior or chaves.get(chave)
        if equivalente and item.get("relacoes"):
            relacoes = equivalente.setdefault("relacoes", [])
            rotas = {(r["tipo"], r.get("destino") or r.get("url")) for r in relacoes}
            novas = [r for r in item["relacoes"] if (r["tipo"], r.get("destino") or r.get("url")) not in rotas]
            relacoes.extend(novas)
            total += bool(novas)
        if anterior and item.get("versoes"):
            versoes = anterior.get("versoes", [])
            nova = item["versoes"][0]
            rotulo = nova["rotulo"].split()[0]
            if not any(versao["rotulo"].split()[0] == rotulo for versao in versoes):
                atual = not versoes or tuple(map(int, rotulo.split("."))) > tuple(
                    map(int, versoes[0]["rotulo"].split()[0].split(".")))
                if atual:
                    anterior.update(data=item["data"], url=item["url"])
                    for versao in versoes:
                        versao["atual"] = False
                anterior["versoes"] = ([{**nova, "atual": True}, *versoes] if atual
                                        else [*versoes, {**nova, "atual": False}])
                total += 1
            continue
        if item["id"] in ids or chave in chaves or url in urls:
            continue
        acervo.append(item)
        ids[item["id"]] = item
        chaves[chave] = item
        urls.add(url)
        total += 1
    if total:
        acervo.sort(key=lambda item: item["data"], reverse=True)
    return total


def consultar_camara(projeto):
    codigo = projeto.get("codigo")
    if not codigo:
        consulta = urlencode({"siglaTipo": projeto["tipo"], "numero": projeto["numeroApi"], "ano": projeto["anoApi"]})
        resultados = json.loads(ler(f"{CAMARA}?{consulta}", "application/json"))["dados"]
        if len(resultados) != 1:
            raise ValueError("consulta sem correspondência única")
        codigo = resultados[0]["id"]
    dados = json.loads(ler(f"{CAMARA}/{codigo}", "application/json"))["dados"]
    if dados.get("siglaTipo") != projeto["tipo"] or dados.get("numero") != projeto["numeroApi"] or dados.get("ano") != projeto["anoApi"]:
        raise ValueError("a API retornou outra proposição")
    return codigo, dados


def atualizar_camara(projeto):
    codigo, dados = consultar_camara(projeto)
    andamento = dados["statusProposicao"]
    movimento = (andamento.get("dataHora") or dados["dataApresentacao"])[:10]
    situacao = andamento.get("descricaoSituacao") or andamento.get("descricaoTramitacao")
    if situacao and movimento >= projeto["movimentacao"]:
        projeto.update(codigo=codigo, situacao=situacao, movimentacao=movimento,
                       url=f"https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao={codigo}")


def movimentos_senado(valor):
    if isinstance(valor, dict):
        if "DataTramitacao" in valor:
            yield valor
        for item in valor.values():
            yield from movimentos_senado(item)
    elif isinstance(valor, list):
        for item in valor:
            yield from movimentos_senado(item)


def atualizar_senado(projeto):
    dados = json.loads(ler(f"{SENADO}/{projeto['codigo']}.json", "application/json"))
    movimentos = [item for item in movimentos_senado(dados) if item.get("DataTramitacao")]
    if not movimentos:
        raise ValueError("resposta sem movimentações reconhecidas")
    mais_recente = max(movimentos, key=lambda item: item["DataTramitacao"])
    movimento = mais_recente["DataTramitacao"][:10]
    if movimento >= projeto["movimentacao"]:
        projeto["movimentacao"] = movimento
        if not projeto.get("normaGerada"):
            for atual in sorted(movimentos, key=lambda item: item["DataTramitacao"], reverse=True):
                estado = atual.get("Situacao") or {}
                situacao = estado.get("DescricaoSituacao") if isinstance(estado, dict) else estado
                if situacao:
                    projeto["situacao"] = situacao
                    break


def atualizar_projetos(projetos):
    total = 0
    for projeto in projetos:
        anterior = projeto.copy()
        try:
            if projeto["id"].startswith("camara:"):
                atualizar_camara(projeto)
            elif projeto["id"].startswith("senado:"):
                atualizar_senado(projeto)
        except (OSError, ValueError, LookupError, TypeError, AttributeError) as erro:
            projeto.clear()
            projeto.update(anterior)
            print(f"Falha ao consultar {projeto['id']}: {erro}", file=sys.stderr)
        total += projeto != anterior
    return total


def confirmar_pendentes(dados):
    pendentes = []
    total = 0
    for seed in dados.get("projetosPendentes", []):
        try:
            codigo, resposta = consultar_camara(seed)
            andamento = resposta["statusProposicao"]
            data = date.fromisoformat(resposta["dataApresentacao"][:10]).isoformat()
            movimento = date.fromisoformat((andamento.get("dataHora") or data)[:10]).isoformat()
            situacao = andamento.get("descricaoSituacao") or andamento.get("descricaoTramitacao")
            assunto = resposta.get("ementa")
            if not situacao or not assunto or movimento < data:
                raise ValueError("proposição sem ementa ou movimentação confirmada")
            dados["projetos"].append({
                **seed, "codigo": codigo, "data": data, "movimentacao": movimento,
                "numero": f"{seed['tipo']} nº {seed['numeroApi']}/{seed['anoApi']}",
                "assunto": assunto, "situacao": situacao,
                "url": f"https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao={codigo}",
            })
            total += 1
        except (OSError, ValueError, LookupError, TypeError, AttributeError) as erro:
            pendentes.append(seed)
            print(f"Proposição ainda não confirmada {seed['id']}: {erro}", file=sys.stderr)
    dados["projetosPendentes"] = pendentes
    return total
