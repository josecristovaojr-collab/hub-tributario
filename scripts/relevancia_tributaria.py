"""Classifica o objeto do ato. O órgão serve apenas para calibrar a evidência."""
import re

from atualizar_legislacao import normalizar


TEMAS = {
    "consumo": r"ibs|cbs|imposto seletivo|pis\s*(?:/\s*pasep)?|cofins|icms|iss(?:qn)?|ipi|reforma tributaria",
    "renda e patrimonio": r"irpf|irpj|irrf|imposto de renda|altas rendas|csll|itr|iof|itcmd|itcd|ipva|imposto sobre a renda",
    "regimes e agro": r"funrural|fethab|simples nacional|contribuicao previdenciaria|contribuicao (?:ao|para o) senar|creditos? presumidos?",
    "fiscal operacional": r"nfs-e|nf-e|nfc-e|ct-e|mdf-e|cfop|cclasstrib|split payment|apuracao assistida|"
                         r"documentos? fiscais? eletronicos?|obrigacoes? (?:tributarias?|acessorias?)|cnpj alfanumerico|"
                         r"declaracao de regimes especificos|processo administrativo (?:fiscal|tributario)|"
                         r"credito tributario|transacao tributaria|beneficios? fiscais|conformidade tributaria|"
                         r"restituicao tributaria|ressarcimento tributario|fiscalizacao tributaria",
    "aduana": r"tributacao aduaneira|declaracao aduaneira|imposto de importacao|imposto de exportacao|regime aduaneiro|tarifa externa comum|"
              r"aliquotas? (?:do imposto de importacao|da tarifa externa comum)|drawback",
    "politica fiscal": r"responsabilidade fiscal|renuncia de receita|meta de resultado primario|regime fiscal sustentavel|"
                       r"renuncia fiscal|limite de despesas primarias",
}
TEMAS = {nome: re.compile(r"\b(?:" + expressao + r")\b") for nome, expressao in TEMAS.items()}
EFEITO = re.compile(
    r"\b(?:alter[ae]|revog[ae]|regulament[ae]|regulamento|estabelec[ea]|disciplin[ae]|institu[ie]|incidencia|"
    r"isencao|aliquotas?|diferimento|credito(?:s)?|cobranca|arrecadacao|tributacao|dispoe sobre|"
    r"fixa|aprova|apura(?:cao|r)|suspensao|parcelamento|restituicao|ressarcimento|compensacao|"
    r"recolhimento|dispensa|emissao|habilita|calculo|exclusao|prorrog[ae]|regime|obrigatoriedade|"
    r"deducao|declaracao|responde|corrige|retifica|retificacao|republica|republicacao|ratifica|inclui|trata (?:do|da|de))\b"
)
VINCULO = re.compile(r"\b(?:altera|regulamenta|revoga|retifica|republica)\s+(?:a|o)\s+"
                     r"(?:lei complementar\s+n[o.]?\s*(?:214|227)\b|decreto\s+n[o.]?\s*12\.?955\b|"
                     r"resolucao cgibs\s+n[o.]?\s*6\b)")
PESSOAL = re.compile(r"\b(?:portarias? (?:de )?pessoal|designar|exonerar|nomear|aposentar|dispensar (?:o|a) servidor|"
                     r"ferias|diarias (?:e passagens|no pais)|afastamento do pais|movimentacao de servidor|redistribuir o cargo)\b")
