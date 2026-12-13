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
MESES = "janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro".split()
ASSUNTO = re.compile(r"\b(tribut\w*|ibs|cbs|icms|irpf|impostos?|cnpj|cofins|pis|fethab|itcd|ipva|tacin|prodeic|credito fiscal|simples nacional)\b")
TITULO = re.compile(
    r"(?P<tipo>ato tecnico conjunto|ato conjunto|resolucao|portaria(?: conjunta)?|"
    r"lei complementar|lei|decreto|convenio icms|ajuste sinief|protocolo icms|ato cotepe|instrucao normativa)"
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
        if tag in {"h1", "h2", "h3", "h4", "p", "tr", "li"}:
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
                  "instrucao normativa": "Instrução normativa"}.get(tipo, tipo.capitalize())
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
        for subtag, texto, links in itens[indice + 1:]:
            if subtag.startswith("h"):
                break
            for alvo in links:
                candidato = urljoin(endereco, alvo)
                if urlsplit(candidato).hostname in {"cgibs.gov.br", "www.cgibs.gov.br", "admin.cgibs.gov.br"} and (
                    urlsplit(candidato).path.lower().endswith(".pdf") or "/upload/arquivos/" in candidato
                ):
                    link = link or candidato
            if subtag == "p" and re.match(r"^(dispõe|altera|aprova|institui|regulamenta|estabelece|define|designa|formaliza|reconhece|autoriza|prorroga|divulga|revoga)\b", texto, re.I):
                descricao = descricao or texto
        if link and descricao:
            ato = dados_ato(titulo, descricao, link, "CGIBS", "cgibs")
            if ato:
                yield ato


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
           for pagina in ("atos-conjuntos", "atos-tecnicos-conjuntos", "resolucoes", "portarias", "portarias-conjuntas")},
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
            yield from atos
        except (OSError, ValueError, LookupError) as erro:
            print(f"Falha na fonte legislativa {endereco}: {erro}", file=sys.stderr)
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
    trecho = re.search(r'<script\b[^>]*\bid=["\']params["\'][^>]*>(.*?)</script>', html, re.S)
    if not trecho:
        raise ValueError("índice da edição indisponível ou em formato desconhecido")
    for item in json.loads(trecho[1])["jsonArray"]:
        titulo = item.get("title") or ""
        ementa = item.get("content") or ""
        caminho = item.get("urlTitle") or ""
        if not re.fullmatch(r"[\w.-]+", caminho) or not ASSUNTO.search(normalizar(ementa)):
            continue
        ato = dados_ato(titulo, ementa, f"https://www.in.gov.br/web/dou/-/{caminho}", "Diário Oficial da União", "federal")
        if ato:
            yield ato


def chave_norma(item):
    numero = re.search(r"(\d[\d.]*)/\d{4}", item["numero"])
    fonte = normalizar(item["fonte"])
    tipo = normalizar(item["tipo"])
    # Órgãos diferentes podem ter atos com o mesmo número.
    orgao = normalizar(item["numero"]).split(" nº ")[0]
    if tipo == "ato conjunto" and ("tecnico" in orgao or ":ato-tecnico:" in item.get("id", "")):
        tipo = "ato tecnico conjunto"
    if tipo in {"lei ordinaria", "lei complementar", "decreto", "emenda constitucional"}:
        fonte = "mt" if item.get("ambito") == "mt" or item.get("id", "").startswith("mt:") else "nacional"
        orgao = ""
    return fonte, tipo, orgao, item["data"][:4], numero[1].replace(".", "") if numero else item["numero"]


def acrescentar_normas(acervo, candidatas):
    ids = {item.get("id"): item for item in acervo}
    chaves = {chave_norma(item) for item in acervo}
    urls = {item["url"].replace("://www.", "://").split("#")[0] for item in acervo}
    total = 0
    for item in candidatas:
        chave = chave_norma(item)
        url = item["url"].replace("://www.", "://").split("#")[0]
        anterior = ids.get(item["id"])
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
        chaves.add(chave)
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
