# Planejamento do Hub Tributário

## Conta e sincronização em 15/12/2026

Conexão pública configurada no Hub e no workflow. Sessão por aba e armazenamento segregado por usuário, envio e importação manuais, cópia anterior recuperável e conferência de revisão. Acesso anônimo às tabelas privadas recusado, função administrativa falsa e nenhuma configuração ativa na primeira leitura. Validar com duas contas autorizadas o isolamento RLS real, recuperação por e-mail e operações do administrador. Sem migração automática do espaço local. Aprimoramentos legislativos continuam suspensos.

## Retomada de 14/12/2026

Segunda entrega ce26829 publicada pelo Actions 49452117541 com 27 testes Python e testes do Kanban aprovados. Confirmados no Pages os favoritos municipais, configuração principal e download CSV. Testes locais confirmaram leitura e favoritos em ambos os radares e cadastro, pesquisa e edição de relato. Diagnóstico de 14/12 em Cuiabá com 11 de 12 conectores respondendo, incluindo 8 itens pertinentes de Notícias Agrícolas. Agência Câmara respondeu HTTP 404.
 
Histórico inicial com 62 preços de 11 e 14/12. Os 31 anteriores foram obtidos dos quatro arquivos IMEA via Notícias Agrícolas salvos em 14/12, 00h01 em Cuiabá. A data de coleta corresponde ao momento de gravação do arquivo de origem.

Prioridade vigente. Preservar a biblioteca publicada e os coletores existentes. Ficam para depois a classificação seletiva, novos filtros, biblioteca inteligente, pesquisa de normas oficiais com confirmação, seleções pessoais, promoção administrativa e vínculos temáticos por sinônimos e metadados. Protótipo preservado na cópia de restauração local.

Conciliação com 3242fca. Conferidos os campos, referências e listas de todos os registros locais. O acervo remoto contém os dados anteriores e foi mantido sem reenvio. JSON e cópia JavaScript equivalentes. Primeira coleta com 31 cotações em quatro produtos e previsão de Cuiabá.

Entrega 3f477cd publicada pelo Actions 49448304996. Edge público em 1280 e 390 px confirmou preços, clima e download CSV. Em perfil local temporário passaram arraste, movimento em tela estreita, status, prazo, urgência, foco, adição, troca e remoção de etiquetas em lote, exclusão, desfazer, restauração e envio persistente das três origens. Relato local criado em teste.

Segunda entrega. Municípios acompanhados, principal e preferências do resumo configuráveis. Diagnóstico dos 12 conectores via Actions, sem gravar acervo. Ações editoriais por expressão confirmada e categoria. Configuração global exige Supabase e testes de isolamento em duas contas. A próxima coleta real deverá confirmar as fontes individualmente. Gráficos exigem pelo menos duas datas de fechamento. Instruções anteriores sobre a primeira gravação de mercado estão superadas.

## Registro anterior de 14/12/2026, substituído pela retomada

- O escopo atual da biblioteca é Reforma Tributária do Consumo, legislação nacional fundamental seletiva e legislação mato-grossense. A primeira aba é Reforma Tributária, com inclusão por vínculo normativo e exclusão visual de atos alheios. Nacional inclui os documentos da reforma e os fundamentos nacionais. Mato-Grossense preserva as faixas e subfaixas estaduais. As alterações, referências e versões são preservadas no acervo restaurável. A coleta futura do INLabs aplica um recorte nacional mais estrito. Nenhuma repetição dos 120 dias foi iniciada.
- A Central de Cotações e a previsão integram o Radar Agro. A API pública do Notícias Agrícolas forneceu soja, milho, boi gordo e algodão do IMEA. O painel separa fechamento e data de coleta, permite comparação somente entre praças da mesma série e disponibiliza CSV. A previsão de Cuiabá respondeu com sete dias no Open-Meteo. O acesso ao endpoint de previsão do INMET falhou. O portal oficial de avisos continua acessível por link.
- A primeira gravação do histórico compartilhado de mercado foi bloqueada pela revisão automática e aguarda confirmação. A consulta direta e o histórico local do navegador foram verificados. A automação de histórico público fica desativada até aprovação.
- A engrenagem oferece relatos locais com edição, pesquisa, status e cópia. O Supabase tem configuração inicial, regras RLS, sincronização manual com revisão e formulários preparados. A administração depende de projeto Supabase, usuário proprietário e validação de isolamento com duas contas. Após configuração, os conectores de notícias aprovados recebem versões de fonte e as diretrizes explicitamente parametrizadas marcam prioridade editorial sem contornar o filtro. Cadastro e diagnóstico unificados das demais fontes ainda requerem ampliação.
- O Actions mantém 05h30, 12h15 e 18h00 em Cuiabá. A atualização manual oficial está preparada por módulo. Permanecem as lacunas históricas registradas, a implantação efetiva da conta, o histórico público de preços, a ampliação de fontes e a cobertura de testes de todos os comandos do Kanban e dos estados compartilhados dos radares.

## Ordem atual de desenvolvimento

### Pendências dos módulos mantidas durante o Kanban

- Radar Tributário e Radar Agro mantêm o tamanho e o layout híbrido dos cartões. Ficam pendentes o enquadramento visual, as imagens reais, a ampliação de fontes e do histórico de 60 dias, e a validação completa do estado compartilhado e dos conteúdos relacionados.
- A Central de Cotações e Clima deverá incluir histórico de preços, gráficos e comparações, configuração de produtos, fontes e praças, além de previsão por município. Os módulos compactos do Radar Agro ficam na lateral em desktop e acima das notícias, recolhíveis, no celular.
- Na Legislação Tributária, a futura navegação deve começar em Reforma Tributária, seguida de Nacional e Mato-Grossense. A visão inicial reunirá normas e documentação técnica da Reforma do Consumo por conteúdo e relações com a EC 132/2023, a LC 214/2025, a LC 227/2026 e outros atos pertinentes. Nacional abrange o acervo federal e Mato-Grossense o estadual. As alternativas de filtro são chips principais com Mais filtros ou seletor único.
- O levantamento de 120 dias terminou com 62 respostas HTML e dois arquivos inválidos na última execução. Permanecem a investigação dessas ocorrências e das falhas anteriores, as lacunas do INLabs, a correção de falsos positivos incluindo atos de pessoal, a ampliação do CONFAZ e da documentação técnica, o acesso ao Planalto e a validação das execuções agendadas e das demais fontes oficiais.
- Os blocos de login, sincronização, gerenciamento de fontes, diretrizes de busca, execução manual autenticada, acompanhamento de problemas e validação geral permanecem planejados.

