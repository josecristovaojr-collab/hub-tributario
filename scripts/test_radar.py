import unittest
from unittest.mock import patch

from atualizar_legislacao import acrescentar_normas, atos_cgibs, atualizar_projetos
from atualizar_radar import acrescentar, enriquecer, ler_feed


class RadarTest(unittest.TestCase):
    def test_normaliza_url_e_preserva_coberturas_de_portais_distintos(self):
        anterior = dict(url="https://www.exemplo.com/ibscbs?utm_source=rss", titulo="Regra do IBS",
                        fonte="Portal A", data="2026-12-08")
        historico = {"2026-12-08": [anterior]}
        repetida = dict(anterior, url="https://exemplo.com/ibscbs/", imagem="https://exemplo.com/foto.png")
        outra = dict(anterior, fonte="Portal B", url="https://outra.com/noticia")
        self.assertEqual(acrescentar(historico, [repetida, outra]), (1, 1))
        self.assertEqual(anterior["imagem"], repetida["imagem"])
        self.assertEqual(acrescentar(historico, [repetida, outra]), (0, 0))

    def test_feed_prioriza_imagem_valida_e_rejeita_logotipo(self):
        xml = b"""<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item>
          <title>Reforma tributaria e IBS</title><guid>123</guid>
          <link>https://example.com/materia</link><pubDate>Tue, 08 Dec 2026 08:00:00 GMT</pubDate>
          <media:content url="/logo.png" medium="image"/>
          <enclosure type="image/jpeg" url="/foto.jpg"/>
        </item></channel></rss>"""
        artigo, = ler_feed(xml, "Portal", "https://example.com/rss")
        with patch("atualizar_radar.imagem_valida", return_value=True) as verificar:
            enriquecer(artigo)
        verificar.assert_called_once_with("https://example.com/foto.jpg")
        self.assertEqual(artigo["imagem"], "https://example.com/foto.jpg")
        self.assertNotIn("_imagensFeed", artigo)

    def test_ato_publicado_tem_identificador_estavel(self):
        html = """<h4>ATO CONJUNTO RFB/CGIBS Nº 8, DE 13 DE NOVEMBRO DE 2026</h4>
        <p><a href="/upload/arquivos/ato.pdf">Arquivo</a></p>
        <p>Dispõe sobre a inscrição no CNPJ.</p>"""
        ato, = atos_cgibs(html, "https://www.cgibs.gov.br/atos-conjuntos")
        self.assertEqual(ato["data"], "2026-11-13")
        acervo = []
        self.assertEqual(acrescentar_normas(acervo, [ato, ato]), 1)

    def test_proposicao_com_falha_preserva_situacao(self):
        projeto = dict(id="camara:PLP:2026:337", codigo=2662753, situacao="Apresentado",
                       movimentacao="2026-12-08")
        with patch("atualizar_legislacao.ler", side_effect=OSError("indisponível")):
            self.assertEqual(atualizar_projetos([projeto]), 0)
        self.assertEqual(projeto["situacao"], "Apresentado")


if __name__ == "__main__":
    unittest.main()
