import json
import unittest
from unittest.mock import patch, MagicMock

from atualizar_radar import aplicar_diretrizes
from configuracao_coletores import carregar


class ConfiguracaoHubTest(unittest.TestCase):
    @patch.dict("os.environ", {"HUB_SUPABASE_URL": "https://exemplo.supabase.co",
                              "HUB_SUPABASE_PUBLISHABLE_KEY": "sb_publishable_teste"})
    @patch("urllib.request.build_opener")
    def test_fontes_e_diretrizes_publicadas(self, opener):
        url = "https://www.gov.br/conab/pt-br/assuntos/noticias"
        itens = [
            {"tipo": "fonte", "dados": {"url": url, "habilitada": True, "categorias": ["agro"]}},
            {"tipo": "fonte", "dados": {"url": url, "habilitada": False}},
            {"tipo": "diretriz", "dados": {"acao": "priorizar", "expressoes": ["soja"], "categoria": "agro"}},
            {"tipo": "diretriz", "dados": {"acao": "priorizar", "expressoes": ["milho"], "categoria": "agro"}},
        ]
        resposta = MagicMock()
        resposta.read.return_value = json.dumps(itens).encode()
        opener.return_value.open.return_value.__enter__.return_value = resposta
        configuracao = carregar()
        pedido = opener.return_value.open.call_args.args[0]
        self.assertIn("ativo=eq.true&order=id.desc", pedido.full_url)
        self.assertEqual(configuracao.categorias(url), ["agro"])
        noticia = {"titulo": "Safra de milho", "resumo": "", "radares": ["agro"]}
        aplicar_diretrizes(noticia, configuracao.diretrizes)
        self.assertIn("Prioridade editorial", noticia["assuntos"])
        itens[0]["dados"]["habilitada"] = False
        resposta.read.return_value = json.dumps(itens).encode()
        self.assertEqual(carregar().categorias(url), [])
