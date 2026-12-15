import unittest

from atualizar_mercado import FONTES, cotacoes, integrar, previa
from atualizar_radar import aplicar_diretrizes



class MercadoTest(unittest.TestCase):
    def test_diretrizes_preservam_outro_radar(self):
        item = {"titulo": "Produção de algodão", "resumo": "", "radares": ["tributario", "agro"]}
        regra = {"categoria": "tributario", "expressoes": ["algodao"]}
        aplicar_diretrizes(item, [regra, regra])
        self.assertEqual(item["assuntos"], ["Prioridade editorial"])
        aplicar_diretrizes(item, [{**regra, "acao": "excluir"}])
        self.assertEqual(item["radares"], ["agro"])
        aplicar_diretrizes(item, [{"categoria": "agro", "expressoes": ["de"], "acao": "excluir"}])
        self.assertEqual(item["radares"], ["agro"])

    def test_copia_mercado(self):
        import json
        from atualizar_mercado import ARQUIVO
        dados = json.loads(ARQUIVO.read_text(encoding="utf-8"))
        js = ARQUIVO.with_name("mercado-local.js").read_text(encoding="utf-8").strip()
        self.assertEqual(json.loads(js.removeprefix("window.mercadoLocal=").removesuffix(";")), dados)
        self.assertTrue(all(x["preco"] > 0 and x["url"].startswith("https://www.noticiasagricolas.com.br/cotacoes/") for x in dados["cotacoes"]))
        self.assertEqual(len(integrar(dados["cotacoes"], [])), len(dados["cotacoes"]))

    def test_preco_e_variacao_jeito_publicado(self):
        tabela = {
            "data": "2026-12-11 13:21:00", "slug": FONTES["Soja"][0], "rodape": "Fonte: IMEA",
            "colunas": {"1": "Praça", "2": "Preço (R$/Sc de 60 kg)", "3": "Variação (%)"},
            "valores": {"1": {"1": "Campo Verde", "2": "144,60", "3": "0,00"},
                        "2": {"1": "Sem preço", "2": "-", "3": "-"}},
        }
        registros = list(cotacoes("Soja", tabela, "2026-12-14T12:00:00+00:00"))
        self.assertEqual(len(registros), 1)
        item = registros[0]
        self.assertEqual((item["preco"], item["variacao"], item["referencia"]), (144.6, 0, "2026-12-11"))
        self.assertEqual(integrar(registros, [{**item, "coletadoEm": "nova consulta"}]), registros)
        self.assertEqual(len(integrar(registros, [{**item, "referencia": "2026-12-12"}])), 2)

    def test_previsao_sem_informacao_rejeitada(self):
        with self.assertRaises(ValueError):
            previa({"timezone": "UTC", "daily": {}}, "")
