"""Atualiza observações públicas e preserva séries e a última previsão válida."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
import json
import math
from pathlib import Path
import re
import sys
import unicodedata
from urllib.parse import urlencode
from urllib.request import Request, urlopen

RAIZ = Path(__file__).resolve().parents[1]
ARQUIVO = RAIZ / "data" / "mercado.json"
PORTAL = "https://www.noticiasagricolas.com.br/cotacoes/"
FONTES = {
    "Soja": ("soja/soja-disponivel-imea", "saca de 60 kg"),
    "Milho": ("milho/milho-disponivel-imea", "saca de 60 kg"),
    "Boi gordo": ("boi-gordo/boi-a-vista-imea", "arroba"),
    "Algodão": ("algodao/algodao-imea", "arroba"),
}
PREVISAO = "https://api.open-meteo.com/v1/forecast"
PARAMETROS = {
    "current": "temperature_2m,weather_code",
    "daily": "temperature_2m_min,temperature_2m_max,precipitation_probability_max,precipitation_sum,weather_code",
    "timezone": "America/Cuiaba", "forecast_days": 7,
}


def obter(url):
    with urlopen(Request(url, headers={"User-Agent": "HubTributario/1.0"}), timeout=12) as resposta:
        return json.loads(resposta.read(1_000_000))


def nome(texto):
    return "".join(c for c in unicodedata.normalize("NFKD", texto.casefold()) if not unicodedata.combining(c))


def numero(valor):
    if not isinstance(valor, str) or not re.fullmatch(r"[+-]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?", valor.strip()):
        return None
    resultado = float(valor.replace(".", "").replace(",", "."))
    return resultado if math.isfinite(resultado) else None


def cotacoes(produto, tabela, coletado):
    rota, unidade = FONTES[produto]
    referencia = date.fromisoformat(tabela["data"][:10]).isoformat()
    if tabela.get("slug") != rota or "imea" not in nome(tabela.get("rodape", "")):
        raise ValueError("Série inesperada")
    colunas = {nome(rotulo): chave for chave, rotulo in tabela["colunas"].items()}
    praca = next((chave for rotulo, chave in colunas.items() if rotulo in {"praca", "municipio", "munipicio"}), None)
    precos = [chave for rotulo, chave in colunas.items() if ("r$/@" if unidade == "arroba" else "r$/sc de 60 kg") in rotulo]
    if not praca or len(precos) != 1:
        raise ValueError("Praça ou unidade não reconhecida")
    variacao = colunas.get("variacao (%)", "")
    for linha in tabela["valores"].values():
        valor = numero(linha.get(precos[0]))
        cidade = linha.get(praca, "").strip()
        if valor is None or valor <= 0 or not cidade:
            continue
        yield {
            "produto": produto, "praca": cidade, "municipio": cidade, "regiao": "MT",
            "preco": valor, "unidade": unidade, "moeda": "BRL", "fonte": "IMEA via Notícias Agrícolas",
            "referencia": referencia, "coletadoEm": coletado, "variacao": numero(linha.get(variacao)),
            "serie": rota, "url": PORTAL + rota,
        }


def integrar(anteriores, novos):
    def chave(item):
        return tuple(item[campo] for campo in ("produto", "praca", "fonte", "unidade", "serie", "referencia"))
    acervo = {chave(item): item for item in anteriores}
    for item in novos:
        anterior = acervo.get(chave(item))
        if anterior and all(anterior[campo] == item[campo] for campo in ("preco", "variacao")):
            continue
        acervo[chave(item)] = item
    return sorted(acervo.values(), key=lambda x: (x["referencia"], x["produto"], x["praca"]), reverse=True)


def previa(dados, coletado):
    if dados.get("timezone") != "America/Cuiaba" or not dados.get("daily", {}).get("time"):
        raise ValueError("Previsão incompleta")
    return {"municipio": "Cuiabá", "fonte": "Open-Meteo", "coletadoEm": coletado,
            "atual": dados.get("current", {}), "dias": dados["daily"]}


def atualizar(dados, modo, coletado):
    def ler_produto(produto):
        try:
            return list(cotacoes(produto, obter(PORTAL + FONTES[produto][0] + ".json"), coletado))
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as erro:
            print(f"Cotações de {produto}: {erro}", file=sys.stderr)
            return []
    if modo in ("tudo", "cotacoes"):
        with ThreadPoolExecutor(max_workers=4) as executor:
            for registros in executor.map(ler_produto, FONTES):
                print(f"Cotações: {len(registros)} registro(s) obtido(s).")
                dados["cotacoes"] = integrar(dados["cotacoes"], registros)
    if modo in ("tudo", "clima"):
        try:
            dados["clima"] = previa(obter(PREVISAO + "?" + urlencode({
                **PARAMETROS, "latitude": -15.60, "longitude": -56.10,
            })), coletado)
        except (OSError, ValueError, KeyError, TypeError) as erro:
            print(f"Clima: {erro}", file=sys.stderr)
    return dados


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--modo", choices=("tudo", "cotacoes", "clima"), default="tudo")
    args = parser.parse_args()
    dados = json.loads(ARQUIVO.read_text(encoding="utf-8")) if ARQUIVO.exists() else {"cotacoes": [], "clima": None}
    dados = atualizar(dados, args.modo, datetime.now(timezone.utc).isoformat(timespec="seconds"))
    conteudo = json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
    for caminho, valor in ((ARQUIVO, conteudo), (ARQUIVO.with_name("mercado-local.js"), "window.mercadoLocal=" + conteudo + ";")):
        temporario = caminho.with_suffix(".tmp")
        temporario.write_text(valor + "\n", encoding="utf-8")
        temporario.replace(caminho)


if __name__ == "__main__":
    main()