1. Consolidação da Legislação Tributária.
2. Radar Tributário e Radar Agro, com coleta, componentes e estado de leitura compartilhados. A validação da revisão legislativa em produção libera este bloco enquanto os lotes históricos seguem de forma independente.
3. Kanban Inteligente, após validação do bloco dos radares pelo Junior.
4. Central de Cotações e Clima.
5. Infraestrutura integrada de login, sincronização, gerenciamento de fontes, diretrizes e registro de problemas.
6. Validação geral.

As especificações e os registros históricos abaixo permanecem como referência. Newsletter e YouTube ficam para uma fase futura. A área de prazos tributários e o arquivamento de tarefas ficam fora do escopo. O projeto mantém o nome Hub Tributário, a arquitetura gratuita e o verde predominante com detalhes amarelos.

### Entrega do Kanban Inteligente

O quadro mantém cinco colunas e permite edição rápida, etiquetas múltiplas, Foco de Hoje, prazos por Cuiabá, checklist, referências, histórico, operações coletivas e lixeira com desfazer. A colagem usa regras locais e exige prévia editável antes de salvar. Os radares e a biblioteca encaminham referências ao editor com aviso de provável duplicidade.

A migração usa o armazenamento do próprio navegador e mantém as chaves legadas e uma cópia local. A gravação é feita em um único documento e interrompida se outra guia tiver alterado essa versão. O teste em localhost migrou uma tarefa fictícia, preservou etiqueta e prazo após movimentação e salvou uma subtarefa. Em outro endereço local isolado, foram testados prévia, importação, persistência, seleção coletiva, exclusão recuperável, desfazer e tela cheia.

O GitHub Pages publicou o Kanban no commit `35ecb4b`. Os testes de coleta e do modelo do Kanban passaram no Actions. Os arquivos públicos conferiram com os locais, e o JSON de notícias e legislação foi idêntico ao anterior à publicação. No Edge, foram conferidos o Kanban público em janela privada, os temas claro e escuro, os filtros combinados com pesquisa por subtarefa, a largura de 400 px e a abertura do editor a partir do Radar Agro com o link original. A verificação individual de todos os comandos de edição coletiva, do arraste por mouse e da integração de cada origem continua pendente. [Implantação](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49207658793)

## Situação da implementação

### Etapa 1.3 — DOU via INLabs

- **Publicado e testado em produção** — Etapa autenticada com Secrets restritos, coleta móvel de sete dias nos três horários existentes, lotes manuais retroativos, processamento de XML/ZIP em memória e cache de impressões dos arquivos. Referências do DOU são agregadas à norma existente quando a identidade é verificável, inclusive em retificações e republicações. As demais fontes seguem disponíveis quando o INLabs falha.
- **Primeiro lote** — Entre 30/11 e 13/12/2026, a autenticação funcionou e 49 ZIPs das seções 1, 2 e 3 e respectivas extras foram processados. Dos 37.499 documentos lidos, 945 foram selecionados pelo filtro, gerando 885 registros, 7 atualizações e 60 ocorrências conciliadas sem duplicar registros. O site serviu 977 documentos e quatro projetos às 17h46 de 13/12/2026, no horário de Cuiabá. Os 16 testes passaram. [Execução no GitHub Actions](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49167537686)
- **Pendências de validação** — O filtro incluiu atos administrativos de pessoal em uma amostra da seção 2. Os 945 itens são candidatos classificados pelo coletor. Houve 36 respostas rejeitadas como ZIP/XML, sem confirmação de que correspondiam a edições indisponíveis. Nenhum suplemento foi identificado neste lote. Permanecem a revisão da pertinência temática, os lotes históricos adicionais e a observação das execuções agendadas com INLabs.

### Complemento da Etapa 1.2

- **Publicado** — Catálogo com 77 documentos e quatro proposições, preservando o acervo anterior. As faixas exibem dez Atos Conjuntos e quinze Atos Técnicos Conjuntos da consulta ao CGIBS. As relações documentais têm seções expansíveis para alterações e documentos relacionados. Foram vinculados os três decretos modificadores do Decreto nº 12.955/2026, as duas leis modificadoras da LC nº 214/2025 e as duas resoluções modificadoras da Resolução CGIBS nº 6/2026.
- **Validado** — Extração real das 25 entradas dos dois catálogos de atos, além de quatro entradas do catálogo de regulamentos do CGIBS, entre elas a Portaria Conjunta nº 7/2026. O acervo passou pelos testes de integridade. Oito testes Python passaram, e o JavaScript confirmou as contagens de relações das três normas-base.
- **Parcial** — Normas do Planalto e da Receita Federal, documentos selecionados do Portal da NF-e, SVRS e NFS-e, cartilha do CGIBS, manual do Split Payment e manual da Duimp. Os atos técnicos nº 13 e nº 14 já estão vinculados aos seus pacotes oficiais. O inventário de cada documento aprovado pelos 15 atos e de cada versão continua pendente. A consulta direta ao Planalto falhou no teste do coletor. O teste de páginas oficiais da Receita, Fazenda e CGIBS também não retornou novos textos normativos para importação.
- **Teste em produção** — A execução manual passou nos oito testes, reconheceu as 25 entradas dos catálogos de atos do CGIBS e duas notas da NFS-e, preservou o acervo e concluiu a implantação. O endereço público serviu os 81 registros legislativos e as 46 notícias com atualização de 13/12/2026 às 17h09 em Cuiabá. [Execução no GitHub Actions](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49163890975)
- **Pendente** — Percorrer integralmente as fontes técnicas e os históricos de notícias, validar a integração do Sistema Normas e do CONFAZ, ampliar a descoberta automática e a conferência retrospectiva. O DOU segue como fonte complementar. O INLabs fica como possibilidade futura.

