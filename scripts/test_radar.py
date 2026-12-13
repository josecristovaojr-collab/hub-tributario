import unittest
from unittest.mock import patch

from atualizar_legislacao import NFS_E, acrescentar_normas, atos_cgibs, atualizar_projetos, notas_nfse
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

    def test_nota_nfse_preserva_versao_anterior_ao_atualizar(self):
        html = """
        <p><a href="/nfse/nt-009-v1-03.pdf">Nota Técnica SE/CGNFS-e nº 009versão 1.03 (12/12/2026)</a></p>
        <p><a href="/nfse/nt-009-v1-02.pdf">Nota Técnica SE/CGNFS-e nº 009versão 1.02 (23/10/2026)</a></p>
        """
        atual, anterior = notas_nfse(html, NFS_E)
        acervo = [anterior]
        self.assertEqual(acrescentar_normas(acervo, [atual]), 1)
        self.assertEqual(acrescentar_normas(acervo, [atual]), 0)
        self.assertEqual(acervo[0]["url"], atual["url"])
        self.assertEqual([(v["rotulo"], v["atual"]) for v in acervo[0]["versoes"]],
                         [("1.03", True), ("1.02", False)])

    def test_decreto_estadual_nao_duplica_entre_diario_e_sefaz(self):
        anterior = dict(id="mt:decreto:2026:42", tipo="Decreto", numero="Decreto nº 42/2026",
                        data="2026-12-12", fonte="SEFAZ-MT", url="https://www.sefaz.mt.gov.br/decreto/42")
        outro = dict(anterior, id="mt:decreto:iomat:2026:42", fonte="IOMAT",
                     url="https://iomat.mt.gov.br/decreto/42")
        self.assertEqual(acrescentar_normas([anterior], [outro]), 0)

    def test_ato_tecnico_com_pacote_fica_na_especie_correta(self):
        html = """<h4>ATO TÉCNICO CONJUNTO RFB/CGIBS Nº 14, DE 3 DE DEZEMBRO DE 2026</h4>
        <p><a href="/upload/arquivos/ato.pdf">Íntegra</a></p>
        <p>Dispõe sobre aprovação de documentação técnica.</p>
        <p><a href="/upload/arquivos/notas.zip">Notas aprovadas</a></p>"""
        ato, = atos_cgibs(html, "https://www.cgibs.gov.br/atos-tecnicos-conjuntos")
        self.assertEqual(ato["tipo"], "Ato Técnico Conjunto")
        self.assertEqual(ato["relacoes"][0]["url"], "https://www.cgibs.gov.br/upload/arquivos/notas.zip")

    def test_alteracao_explicita_acrescenta_relacao_sem_duplicar_a_norma(self):
        html = """<h4>RESOLUÇÃO CGIBS Nº 6, DE 30 DE ABRIL DE 2026</h4>
        <p><a href="/upload/arquivos/6.pdf">Íntegra</a></p><p>Regulamenta o IBS.</p>
        <h4>RESOLUÇÃO CGIBS Nº 23, DE 2 DE DEZEMBRO DE 2026</h4>
        <p><a href="/upload/arquivos/23.pdf">Íntegra</a></p>
        <p>Altera a Resolução CGIBS nº 6, de 30 de abril de 2026.</p>"""
        base, modificadora = atos_cgibs(html, "https://www.cgibs.gov.br/regulamentos")
        anterior = dict(modificadora)
        anterior.pop("relacoes")
        acervo = [base, anterior]
        self.assertEqual(acrescentar_normas(acervo, [modificadora]), 1)
        self.assertEqual(acrescentar_normas(acervo, [modificadora]), 0)
        self.assertEqual(len(acervo), 2)
        self.assertEqual(anterior["relacoes"][0]["destino"], base["id"])


if __name__ == "__main__":
    unittest.main()
