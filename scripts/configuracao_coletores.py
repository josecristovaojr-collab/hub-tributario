"""Configuração opcional de fontes e prioridades em um projeto Supabase aprovado."""
from dataclasses import dataclass
import json
import os
import re
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import sys


@dataclass(frozen=True)
class Configuracao:
    fontes: tuple = ()
    diretrizes: tuple = ()

    def categorias(self, endereco):
        registros = [r for r in self.fontes if r.get("url") == endereco]
        if not registros:
            return None
        return registros[0].get("categorias", []) if registros[0].get("habilitada") is True else []


def carregar():
    origem = os.environ.get("HUB_SUPABASE_URL", "")
    chave = os.environ.get("HUB_SUPABASE_PUBLISHABLE_KEY", "")
    if not origem or not chave:
        return Configuracao()
    if not re.fullmatch(r"https://[a-z0-9]+\.supabase\.co", origem) or not re.fullmatch(r"sb_publishable_[A-Za-z0-9_-]+", chave):
        print("Configuração do Hub: endereço ou chave pública inválidos.", file=sys.stderr)
        return Configuracao()
    from urllib.request import HTTPRedirectHandler, build_opener

    class Direto(HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            raise HTTPError(req.full_url, code, "Redirecionamento recusado", headers, fp)

    pedido = Request(origem + "/rest/v1/hub_configuracoes?ativo=eq.true&order=id.desc&limit=100&select=tipo,dados",
                     headers={"apikey": chave})
    try:
        with build_opener(Direto()).open(pedido, timeout=8) as resposta:
            itens = json.loads(resposta.read(2_000_000))
        fontes, diretrizes = [], []
        for item in itens:
            dados = item.get("dados")
            if not isinstance(dados, dict):
                continue
            if item.get("tipo") == "fonte":
                fontes.append(dados)
            elif item.get("tipo") == "diretriz":
                diretrizes.append(dados)
        return Configuracao(tuple(fontes), tuple(diretrizes))
    except (OSError, ValueError, AttributeError, TypeError):
        print("Configuração externa indisponível. Aplicam-se as fontes padrões.", file=sys.stderr)
        return Configuracao()
