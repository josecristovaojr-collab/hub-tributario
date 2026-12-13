from contextlib import redirect_stdout
from collections import Counter
from io import BytesIO, StringIO
from datetime import date
import unittest
from unittest.mock import Mock, patch
from urllib.error import HTTPError, URLError
from zipfile import BadZipFile, ZipFile

from atualizar_legislacao import integrar_publicacoes_dou
from coletar_inlabs import (ORIGEM, SemRedirecionamentoExterno, arquivos_listados, coletar,
                            interpretar_xml, ler_zip, referencia_certificada)


def xml(titulo, ementa, *, id_artigo="1234", secao="DO1", tipo="Lei Complementar", corpo=""):
    return f"""<xml><article id="{id_artigo}" pubName="{secao}" artType="{tipo}"
      pubDate="13/12/2026" editionNumber="239-A" numberPage="1"
      artCategory="Ministério da Fazenda/Secretaria Especial da Receita Federal do Brasil"
      pdfPage="http://pesquisa.in.gov.br/imprensa/jsp/visualiza/index.jsp?data=13/12/2026&amp;jornal=600&amp;pagina=1">
      <body><Identifica>{titulo}</Identifica><Ementa>{ementa}</Ementa>
      <Texto><![CDATA[<p>{corpo}</p>]]></Texto></body></article></xml>""".encode()


