# Hub Tributário

## Abrir no navegador

Você pode dar dois cliques em `index.html`. O Radar lê a cópia local gerada em `data/radar-local.js`. Quando a pasta é servida por HTTP, o Hub também consulta `data/radar.json` em segundo plano.

Com Python 3 instalado, abra o terminal nesta pasta e execute:

```powershell
py -3 -m http.server 8000 --bind 127.0.0.1
```

Abra [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Para reencontrar suas tarefas, use o mesmo navegador, perfil e endereço, incluindo a porta.

O Hub lê as tarefas do painel anterior quando elas estão disponíveis no mesmo armazenamento. Se você usava o painel por duplo clique, abra o `painel.html` original no navegador em que salvou as tarefas. Nas ferramentas do navegador, consulte **Aplicativo → Armazenamento local**, copie o valor de `meu-dia-tarefas-v1` para um arquivo `.json` e escolha **Importar JSON** no Hub. A importação adiciona cartões ao quadro atual.

## Arquivos

- `index.html`, `hub.css` e `hub.js` formam a interface. Tarefas, tema e cores ficam no navegador. Backups antigos continuam válidos. Um backup novo inclui as cores e a importação acrescenta seus cartões ao quadro aberto.
- `data/radar.json` mantém `noticias` por data, `normas`, `projetos` e a fila `projetosPendentes`. A cópia JavaScript serve o mesmo acervo para abertura por duplo clique.
- `scripts/atualizar_radar.py` consulta os feeds da Agência Brasil, Agência Câmara, Agência Senado, Portal Contábeis, Receita Federal, JOTA e ConJur e páginas públicas do CGIBS e da Fazenda. Deduplica por URL, identificador e título por fonte. Busca fotos em metadados dos feeds e dos artigos.
- `scripts/atualizar_legislacao.py` consulta índices do Planalto, CGIBS, CONFAZ, SEFAZ-MT e Diário da ALMT. Os registros entram quando espécie, número, data, assunto e link podem ser extraídos. Acompanhamento legislativo usa as APIs públicas da Câmara e do Senado. O PLP 330/2026 entra no catálogo após a confirmação automática na Câmara.
- `.github/workflows/radar-diario.yml` executa o coletor todos os dias às 05h30, 12h15 e 18h00 no horário de Cuiabá, inclusive aos fins de semana. Para executar manualmente, clique em **Actions → Radar Tributário diário → Run workflow**, selecione `main` e confirme. A branch `main` deve ser a padrão, e o `GITHUB_TOKEN` precisa poder gravar o acervo nela. Os erros de cada fonte aparecem no log da etapa de coleta.

Para executar a coleta, use `py -3 scripts/atualizar_radar.py` com acesso à internet. Para verificar o acervo e a cópia local, use `py -3 scripts/atualizar_radar.py --validar`. Os testes de coleta podem ser executados com `py -3 -m unittest discover -s scripts -p "test_*.py"`.

O coletor lê o índice técnico da NFS-e e preserva versões reconhecidas. A extração no índice de decretos do IOMAT foi validada com um ato de ICMS de 2025. A leitura das edições da seção 1, normal e extra, do DOU depende dos metadados do índice público. O formato retornado no teste não permitiu extrair atos. O catálogo Normas da Receita Federal continua como fonte de conferência.

### Coleta complementar do DOU pelo INLabs

O workflow disponibiliza os Secrets `INLABS_EMAIL` e `INLABS_PASSWORD` somente para **Consultar e interpretar edições do INLabs**. A coleta agendada olha os sete dias mais recentes. A execução manual permite lotes de 7 a 21 dias e o parâmetro `offset_inlabs` desloca o início do lote para trás. Para lotes sucessivos de 14 dias, use offsets 0, 14, 28 e assim por diante até o limite disponível no portal.

O coletor consulta DO1, DO2, DO3, extras e variantes ZIP anunciadas no índice diário. O runner valida e processa os ZIPs e XMLs em memória. O cache guarda apenas as impressões SHA-256 dos arquivos processados. O Hub recebe metadados e links oficiais quando identificados. A execução das demais fontes prossegue em caso de falha no INLabs.

Para ativar o GitHub Pages, abra **Settings → Pages → Build and deployment → Source** e selecione **GitHub Actions**. Em **Settings → Secrets and variables → Actions → Variables**, clique em **New repository variable** e crie `PUBLICAR_RADAR_PAGES` com valor `true`. Execute o workflow manualmente em `main` para testar a coleta e a implantação. A execução publica a interface e o acervo validado no próprio workflow. Envios à `main` também publicam o acervo versionado.

As tarefas ficam no armazenamento do navegador. Para acessá-las no endereço publicado, exporte um JSON pelo Hub local e importe-o pelo Hub online. Guarde o backup fora do repositório público.
