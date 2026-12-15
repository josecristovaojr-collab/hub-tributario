# Ativação da conta e da administração

1. No Supabase, crie um projeto gratuito do Hub. Em **SQL Editor → New query**, execute `supabase.sql` uma vez.
2. Em **Authentication → URL Configuration**, defina o endereço do Hub como **Site URL** e inclua o mesmo endereço nos redirecionamentos permitidos. Crie o usuário proprietário em **Authentication → Users** e confirme seu e-mail.
3. Copie o UUID do proprietário em **Users**. No SQL Editor, registre esse UUID em `public.hub_administradores (usuario)`. Usuários autenticados sem essa inscrição têm acesso aos próprios dados, seguindo as políticas RLS.
4. Em **Project Settings → API Keys**, copie a chave **Publishable** (`sb_publishable_…`) e o endereço do projeto. Preencha esses dois valores em `hub-config.js`. Em **Settings → Secrets and variables → Actions → Variables** do repositório, cadastre os mesmos valores em `HUB_SUPABASE_URL` e `HUB_SUPABASE_PUBLISHABLE_KEY` para que o coletor possa ler as configurações publicadas. Use exclusivamente a chave publicável.
5. Antes de conectar dados reais, use dois usuários de validação para testar leitura e gravação isoladas. Confirme que visitantes e usuários comuns recebem recusa ao gravar fontes e diretrizes. Teste recuperação de senha e redirecionamento, depois valide envio, importação e conflito de revisões com dados fictícios. Teste o ambiente pelo mesmo endereço do GitHub Pages cadastrado no Supabase.

O Hub mantém tarefas, relatos e preferências no navegador até a primeira ação explícita de envio. A sincronização é manual e usa uma revisão por conta. A importação exige confirmação e conserva uma cópia local recuperável. A lista de chaves sincronizadas é definida em `configuracoes-hub.js`.

## Administração e atualização manual

O formulário de fontes opera sobre conectores de notícias previamente verificados. A configuração ativa mais recente para uma URL tem precedência. Para mudar um conector, edite e salve uma nova versão. Em diretrizes, registre o objetivo em linguagem natural e confirme as expressões literais em campo separado antes de ativar. As expressões marcam prioridade editorial entre notícias já elegíveis. O histórico de versões permanece visível na engrenagem. Os diagnósticos de coleta estão nos logs do Actions.

No GitHub, abra **Actions → Radar Tributário diário → Run workflow**, selecione `main` e o módulo desejado. Acompanhe a fila, a execução, a etapa de publicação e os resultados por fonte. O funcionamento dos coletores independe da ativação do Supabase.

## Cotações e clima

A Central consulta o JSON público de cotações do IMEA via Notícias Agrícolas e guarda o histórico disponível no navegador. Previsão e estimativas vêm do Open-Meteo, sob sua modalidade gratuita para uso não comercial. Avisos oficiais têm link para o INMET.

O coletor scripts/atualizar_mercado.py mantém data/mercado.json e data/mercado-local.js. A coleta compartilhada roda por padrão. Para pausar, defina HUB_ATIVAR_MERCADO=false no repositório.

No Actions, selecione diagnostico para consultar os conectores de notícias sem alterar os dados nem publicar. As categorias de legislação e documentação são reservas para uso futuro. Os conectores atuais atuam nos radares. A ação de exclusão remove apenas a categoria indicada de novas candidatas. A prioridade destaca notícias elegíveis. Nenhuma das ações exclui o histórico.