- **Publicado e validado** — Sub-abas Nacional e Mato-Grossense, pesquisa por termos, filtros múltiplos por espécie, faixas, subfaixas temáticas abertas e histórico de versões para documentos selecionados. Workflow da branch `main` configurado para 05h30, 12h15 e 18h00 no horário de Cuiabá.
- **Parcial** — 53 registros legislativos, incluindo quatro projetos, com documentos de 1966 a 2026 e um recorte da Reforma Tributária de 2023 a 2026. Dois extratores novos validados com fontes reais: índice técnico da NFS-e e índice de decretos do IOMAT. O IOMAT forneceu um decreto de ICMS na amostra histórica de 2025. O acervo mantém links oficiais, e a confirmação de vigência e efeitos depende de cada documento.
- **Teste em produção** — Em 13/12/2026, os seis testes automatizados passaram. O disparo manual adicionou uma notícia e preservou 49 normas e quatro projetos. O site passou a servir o acervo atualizado às 16h31 em Cuiabá após reexecução da etapa de implantação. [Execução no GitHub Actions](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49159740192)
- **Pendente na etapa 1** — Ampliar o levantamento nacional e mato-grossense, completar a verificação de vigência, alterações e revogações, e validar a coleta regular e extra do DOU. O portal federal devolveu HTML sem os metadados esperados. A coleta automática dos demais portais técnicos e a primeira execução no novo horário das 18h00 ainda precisam de validação.
- **Demais etapas** — Aguardam a validação da Legislação Tributária.

# PARTE I — REGISTRAR O PLANEJAMENTO GERAL

Crie um arquivo denominado PLANEJAMENTO.md na raiz do projeto, registrando todas as funcionalidades abaixo. Ele deverá servir como referência permanente para as próximas etapas de desenvolvimento.

## 1. Premissas gerais