class InlabsTest(unittest.TestCase):
    def test_lei_complementar_e_link_certificado(self):
        ato, = interpretar_xml(xml("LEI COMPLEMENTAR Nº 257, DE 12 DE DEZEMBRO DE 2026",
                                   "Dispõe sobre obrigações tributárias."), "2026-12-13", "DO1")
        self.assertEqual((ato["tipo"], ato["numero"]), ("Lei Complementar", "Lei Complementar nº 257/2026"))
        self.assertIn("pesquisa.in.gov.br", ato["url"])
        self.assertEqual(ato["dou"][0]["secao"], "DO1")
        self.assertNotIn("Texto", ato)

    def test_ato_tecnico_extra_e_relevancia_aduaneira(self):
        ato, = interpretar_xml(xml("ATO TÉCNICO CONJUNTO RFB/CGIBS Nº 16, DE 13 DE DEZEMBRO DE 2026",
                                   "Aprova documentação.", secao="DO1E", corpo="Leiaute da declaração aduaneira."),
                                "2026-12-13", "DO1E")
        self.assertEqual(ato["tipo"], "Ato Técnico Conjunto")
        self.assertEqual(ato["dou"][0]["secao"], "DO1E")

    def test_exclui_licitacao_e_reconhece_suplemento_do_indice(self):
        texto = xml("AVISO DE LICITAÇÃO Nº 6", "Contrato para Receita Federal e ICMS.", secao="DO3")
        self.assertEqual(list(interpretar_xml(texto, "2026-12-13", "DO3")), [None])
        self.assertEqual(arquivos_listados("href=2026-12-13-DO1S.zip e 2026-12-12-DO1.zip", "2026-12-13"),
                         ["2026-12-13-DO1S.zip"])

    def test_retificacao_e_republicacao_preservam_ato_e_fonte_original(self):
        antigo = {"id": "federal:decreto:2026:100", "tipo": "Decreto", "numero": "Decreto nº 100/2026",
                  "data": "2026-12-12", "fonte": "Planalto", "url": "https://www.planalto.gov.br/ato"}
        publicacoes = [
            next(interpretar_xml(xml(titulo, "Corrige texto tributário.", id_artigo=chave, tipo=titulo,
                                      corpo="No Decreto nº 100, de 12 de dezembro de 2026, sobre ICMS."),
                                  "2026-12-13", "DO1"))
            for titulo, chave in (("RETIFICAÇÃO", "1234"), ("REPUBLICAÇÃO", "1235"))
        ]
        acervo = [antigo]
        resultado = integrar_publicacoes_dou(acervo, publicacoes)
        self.assertEqual((resultado["novos"], resultado["atualizados"], resultado["duplicidades"]), (0, 1, 2))
        self.assertEqual([p["natureza"] for p in antigo["dou"]], ["retificação", "republicação"])
        self.assertEqual(antigo["url"], "https://www.planalto.gov.br/ato")
        self.assertEqual(integrar_publicacoes_dou(acervo, publicacoes)["atualizados"], 0)

    def test_pagina_pdf_compartilhada_nao_confunde_dois_atos(self):
        acervo = []
        publicacoes = [next(interpretar_xml(xml(f"DECRETO Nº {n}, DE 13 DE DEZEMBRO DE 2026",
                                                "Altera regra de ICMS.", id_artigo=str(n)),
                                            "2026-12-13", "DO1")) for n in (11, 12)]
        self.assertEqual(integrar_publicacoes_dou(acervo, publicacoes)["novos"], 2)
        self.assertEqual(acervo[0]["url"], acervo[1]["url"])

    def test_rejeita_html_e_retem_xmls_validos_em_zip_parcial(self):
        with self.assertRaises(BadZipFile):
            ler_zip(b"<html>Login</html>", "2026-12-13", "DO1", Counter())
        arquivo = BytesIO()
        with ZipFile(arquivo, "w") as zipado:
            zipado.writestr("a.xml", xml("LEI Nº 81, DE 13 DE DEZEMBRO DE 2026", "Estabelece obrigações acessórias do ICMS."))
            zipado.writestr("b.xml", b"<html>login</html>")
        estatisticas = Counter()
        self.assertEqual(len(ler_zip(arquivo.getvalue(), "2026-12-13", "DO1", estatisticas)), 1)
        self.assertEqual(estatisticas["xml_invalidos"], 1)

    def test_falha_autenticacao_nao_vaza_payload_ou_cookie(self):
        saida = StringIO()
        cliente = Mock()
        cliente.open.side_effect = HTTPError(ORIGEM, 401, "mensagem com senha de teste", {}, None)
        with patch("coletar_inlabs.build_opener", return_value=cliente), redirect_stdout(saida):
            registros, _ = coletar("email-de-teste@exemplo.invalid", "senha de teste", date(2026, 12, 13), 7, {})
        self.assertEqual(registros, [])
        self.assertIn("autenticação recusada", saida.getvalue())
        self.assertNotIn("senha de teste", saida.getvalue())
        self.assertNotIn("email-de-teste", saida.getvalue())
        with self.assertRaises(URLError):
            SemRedirecionamentoExterno().redirect_request(None, None, 307, "", {}, "https://externo.invalid/")
        self.assertIsNone(referencia_certificada("https://inlabs.in.gov.br/index.php?cookie=privado"))

    def test_download_normal_e_extra_reaproveita_hash_sem_reinterpretar(self):
        data = date(2026, 12, 13)
        zipados = {}
        for secao, identificador in (("DO1", "1122"), ("DO1E", "3344")):
            memoria = BytesIO()
            with ZipFile(memoria, "w") as arquivo:
                arquivo.writestr("ato.xml", xml(f"DECRETO Nº {identificador}, DE 13 DE DEZEMBRO DE 2026",
                                                "Trata do ICMS.", id_artigo=identificador, secao=secao))
            zipados[f"{data}-{secao}.zip"] = memoria.getvalue()
        cookie = Mock()
        cookie.name = "inlabs_session_cookie"
        cliente = Mock()

        def resposta(pedido, timeout):
            endereco = pedido if isinstance(pedido, str) else pedido.full_url
            if "dl=" in endereco:
                arquivo = endereco.split("dl=")[1]
                if arquivo not in zipados:
                    raise HTTPError(endereco, 404, "", {}, None)
                conteudo = zipados[arquivo]
            else:
                conteudo = b"<html>Indice autorizado</html>"
            stream = BytesIO(conteudo)
            stream.geturl = lambda: endereco
            return stream

        cliente.open.side_effect = resposta
        hashes = {}
        with patch("coletar_inlabs.CookieJar", return_value=[cookie]), patch(
                "coletar_inlabs.build_opener", return_value=cliente), redirect_stdout(StringIO()):
            itens, resultado = coletar("teste@example.invalid", "senha", data, 1, hashes)
            itens_repetidos, repetido = coletar("teste@example.invalid", "senha", data, 1, hashes)
            itens_historicos, historico = coletar("teste@example.invalid", "senha", data, 1, hashes,
                                                 historico=True, secoes=("DO1", "DO1E"))
            _, retomada = coletar("teste@example.invalid", "senha", data, 1, hashes,
                                  historico=True, secoes=("DO1", "DO1E"))
        self.assertEqual((len(itens), resultado["processados"], resultado["nao_localizados_http404"]), (2, 2, 4))
        self.assertEqual((len(itens_repetidos), repetido["inalterados"]), (0, 2))
        self.assertEqual((len(itens_historicos), historico["arquivos_ja_concluidos"]), (0, 2))
        self.assertEqual(retomada["dias_ja_concluidos"], 1)
        self.assertEqual(set(hashes), {*zipados, f"lote:{data}:DO1,DO1E"})


if __name__ == "__main__":
    unittest.main()