ATOS_ALHEIOS = {
    "licitacao_contrato": r"\b(?:aviso de licitacao|edital de licitacao|extrato de contrato|homologa a licitacao|pregao eletronico)\b",
    "sanitario": r"\b(?:vigilancia sanitaria|agencia nacional de vigilancia sanitaria|anvisa|registro sanitario|medicamentos? e insumos farmaceuticos)\b",
    "societario": r"\b(?:homologar a eleicao|homologacao de eleicao|homologar a escolha|assembleia geral ordinaria|"
                 r"eleicao de administradores|administradores eleitos|autorizar o funcionamento|autoriza o funcionamento|"
                 r"transferencia de controle societario|alteracao de capital social)\b",
    "administrativo": r"\b(?:processo administrativo de responsabilizacao|autoriza.*radiodifusao|"
                      r"reconhec(?:e|imento de) (?:o )?curso|credenciamento de (?:faculdade|universidade))\b",
}
ATOS_ALHEIOS = {nome: re.compile(expressao) for nome, expressao in ATOS_ALHEIOS.items()}
PRIORIDADE = re.compile(r"\b(?:receita federal|ministerio da fazenda|comite gestor do ibs|presidencia da republica|"
                        r"confaz|pgfn|procuradoria-geral da fazenda nacional|camara dos deputados|senado federal|"
                        r"comite gestor do simples nacional|sefaz|secretaria de estado de fazenda|sedec|condeprodemat)\b")
OBJETO_TRIBUTARIO = re.compile(
    r"\b(?:obrigacoes? (?:tributarias?|acessorias?)|"
    r"(?:credito|beneficio|incentivo|renuncia) (?:fiscais?|tributarios?)|"
    r"compensacao tributaria|apuracao assistida|fiscalizacao tributaria|"
    r"responsabilidade fiscal|regimes? (?:tributarios?|aduaneiros?)|"
    r"imposto de renda|imposto sobre a renda|imposto seletivo|contribuicoes? previdenciarias?)\b"
)


def objeto_material(corpo):
    corpo = normalizar(corpo)
    partes = re.split(r"\b(?:resolvem?\s*:|d\s*e\s*c\s*r\s*e\s*t\s*a\s*:)", corpo, maxsplit=1)
    if len(partes) > 1:
        return partes[1].strip()
    if re.search(r"\b(?:no uso das atribuicoes|tendo em vista o disposto|considerando o disposto)\b", corpo):
        return ""
    return corpo.strip()


def classificar(titulo, ementa, corpo="", orgao="", secao=""):
    titulo = normalizar(titulo)
    ementa = normalizar(ementa)
    material = objeto_material(corpo)
    prioridade = bool(PRIORIDADE.search(normalizar(orgao)))
    secundario = secao.upper().startswith(("DO2", "DO3"))
    objeto = " ".join((titulo, ementa, material[:4500]))
    topo = " ".join((titulo, ementa, material[:550]))
    temas = [nome for nome, regra in TEMAS.items() if regra.search(objeto)]
    alvo = VINCULO.search(objeto)
    efeito = bool(EFEITO.search(ementa + " " + material[:1600]))
    contexto = bool(OBJETO_TRIBUTARIO.search(objeto))
    pessoal = PESSOAL.search(topo)
    alheio = next((nome for nome, regra in ATOS_ALHEIOS.items() if regra.search(topo)), None)
    efeito_direto = bool(alvo or (efeito and contexto))

    def decisao(resultado, motivo):
        return {"resultado": resultado, "motivo": motivo, "temas": temas, "orgao_prioritario": prioridade}

    if pessoal and (secundario or not efeito_direto):
        return decisao("irrelevante", "ato_de_pessoal")
    if alheio and not efeito_direto:
        return decisao("irrelevante", alheio)
    if alvo:
        return decisao("relevante", "altera_regulamenta_ou_corrige_norma_tributaria")
    if temas and efeito and (contexto or (prioridade and not secundario)):
        return decisao("relevante", "objeto_tributario_com_efeito_identificavel")
    # Para órgãos de outros setores ou seções de pessoal/contratos, exige o tributo
    # perto da regra material, sem atribuir valor probatório ao preâmbulo ou à lotação.
    primeiro = ementa + " " + material[:950]
    if efeito and not secundario and any(regra.search(primeiro) for regra in TEMAS.values()):
        return decisao("relevante", "tema_e_efeito_na_ementa_ou_dispositivo")
    if temas or (not material and not ementa):
        return decisao("duvidoso", "evidencia_material_insuficiente")
    return decisao("irrelevante", "sem_objeto_tributario_identificavel")
