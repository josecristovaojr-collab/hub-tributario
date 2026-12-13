"""Gera uma proposta de revisão e uma trilha local a partir de um retrato do acervo."""
import argparse
from collections import Counter
import json
from pathlib import Path

from atualizar_radar import validar
from relevancia_tributaria import classificar


def revisar(dados, verificados):
    saida = {**dados, "normas": []}
    auditoria = []
    for item in dados["normas"]:
        identidade = item.get("id") or item.get("url")
        if identidade in verificados:
            decisoes = {"resultado": "relevante", "motivo": "acervo_previamente_verificado"}
        else:
            assunto = item.get("assunto", "")
            secao = next((edicao["secao"] for edicao in item.get("dou", [])), "")
            titulo = f"{item['tipo']} {item['numero']}"
            decisoes = classificar(titulo, "", assunto, item.get("orgao", ""), secao)
        auditoria.append({
            "id": identidade, "numero": item["numero"], "tipo": item["tipo"],
            "url": item.get("url"), **decisoes,
        })
        if decisoes["resultado"] == "relevante":
            saida["normas"].append(item.copy())
    ids = {item.get("id") for item in [*saida["normas"], *saida["projetos"]]}
    relacoes_suspensas = []
    for item in saida["normas"]:
        if "relacoes" not in item:
            continue
        relacoes = []
        for relacao in item["relacoes"]:
            destino = relacao.get("destino")
            if destino and destino not in ids:
                relacoes_suspensas.append({"origem": item.get("id"), **relacao})
            else:
                relacoes.append(relacao)
        item["relacoes"] = relacoes
    validar(saida)
    return saida, {
        "total": len(auditoria),
        "classificacao": Counter(item["resultado"] for item in auditoria),
        "especies_preservadas": Counter(item["tipo"] for item in saida["normas"]),
        "relacoes_suspensas": relacoes_suspensas,
        "registros": auditoria,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for argumento in ("origem", "verificados", "destino", "auditoria"):
        parser.add_argument(argumento, type=Path)
    args = parser.parse_args()
    origem = json.loads(args.origem.read_text(encoding="utf-8"))
    base = json.loads(args.verificados.read_text(encoding="utf-8"))
    verificados = {item.get("id") or item.get("url") for item in base["normas"]}
    saida, relatorio = revisar(origem, verificados)
    for caminho, dados in ((args.destino, saida), (args.auditoria, relatorio)):
        caminho.write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(relatorio["classificacao"], ensure_ascii=False))


if __name__ == "__main__":
    main()