- Manter o nome Hub Tributário.
- Preservar os modos claro e escuro.
- Manter a paleta verde existente, acrescentando amarelo dourado (#E8B931), amarelo suave (#FFF3CD) e amarelo intenso (#D49A16).
- Priorizar interfaces compactas, intuitivas, responsivas e sem excesso de informações.
- Manter GitHub Pages e GitHub Actions.
- Priorizar soluções gratuitas, sem contratação de serviços ou APIs pagas sem autorização.
- Atualizações automáticas às 05h30, 12h15 e 18h00, horário de Cuiabá.
- Preservar os dados anteriores e o histórico das informações.

## 2. Legislação Tributária

- Sub-abas Nacional e Mato-Grossense.
- Filtros individuais por espécie documental, com seleção múltipla.
- Constituição Federal, CTN e Constituição Estadual.
- Biblioteca de legislação fundamental, independentemente do ano de publicação.
- Acervo da Reforma Tributária desde 2023.
- Legislação estadual tributária relevante, independentemente do ano.
- Separação visual por faixas horizontais, com subfaixas na legislação mato-grossense.
- Notas técnicas, informes técnicos, cartilhas, manuais e orientações oficiais.
- Histórico de versões, vigência e produção de efeitos.
- Projetos legislativos e respectivas movimentações.
- Pesquisa textual abrangente, sem filtros temáticos adicionais.
- Favoritos, compartilhamento, conteúdos relacionados e integração com Kanban.
- Consulta diária às fontes oficiais federais e estaduais.

## 3. Radar Tributário

- Robô parametrizado com critérios contextuais de relevância tributária e fiscal.
- Priorizar Reforma Tributária, agronegócio, cooperativas e Mato Grosso, sem incluir notícias gerais do agro desprovidas de interesse tributário ou fiscal.
- Layout híbrido único: uma notícia principal, duas menores ao lado e demais notícias em lista horizontal.
- Ordem cronológica decrescente, inclusive nos destaques.
- Separação mensal, mantendo a data individual de cada publicação.
- Imagens originais, título, breve descrição, fonte e data.
- Acesso ao portal original, sem reprodução integral das matérias.
- Busca textual e filtros compactos por assunto, período e fonte.
- Botões Todas, Não lidas, Ler depois e Favoritas, com contadores discretos e ícones.
- Marcação automática como lida ao abrir a notícia, permitindo desfazer manualmente.
- Retirada automática da lista Ler depois ao abrir a notícia, permitindo adicioná-la novamente.
- Marcação coletiva como lida.
- Favoritos permanentes até remoção manual.
- Compartilhamento e cópia do link.
- Envio ao Kanban com título, descrição e link.
- Conteúdos relacionados em seção expansível, somente quando houver relação fundamentada.
- Identificação de duplicidades e preservação de abordagens distintas.
- Carregamento progressivo das notícias.

## 4. Kanban Inteligente

Preservar as cinco colunas, suas cores personalizáveis e funcionalidades existentes.

Implementar:

- Etiquetas personalizáveis, com cores, criação, edição, exclusão e filtros múltiplos.
- Etiquetas iniciais: FAMATO, ADVOCACIA, REINO, VIDA, ESTUDOS e LEITURAS.
- Marcação individual de Foco, com ícone de alvo.
- Marcação de Urgente, com bandeira vermelha.
- Utilizar o termo Prazo em toda a interface.
- Ordenação automática: todas as tarefas com prazo em ordem cronológica; urgência como desempate para prazos iguais; depois urgentes sem prazo; por último, tarefas sem prazo e sem urgência.
- Destaque vermelho para atrasadas.
- Contadores e filtros clicáveis: Todas, Foco, Urgentes, Atrasadas, Prazo de hoje e Próximos 7 dias.
- Foco permanece até desmarcação, com opção de limpar todos os focos.
- Seleção múltipla de cartões.
- Exclusão coletiva com confirmação única.
- Edição coletiva de etiquetas, prazos, foco, urgência e coluna.
- Desfazer exclusão e lixeira recuperável por 30 dias.
- Histórico individual de criação, movimentação, conclusão, reabertura e alterações.
- Checklist interno.
- Links clicáveis.
- Pesquisa instantânea.
- Duplicação de cartões.
- Modo compacto, tela cheia e expansão/recolhimento de descrições.

Não criar arquivamento. Tarefas concluídas permanecem na coluna Concluído e podem ser reabertas.

Aprimorar a funcionalidade Colar em Lote Inteligente:

- Interpretar tarefas individuais ou organizadas por grupos.
- Reconhecer etiquetas, mesmo sem símbolos específicos.
- Reconhecer hashtags, barras, hífens, asteriscos, emojis e numeração.
- Identificar prazo, urgência e foco, independentemente da ordem.
- Interpretar datas completas, abreviadas e expressões naturais como hoje, amanhã, sexta-feira e daqui a 15 dias.
- Preservar descrições, observações, links e itens de checklist.
- Sugerir criação de etiquetas desconhecidas.
- Permitir escolher a coluna de destino.
- Apresentar prévia editável antes da criação dos cartões.
- Sinalizar interpretações ambíguas, sem inventar informações.

Utilizar inteligência baseada em regras locais, sem necessidade de API paga.

## 5. Radar Agro

Criar uma nova aba principal com as mesmas funcionalidades e identidade visual das notícias do Radar Tributário.

- Notícias nacionais do agronegócio, com prioridade para Mato Grosso.
- Fontes iniciais: IMEA, CEPEA, Globo Rural, Compre Rural, Canal Rural, Terra Viva, Agro Hoje, Notícias Agrícolas, CNA, FAMATO, CONAB, MAPA, EMBRAPA e outras pertinentes.
- Notícias sobre produção, mercado, política agrícola, economia, tecnologia e demais assuntos agropecuários.
- Um mesmo registro pode aparecer nos dois radares quando pertinente, compartilhando o estado de leitura, favoritos e Ler depois.
- Cotações e clima em área lateral compacta no computador.
- No celular, apresentar essas informações acima das notícias, de forma compacta e recolhível.
- Permitir configurar produtos, fontes, praças e municípios por meio de engrenagem discreta.
- Priorizar referências mato-grossenses, sem excluir informações nacionais.
- Previsão meteorológica, temperatura, probabilidade de chuva e alertas relevantes.
- Página interna para previsão detalhada.
- Não inserir mapa permanente na tela principal.

## 6. Central de Cotações

Criar página interna acessível pelo Radar Agro.

- Base histórica própria em arquivos JSON leves, armazenados no GitHub.
- Coleta automatizada de informações de terceiros, respeitando permissões de utilização.
- Importação de históricos disponibilizados pelas fontes, quando possível.
- Preservação diária das cotações coletadas.
- Fontes iniciais: IMEA, CEPEA, CONAB, Notícias Agrícolas, Banco Central e outras fontes confiáveis.
- Produto, preço, unidade, praça, fonte, data de referência e link original.
- Indicadores como soja, milho, algodão, boi gordo, bezerro, leite, dólar e outros disponíveis.
- Seleção dos principais produtos por botões com pequenos ícones.
- Filtros por produto, praça, fonte e período.
- Gráficos de evolução de preços.
- Comparação entre indicadores efetivamente comparáveis.
- Tabelas e exportação de dados.
- Sinalização de informações desatualizadas.
- Acesso à fonte original.
- Não gerar valores fictícios nem preencher lacunas com estimativas.
- Carregamento seletivo dos arquivos históricos, evitando lentidão.

## 7. Login, sincronização e segurança

- Manter os conteúdos públicos do Radar disponíveis.
- Criar acesso pessoal autenticado.
- Sincronizar Kanban, etiquetas, históricos, favoritos, leituras, preferências e relatos entre dispositivos.
- Avaliar solução gratuita, como Supabase, antes da implementação.
- Implementar regras efetivas de acesso aos dados privados.
- Preservar e migrar os dados existentes no localStorage mediante confirmação.
- Nunca armazenar tarefas, backups, credenciais ou informações privadas no repositório público.

## 8. Gerenciamento e automação

Criar uma engrenagem discreta para gerenciamento unificado das fontes.

- Adicionar, editar, testar, habilitar e desabilitar fontes.
- Classificar fontes por Radar Tributário, Radar Agro, Legislação e Documentação Técnica.
- Inicialmente apresentar todas as opções assinaladas ao cadastrar uma fonte, permitindo desmarcá-las.
- Identificar RSS, APIs e páginas públicas disponíveis.
- Registrar última consulta, resultados e falhas por fonte.
- Distinguir ausência de novidades de falha na coleta.
- Permitir atualização manual autenticada.
- Manter diretrizes parametrizadas e personalizáveis para cada radar.
- Preservar a publicação automática no GitHub Pages.
- Garantir validação, identificação de duplicidades e recuperação de falhas previstas.
- Não permitir alterações autônomas no código sem supervisão.

Criar um botão geral e discreto para Relatar problema ou sugerir melhoria.

- Registrar descrição, data, situação e informações técnicas pertinentes.
- Preservar os relatos de maneira privada.
- Permitir consulta, atualização da situação e exportação para análise no ChatGPT ou Codex.

## 9. Funcionalidades futuras

Registrar, mas não implementar nesta fase:

- Newsletter automatizada.
- Aba independente de vídeos do YouTube.

Não implementar área de prazos tributários nem arquivamento de tarefas.

# PARTE II — EXECUTAR SOMENTE A ETAPA 1: LEGISLAÇÃO TRIBUTÁRIA

Após registrar o planejamento completo, execute exclusivamente os aprimoramentos da Legislação Tributária.

## 1. Organização visual

Dentro da aba Legislação Tributária, crie duas sub-abas:

- Nacional;
- Mato-Grossense.

Ambas devem seguir o mesmo padrão visual.

Utilize filtros individuais em pílulas clicáveis, permitindo selecionar Todos ou múltiplas espécies documentais.

Na legislação nacional, contemple:

Constituição Federal, Código Tributário Nacional, Emenda Constitucional, Lei Complementar, Lei Ordinária, Decreto, Ato Conjunto, Ato Técnico Conjunto, Resolução, Portaria, Instrução Normativa, Convênio ICMS, Ajuste SINIEF, Protocolo ICMS, Ato COTEPE, Nota Técnica, Informe Técnico, Cartilhas e Manuais, Orientações Oficiais e Projetos de Lei.

Na legislação mato-grossense, utilize as espécies efetivamente pertinentes, incluindo Constituição Estadual e Regimento Interno.

Ao selecionar Todos, exiba os documentos separados por faixas horizontais identificando cada espécie documental.

Ao selecionar múltiplos filtros, mantenha as respectivas seções separadas.

Na legislação mato-grossense, acrescente subfaixas dentro das espécies, quando pertinentes, como ICMS, FETHAB, ITCD, IPVA, benefícios fiscais, CONDEPRODEMAT e regimes especiais.

Não transforme essas subfaixas em menus, páginas independentes ou grandes cartões com desenhos. Mantenha as seções abertas e os documentos visíveis.

Ordene os documentos do mais recente ao mais antigo dentro de cada seção.

Mantenha a pesquisa textual abrangente, sem acrescentar filtros temáticos.

## 2. Acervo nacional

Inclua a Constituição Federal, o Código Tributário Nacional, a Lei Kandir, a LC 123/2006 e demais normas tributárias fundamentais.

Realize levantamento histórico abrangente da Reforma Tributária desde 2023, incluindo legislação, projetos, regulamentações, notas técnicas, informes técnicos, cartilhas, manuais e orientações oficiais.

Dê especial atenção aos documentos sobre notas de débito e crédito, NF-e, NFC-e, CT-e, NFS-e e demais documentos fiscais eletrônicos, eventos fiscais, CNPJ alfanumérico, CST, cClassTrib, CFOP, créditos presumidos, split payment e apuração assistida.

Consulte os portais oficiais do Planalto, Receita Federal, CGIBS, Ministério da Fazenda, CONFAZ, Diário Oficial da União, Câmara, Senado, Portal Nacional da NF-e, SVRS e Portal Nacional da NFS-e.

Preserve versões anteriores dos documentos técnicos, destacando a versão atual.

## 3. Acervo mato-grossense

Inclua, após confirmação oficial:

- Constituição do Estado de Mato Grosso.
- Lei nº 7.098/1998 e Regulamento do ICMS, Decreto nº 2.212/2014, incluindo seus anexos.
- Lei nº 7.263/2000 e regulamentação do FETHAB.
- LC nº 631/2019 e legislação relacionada aos benefícios fiscais.
- Legislação, regimento interno e resoluções do CONDEPRODEMAT.
- Normas sobre PRODEIC, PRODER e outros programas pertinentes.
- Legislação e regulamentos do ITCD e IPVA.
- Legislação sobre taxas estaduais, incluindo TACIN.
- Processo administrativo tributário.
- Regimes especiais, exportação, diferimentos e obrigações acessórias.
- Outras normas tributárias estaduais relevantes.

Não limite esse acervo ao ano de 2023.

Consulte SEFAZ-MT, Normativa MT, SEDEC, Assembleia Legislativa e Diário Oficial de Mato Grosso.

Confirme numeração, ementa, vigência, alterações e endereço oficial de cada documento. Priorize textos consolidados.

## 4. Coleta, validação e publicação

Amplie os scripts existentes para consultar efetivamente as fontes legislativas e técnicas.

Inclua o Diário Oficial da União, edições extras e Diário Oficial de Mato Grosso.

Configure a terceira atualização diária às 18h00, mantendo as anteriores das 05h30 e 12h15, no horário de Cuiabá.

Diferencie normas vigentes, efeitos futuros, documentos revogados, projetos legislativos e publicações meramente orientativas.

Preserve o acervo anterior, elimine duplicidades e mantenha links oficiais.

Implemente o levantamento histórico em etapas, se necessário, respeitando os limites do GitHub Actions.

Não invente dados nem informe que uma fonte foi integrada sem testar efetivamente sua coleta.

Aplique pontualmente os novos tons amarelos, preservando o restante da identidade visual.

Teste a interface, pesquisa, filtros múltiplos, faixas, subfaixas, histórico de versões, links, scripts e compatibilidade com dispositivos móveis.

Respeite as confirmações previstas no AGENTS.md para publicação.

## 5. Relatório de conclusão

Ao terminar, informe objetivamente:

- Arquivos alterados;
- Funcionalidades implementadas;
- Quantidade de documentos por categoria;
- Cobertura histórica alcançada;
- Fontes efetivamente integradas;
- Fontes indisponíveis ou pendentes;
- Testes realizados;
- Situação da publicação e automação.

Atualize o PLANEJAMENTO.md identificando o que foi concluído, o que está parcial e o que permanece pendente.

Não avance automaticamente para as demais etapas. Aguarde a validação desta implementação.

# COMPLEMENTO À ETAPA 1.2 — METODOLOGIA DE RASTREAMENTO DA REFORMA TRIBUTÁRIA

Ajuste a estratégia de levantamento histórico da legislação e documentação da Reforma Tributária.

As instruções deste complemento prevalecem sobre eventuais disposições divergentes do comando anterior.

## 1. Delimitação do levantamento histórico

Quando solicitamos o levantamento histórico desde 2023, estamos nos referindo principalmente à Reforma Tributária do Consumo, abrangendo todos os setores econômicos.

Não é necessário recuperar indiscriminadamente toda a legislação tributária brasileira publicada desde 2023.

O objetivo é reconstruir o histórico normativo, regulamentar, técnico e orientativo da Reforma Tributária, desde a EC 132/2023 até a data atual.

Preserve a biblioteca tributária fundamental anterior a 2023, a legislação mato-grossense e o acompanhamento futuro das demais normas tributárias e fiscais relevantes.

## 2. Metodologia prioritária

Utilize três estratégias complementares:

### A. Rastreamento das normas fundamentais

Parta dos textos oficiais das principais normas da Reforma Tributária.

Analise seus textos originais, versões compiladas, referências legislativas, anotações de alterações, inclusões, revogações, promulgações de dispositivos anteriormente vetados e remissões regulamentares.

A partir dessas referências, localize e cadastre individualmente cada norma relacionada.

Utilize expressões presentes nos textos oficiais, como:

- Redação dada por;
- Incluído por;
- Revogado por;
- Regulamentado por;
- Vide;
- Produção de efeitos;
- Promulgação de partes vetadas.

Diferencie relações legislativas efetivas de simples referências a outras normas.

### B. Rastreamento dos catálogos oficiais

Percorra integralmente os catálogos especializados da Reforma Tributária existentes nos portais da Receita Federal, CGIBS, Ministério da Fazenda, CONFAZ e documentação fiscal eletrônica.

Recupere os documentos relacionados à Reforma Tributária, inclusive aqueles que não utilizam expressamente IBS, CBS ou Reforma Tributária em seus títulos.

### C. Rastreamento das notícias e comunicados oficiais

Consulte o histórico de notícias e comunicados oficiais publicados desde 2023 pela Receita Federal, Ministério da Fazenda, CGIBS, CONFAZ e demais órgãos responsáveis.

Utilize as notícias oficiais para identificar:

- Publicação de novas normas;
- Alterações legislativas;
- Novas notas e informes técnicos;
- Novas cartilhas e manuais;
- Atualizações de versões;
- Orientações operacionais;
- Cronogramas de implantação;
- Documentos e tabelas técnicas.

Siga os links e referências existentes nas notícias até localizar os documentos oficiais correspondentes.

As notícias serão instrumentos de descoberta e poderão aparecer como conteúdos relacionados, mas não deverão substituir a norma ou o documento técnico na biblioteca legislativa.

## 3. Base inicial de normas previamente identificadas

Utilize obrigatoriamente as seguintes referências como ponto de partida da pesquisa:

### Emenda Constitucional

EC 132/2023:
https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm

### Leis Complementares

LC 214/2025 — texto original com anotações:
https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm

LC 214/2025 — texto compilado:
https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm

LC 227/2026:
https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp227.htm

LC 235/2026:
https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp235.htm

A LC 235/2026, em seu art. 6º, promove alterações na LC 214/2025. Identifique todos os dispositivos afetados.

Identifique também eventuais outras leis que tenham alterado ou regulamentado a Reforma Tributária.

### Regulamento da CBS

Decreto 12.955/2026:
https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12955.htm

Decretos modificadores já identificados:

Decreto 13.075/2026:
https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13075.htm

Decreto 13.133/2026:
https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13133.htm

Decreto 13.194/2026:
https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13194.htm

Verifique outras alterações eventualmente existentes no texto oficial e nos índices de decretos do Planalto.

### Regulamento do IBS

- Resolução CGIBS nº 6/2026;
- Resolução CGIBS nº 13/2026;
- Resolução CGIBS nº 23/2026.

Fonte:
https://cgibs.gov.br/regulamentos

Identifique outras alterações, retificações ou regulamentações complementares.

### Portarias

- Portaria RFB nº 501/2024;
- Portaria RFB nº 549/2025;
- Portaria Conjunta MF/CGIBS nº 7/2026.

Fonte:
https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/legislacao/principais-marcos-regulatorios/

### Atos Conjuntos

O catálogo oficial consultado em 13/12/2026 apresenta atos numerados de 1 a 10, considerando os respectivos anos de publicação.

https://cgibs.gov.br/atos-conjuntos

Recupere todos os atos efetivamente publicados, com suas datas, ementas e links individuais.

### Atos Técnicos Conjuntos

O catálogo oficial consultado em 13/12/2026 apresenta atos numerados de 1 a 15 em 2026.

https://cgibs.gov.br/atos-tecnicos-conjuntos

Recupere todos os documentos e utilize os atos de aprovação como índices para localizar as notas técnicas, informes, versões, manuais e demais documentos por eles aprovados.

Não limite a coleta às numerações acima. Inclua novas publicações e quaisquer outros atos identificados nas fontes oficiais.

## 4. Fontes oficiais prioritárias

Integre e percorra sistematicamente:

Receita Federal — Reforma Tributária:
https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo

Receita Federal — Sistema Normas:
https://normas.receita.fazenda.gov.br/

CGIBS — Legislação:
https://cgibs.gov.br/legislacoes

CGIBS — Resoluções:
https://cgibs.gov.br/resolucoes

CGIBS — Regulamentos:
https://cgibs.gov.br/regulamentos

CGIBS — Atos Conjuntos:
https://cgibs.gov.br/atos-conjuntos

CGIBS — Atos Técnicos Conjuntos:
https://cgibs.gov.br/atos-tecnicos-conjuntos

CGIBS — Portarias Conjuntas:
https://cgibs.gov.br/portarias-conjuntas

CGIBS — Cartilhas:
https://cgibs.gov.br/cartilhas

CGIBS — Mapa do site:
https://www.cgibs.gov.br/mapa-do-site

Ministério da Fazenda — Reforma Tributária:
https://www.gov.br/fazenda/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria

Portal Nacional da NF-e:
https://www.nfe.fazenda.gov.br/

SVRS:
https://dfe-portal.svrs.rs.gov.br/

NFS-e — Documentação técnica RTC:
https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc

CONFAZ:
https://www.confaz.fazenda.gov.br/

Descubra, dentro desses portais, as páginas específicas de notícias, comunicados, cartilhas, manuais, guias, perguntas e respostas, orientações, tabelas e documentação técnica.

Preserve o acompanhamento dos projetos legislativos na Câmara e no Senado e das fontes estaduais já definidas.

## 5. Relacionamento entre normas

Amplie a estrutura de dados para registrar relações documentais verificadas, como:

- Altera;
- Alterada por;
- Regulamenta;
- Regulamentada por;
- Revoga;
- Retifica;
- Complementa;
- Aprova documentação técnica;
- Possui versão posterior;
- Notícia oficial relacionada.

Na interface, preserve as sub-abas e faixas existentes.

Acrescente discretamente, nos documentos pertinentes, uma seção expansível denominada Alterações legislativas, com quantidade de alterações, número da norma modificadora, data, descrição objetiva e link oficial.

Inclua também a possibilidade de consultar legislação e documentação relacionada.

Exemplo obrigatório:

Decreto 12.955/2026:
- Decreto 13.075/2026;
- Decreto 13.133/2026;
- Decreto 13.194/2026;
- Outras alterações efetivamente identificadas.

LC 214/2025:
- LC 227/2026;
- LC 235/2026;
- Outras alterações efetivamente identificadas.

Resolução CGIBS 6/2026:
- Resolução CGIBS 13/2026;
- Resolução CGIBS 23/2026;
- Outras alterações efetivamente identificadas.

Cada norma modificadora deverá permanecer cadastrada individualmente na sua respectiva faixa documental.

Não duplicar registros em razão das relações entre documentos.

## 6. DOU e INLabs como fontes complementares

Não condicione a conclusão do levantamento histórico à integração do INLabs.

Não é necessário solicitar cadastro, senha ou contratação de serviço neste momento.

Priorize as fontes especializadas, os textos compilados e os comunicados oficiais.

Mantenha o DOU como fonte complementar de confirmação e descoberta de novas publicações, utilizando os mecanismos gratuitos acessíveis.

Registre a integração do INLabs como uma possibilidade futura de reforço da cobertura, caso seja necessário.

Não declare que a cobertura do Diário Oficial é integral enquanto essa integração não estiver efetivamente validada.

## 7. Monitoramento permanente

Execute as consultas diariamente às 05h30, 12h15 e 18h00, horário de Cuiabá.

O robô deverá monitorar tanto as páginas de legislação quanto as páginas de notícias e comunicados oficiais.

Quando for publicado um documento novo, localizar seu texto oficial, classificá-lo e incorporá-lo automaticamente ao acervo.

Quando houver alteração de uma norma existente, cadastrar a norma modificadora, atualizar as relações legislativas e identificar a mudança no texto oficial compilado.

Quando houver nova versão de nota técnica, informe ou manual, atualizar o documento preservando as versões anteriores.

Realize conferências periódicas dos catálogos completos para recuperar eventuais publicações não identificadas nas consultas diárias.

## 8. Validação e relatório

Compare o resultado da coleta com os catálogos oficiais.

Confirme especialmente a presença de todos os Atos Conjuntos, Atos Técnicos Conjuntos, resoluções, principais leis, decretos modificadores, cartilhas, manuais e notas técnicas identificados.

Verifique se os registros estão efetivamente sendo exibidos nos filtros e nas faixas corretas, evitando que documentos existentes na base permaneçam invisíveis por erro de classificação.

Apresente relatório de cobertura por fonte, documentos incorporados, alterações legislativas identificadas, testes executados e lacunas remanescentes.

Atualize o PLANEJAMENTO.md com essa metodologia.

Mantenha as demais instruções da Etapa 1.2 que não conflitem com este complemento.

Preserve a gratuidade, a arquitetura existente e o funcionamento do Hub.

Não avance para a Etapa 2 sem validação.

## Etapa 1.4 — Revisão local em 13/12/2026

Foram classificados os 977 documentos do retrato público. A proposta local preservou 113, incluindo os 77 do acervo previamente verificado com os mesmos identificadores. O filtro identificou 851 irrelevantes e 13 duvidosos. Nenhuma relação existente ficou sem destino. As notícias do retrato público foram preservadas integralmente.

O acervo local ficou com 117 documentos e seis proposições após cadastrar quatro documentos da DeRE v1.4.0 e os PLPs 300/2026 e 342/2026. O Ato Técnico Conjunto nº 13 aponta para o manual, os leiautes, as tabelas e as regras de validação, com link ao catálogo dos XSD. O Ato Técnico Conjunto nº 15 aponta para a NT 008 da NFS-e já cadastrada. Os Atos Técnicos Conjuntos nº 13 a 15 constam da biblioteca. Ainda é necessário completar o vínculo do nº 14 com as versões e documentos individuais dos portais técnicos.

| Espécie | Quantidade local |
| --- | ---: |
| Ato Técnico Conjunto | 15 |
| Ato Declaratório Executivo | 14 |
| Portaria | 13 |
| Decreto | 10 |
| Ato Conjunto | 10 |
| Resolução | 8 |
| Lei Ordinária | 8 |
| Lei Complementar | 7 |
| Nota Técnica | 5 |
| Cartilhas e Manuais | 5 |
| Ato COTEPE | 4 |
| Documentação Técnica | 3 |
| Orientações Oficiais | 3 |
| Instrução Normativa | 3 |
| Retificação | 2 |
| Medida Provisória | 2 |
| Emenda Constitucional, Regimento Interno, Constituição Estadual, Constituição Federal e Código Tributário Nacional | 1 de cada |

A trilha de reclassificação está em `revisao-local/auditoria.json`, junto ao retrato original, em pasta ignorada pelo Git. Foram mantidas, por exemplo, a IN RFB nº 2.352/2026, a Portaria Interministerial MF/MS nº 83/2026 e a retificação do Convênio ICMS nº 129/2026. Ficaram fora da proposta as designações da Receita na Seção 2 e a Portaria MF nº 314/2026, que designa representante em reunião do CONFAZ.

O primeiro lote público contém registros do INLabs de 30/11 a 11/12/2026. A cobertura integral desse intervalo permanece por confirmar. A janela inicial de 120 dias, de 16/08 a 13/12/2026, inclusive, aguarda execução autenticada com as novas regras. Reprocessar primeiro o lote anterior e voltar às 36 respostas rejeitadas, registrando separadamente falhas de conexão, autenticação, HTML inesperado, HTTP 404, ZIP inválido e XML inválido. Confirmar edição inexistente ou ainda indisponível somente com evidência do portal. Manter a agenda de Cuiabá às 05h30, 12h15 e 18h00 e a janela ordinária de sete dias.

CGIBS, Portal da NFS-e, Câmara e Senado sustentaram a conferência documental desta revisão. A integração já existente com Planalto, Receita, Fazenda, CONFAZ e fontes estaduais permanece configurada. Os índices de Ajustes SINIEF, Protocolos ICMS e Atos COTEPE do CONFAZ não puderam ser lidos nesta sessão. Permanecem pendentes a ampliação desses catálogos, a cobertura integral das versões de todos os DF-e e a auditoria dos catálogos históricos da Reforma desde 2023.

O teste local do acervo verifica identificadores, relações, versões e igualdade entre JSON e JavaScript. A validação do novo workflow, os lotes autenticados e o teste do GitHub Pages em desktop e celular aguardam autorização de publicação. A Etapa 2 aguarda validação do Junior.

### Conferência para a publicação

A publicação e os lotes históricos foram autorizados no comando de aceleração. Na conferência dos 13 casos duvidosos, o Ato Declaratório nº 31/2026 voltou à biblioteca por ratificar convênios ICMS. Os outros 12 ficaram fora da proposta. Uma amostra reproduzível de 27 exclusões, distribuída pelos motivos do filtro, manteve as decisões verificadas. A versão proposta para publicação contém 118 documentos e seis projetos.

A implantação do commit `c0cd41e` foi concluída. O JSON do GitHub Pages tem a mesma impressão SHA-256 do arquivo local. No Edge, a biblioteca exibiu 110 registros nacionais e 14 estaduais, incluindo os dois PLPs, o Ato Declaratório nº 31 e o manual da DeRE. A navegação estadual e a disposição dos controles foram conferidas também em emulação com 400 px de largura. Os 21 testes locais passaram. [Execução de implantação](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49171686077)

Na tentativa de disparo manual do lote autenticado, a revisão automática reconheceu apenas a autorização local anterior. O reprocessamento ficou pendente de confirmação explícita no chat. A validação do novo filtro com arquivos do INLabs em produção continua sendo a condição para iniciar o desenvolvimento dos dois radares.

Na sondagem preparatória do Radar Agro, foram lidas páginas públicas da Conab, do MAPA e da CNA. O extrator reconheceu título, descrição, data e imagem nas amostras da Conab e do MAPA. A amostra da CNA exigirá extração específica da data. Ainda será preciso validar os respectivos índices e o histórico antes de integrar essas fontes.

Com a confirmação explícita no chat, o reprocessamento autenticado foi disparado na branch `main`, com janela de 14 dias e offset zero. A revisão automática impediu uma segunda submissão enquanto a primeira ainda estava sendo confirmada. O GitHub registrou uma única execução. [Execução de reprocessamento](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49172759186)

Os índices públicos da Conab e do MAPA exibiram links de artigos e paginação. Os índices da CNA e da Embrapa exibiram links de artigos. A tentativa de acesso ao índice do CEPEA retornou HTTP 403. Essas sondagens antecedem a integração dos coletores.

### Reprocessamento validado em produção

O lote de 30/11 a 13/12 autenticou, leu 49 ZIPs com 37.499 publicações e forneceu 66 registros ao integrador. O integrador acrescentou 21 e conciliou 45 duplicidades. Outros coletores acrescentaram ou atualizaram 14 normas. O site passou a servir 153 documentos e seis projetos, com os 118 identificadores do acervo revisado preservados. O coletor distinguiu 35 respostas HTML de um arquivo inválido. A causa das respostas HTML continua pendente de confirmação pela Imprensa Nacional. [Execução inicial](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49172759186)

O lote histórico de 16/11 a 29/11 leu 17 ZIPs com 4.260 publicações, registrou 11 respostas HTML, acrescentou 48 registros, atualizou quatro e conciliou seis duplicidades. [Execução histórica](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49201109709)

O próximo recorte histórico vai de 16/08 a 15/11/2026. A execução manual aceita lotes consecutivos e uma data-base fixa para preservar o recorte após a virada do dia.

### Entrega inicial dos radares

O Radar Tributário e o Radar Agro usam o mesmo índice, layout e armazenamento de leitura e favoritos. O acervo inicial foi reclassificado e recebeu 16 notícias das páginas públicas da Conab e do MAPA, oito de cada fonte. Foram encontrados 32 registros tributários e 18 agropecuários na amostra local. A cobertura de 60 dias está pendente de execução histórica e conferência. CNA, Embrapa e CEPEA permanecem candidatos.

O teste local verificou a aba Radar Agro, as notícias em layout híbrido, a marcação e remoção de favorito e o preenchimento do editor do Kanban com título, descrição e URL. Foram executados 23 testes automatizados. A validação completa do compartilhamento, do salvamento no Kanban, dos filtros, do tema escuro e da visualização móvel dos radares permanece pendente.

O envio do acervo dos radares foi bloqueado pela revisão automática de exposição pública, mesmo após a comparação comprovar que normas, proposições e textos anteriores coincidiam com a `main` e as 16 novas notícias provinham de páginas oficiais. A entrega dos radares permanece local. Foram alterados `index.html`, `hub.css`, `hub.js`, `scripts/atualizar_radar.py`, `scripts/classificar_noticias.py`, `scripts/test_radar.py`, o JSON e sua cópia JavaScript, além da documentação e da configuração de coleta.

A versão do workflow dedicada à recuperação legislativa foi publicada no commit `32be4e6`. A revisão automática bloqueou o acionamento dos seis lotes consecutivos. Parâmetros conferidos para retomar o recorte de 16/08 a 15/11/2026: 16 dias por lote, offset 28, modo histórico marcado, seis lotes e data-base `2026-12-13`. O último lote é limitado ao final da janela de 120 dias. Os lotes já concluídos preservam seu valor de referência mesmo com a virada do dia.

Após a autorização explícita, os dois radares foram publicados no commit `0347890`. O GitHub Pages exibiu 32 notícias no Radar Tributário e 18 no Radar Agro. As duas abas foram verificadas em desktop e em emulação de largura de 400 px no Edge. Os seis lotes restantes foram solicitados uma única vez e aguardam o relatório de execução. [Implantação dos radares](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49202866369) · [Recuperação histórica](https://github.com/josecristovaojr-collab/hub-tributario/actions/runs/49202890395)

O teste local da paginação recuperou 41 notícias pertinentes da Conab e 20 do MAPA. A janela iniciada em 15/10/2026 contém 20 de cada fonte. Na amostra do MAPA, a mais antiga é de 05/11/2026. Os resultados da paginação ficaram no relatório local de teste. A ampliação em produção e a cobertura completa dos 60 dias continuam pendentes.
