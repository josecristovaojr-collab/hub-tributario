import unittest

from relevancia_tributaria import classificar
from atualizar_legislacao import artigos_rtc
from revisar_biblioteca import revisar


class RelevanciaTest(unittest.TestCase):
    def test_tributos_e_orgaos_nao_prioritarios(self):
        for materia in ("a alíquota do IBS", "o cálculo da CBS", "a apuração do PIS/Pasep",
                        "a cobrança da COFINS", "a incidência do Imposto Seletivo",
                        "a tributação das altas rendas no IRPF"):
            with self.subTest(materia=materia):
                decisao = classificar("Resolução nº 1", f"Altera {materia}.", orgao="Outro órgão", secao="DO1")
                self.assertEqual(decisao["resultado"], "relevante")

    def test_contexto_administrativo(self):
        exemplos = [
            ("Designar servidora para representar o Ministério.", "DO2"),
            ("Homologar a eleição de administradores da empresa inscrita no CNPJ.", "DO1"),
            ("Aprova requisitos de registro sanitário.", "DO1"),
            ("Estabelece o uso do CNPJ para identificar instituições conveniadas.", "DO1"),
        ]
        for objeto, secao in exemplos:
            with self.subTest(objeto=objeto):
                decisao = classificar("Portaria nº 1", objeto, orgao="Receita Federal", secao=secao)
                self.assertEqual(decisao["resultado"], "irrelevante")
        decisao = classificar("Portaria nº 1", "", "No uso das atribuições sobre ICMS, resolve: Designar servidor.")
        self.assertEqual(decisao["motivo"], "ato_de_pessoal")

    def test_amostras_do_dou(self):
        self.assertEqual(classificar("Portaria MF nº 314/2026", "",
                                    "Tendo em vista o disposto no Convênio ICMS nº 133, resolve: Designar representante.",
                                    "Ministério da Fazenda", "DO2")["resultado"], "irrelevante")
        self.assertEqual(classificar("Portaria Interministerial MF/MS nº 83/2026",
                                    "Fixa o valor global máximo das deduções do imposto sobre a renda.",
                                    orgao="Ministério da Fazenda", secao="DO1E")["resultado"], "relevante")
        self.assertEqual(classificar("Retificação de Convênio ICMS nº 129/2026", "",
                                    "Retificação na cláusula segunda do Convênio ICMS nº 129.",
                                    "Ministério da Fazenda", "DO1")["resultado"], "relevante")
        self.assertEqual(classificar("Ato Declaratório nº 1", "Informações sobre ICMS.")["resultado"], "duvidoso")

    def test_revisao_preserva_identidade_relacoes_e_versoes(self):
        base = {"tipo": "Lei Complementar", "numero": "214/2025", "id": "lei", "assunto": "Base",
                "data": "2025-01-16", "url": "https://exemplo.invalid/lei"}
        doc = {"tipo": "Nota Técnica", "numero": "NT 001", "id": "nt", "assunto": "Leiaute",
               "data": "2026-12-10", "url": "https://exemplo.invalid/nota",
               "versoes": [{"rotulo": "1.0", "url": "https://exemplo.invalid/nota", "atual": True}],
               "relacoes": [{"tipo": "complementa", "destino": "lei"}]}
        pessoal = {**base, "id": "pessoal", "numero": "Portaria de pessoal", "assunto": "Designar servidores."}
        dados = {"atualizadoEm": "2026-12-13T22:00:00+00:00", "noticias": {},
                 "normas": [base, doc, pessoal], "projetos": []}
        saida, relatorio = revisar(dados, {"lei", "nt"})
        self.assertEqual(saida["normas"], [base, doc])
        self.assertEqual(relatorio["classificacao"]["irrelevante"], 1)

    def test_noticias_sao_indices_da_mesma_fonte(self):
        itens = [("h3", "Documentação técnica da DeRE", ["/novo-documento", "https://exemplo.invalid/artigo"]),
                 ("h3", "Outro assunto", ["/institucional"])]
        self.assertEqual(list(artigos_rtc(itens, "https://www.cgibs.gov.br/noticias")),
                         ["https://www.cgibs.gov.br/novo-documento"])
