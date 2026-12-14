"""Classificação compartilhada das notícias dos radares."""
import re

from relevancia_tributaria import TEMAS, normalizar


ACAO_FISCAL = re.compile(
    r"\b(?:tribut\w+|fiscais?|fiscal|aliquotas?|impostos?|dedu\w+|creditos?|"
    r"apurar?|apuracao|recolh\w+|isencao|diferimento|regulament\w+|"
    r"declaracao|obrigator\w+|stf|stj|carf|decisao|noventena|enquadra\w+|"
    r"emissao|refis|parcelamento|vinculacao|transacao|valida\w+)\b"
)
TRABALHISTA = re.compile(r"\b(?:tst|justica do trabalho|condenacao trabalhista|verbas trabalhistas|"
                        r"assedio moral|demissao|rescisao trabalhista|fgts)\b")
AGRO = {
    "Produção e safra": r"agropecuari\w+|agricultur\w+|pecuari\w+|safras?|lavouras?|"
                       r"plantio|colheita|produtor(?:es)? rur(?:al|ais)|agronegocio",
    "Mercado e comércio": r"soja|milho|algodao|cafe|trigo|arroz|boi gordo|bovinos?|suinos?|"
                         r"aves? de corte|frango|leite|graos|insumos agropecuarios",
    "Política agrícola e crédito": r"credito rural|seguro rural|plano safra|politica agricola|"
                                  r"agricultura familiar|defesa agropecuaria",
    "Tecnologia, logística e clima": r"agricultura de precisao|maquinas agricolas|"
                                    r"zoneamento agricola|armazenagem de graos",
}
AGRO = {chave: re.compile(r"\b(?:" + valor + r")\b") for chave, valor in AGRO.items()}
CONTEXTO_AGRO = re.compile(r"\b(?:mercado|precos?|produ\w+|safra|lavoura|colheita|plantio|gado|"
                           r"rebanho|exporta\w+|comercializa\w+|relatorio|estimativa|"
                           r"tecnologia|clima|transporte|armazena\w+|beneficio|creditos?|"
                           r"tribut\w+|reforma|fabrica|tratores|pesquisa|investimento|"
                           r"seguro|irrigacao|manejo|cooperativ\w+|industria|logistica)\b")
OBJETO_FISCAL = re.compile(r"\b(?:reforma tributaria|imposto de renda|imposto seletivo|"
                           r"transacao tributaria|tributacao|ajuste fiscal|pacote fiscal|"
                           r"declaracao do imposto|cnpj alfanumerico|dirbi|refis)\b")


def classificar_noticia(titulo, resumo):
    cabecalho = normalizar(titulo)
    texto = cabecalho + " " + normalizar(resumo)
    fiscal = [nome.capitalize() for nome, regra in TEMAS.items() if regra.search(texto)]
    rural = [nome for nome, regra in AGRO.items() if regra.search(texto)]
    radares = []
    assuntos = []
    if not TRABALHISTA.search(cabecalho) and (
        OBJETO_FISCAL.search(cabecalho) or (fiscal and ACAO_FISCAL.search(texto))
    ):
        radares.append("tributario")
        assuntos.extend(fiscal or ["Política fiscal"])
    if rural and CONTEXTO_AGRO.search(texto):
        radares.append("agro")
        assuntos.extend(rural)
    return {"radares": radares, "assuntos": assuntos}
