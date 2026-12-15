# Ativação da conta e da administração

1. No Supabase, crie um projeto gratuito do Hub. Em **SQL Editor → New query**, execute `supabase.sql` uma vez.
2. Em **Authentication → URL Configuration**, defina o endereço do Hub como **Site URL** e inclua o mesmo endereço nos redirecionamentos permitidos. Crie o usuário proprietário em **Authentication → Users** e confirme seu e-mail.
3. Copie o UUID do proprietário em **Users**. No SQL Editor, registre esse UUID em `public.hub_administradores (usuario)`. Usuários autenticados sem essa inscrição têm acesso aos próprios dados, seguindo as políticas RLS.
4. Em **Project Settings → API Keys**, copie a chave **Publishable** (`sb_publishable_…`) e o endereço do projeto. Preencha esses dois valores em `hub-config.js`. Em **Settings → Secrets and variables → Actions → Variables** do repositório, opcionalmente substitua os valores públicos padrão do workflow em `HUB_SUPABASE_URL` e `HUB_SUPABASE_PUBLISHABLE_KEY` para que o coletor possa ler as configurações publicadas. Use exclusivamente a chave publicável.
5. Antes de conectar dados reais, use dois usuários de validação para testar leitura e gravação isoladas. Confirme que visitantes e usuários comuns recebem recusa ao gravar fontes e diretrizes. Teste recuperação de senha e redirecionamento, depois valide envio, importação e conflito de revisões com dados fictícios. Teste o ambiente pelo mesmo endereço do GitHub Pages cadastrado no Supabase.

O Hub mantém tarefas, relatos e preferências no navegador até a primeira ação explícita de envio. A sincronização é manual e usa uma revisão por conta. A importação exige confirmação e conserva uma cópia local recuperável. A lista de chaves sincronizadas é definida em `configuracoes-hub.js`.

## Uso seguro da conta

Abra a engrenagem e escolha Conta e sincronização. A sessão fica na aba e o servidor confirma a identidade antes de carregar o espaço privado. Ao trocar de conta o Hub recarrega a tela. Use Sair antes de deixar o computador. As chaves locais são separadas por identificador de usuário, sem criptografia em repouso. Em computadores compartilhados use perfis distintos do navegador. O espaço sem conta continua acessível a quem usa o perfil.

Somente o administrador pode copiar explicitamente o espaço local antigo para a sua conta neste dispositivo. Essa ação mantém o original no espaço sem conta. Para enviar, confirme separadamente Enviar dados locais. No outro dispositivo entre com a mesma conta e escolha Importar dados da conta. A importação substitui o espaço desta conta, inclusive removendo campos ausentes da cópia recebida. Restaurar cópia recupera o estado anterior à última substituição. Se houver conflito, exporte antes as tarefas e preserve alterações locais antes de escolher qual versão manter.

## Validação real com contas descartáveis

Use dois usuários de teste com caixas de e-mail sob seu controle e perfis de navegador separados. Não forneça senhas ao suporte. Com A, crie uma tarefa fictícia e envie. Com B, confirme que a tarefa de A não aparece e que importar não traz dados de A. Repita em ordem inversa, inclusive após sair e entrar no mesmo navegador. Com A em outro dispositivo, importe e envie uma atualização. Confirme que o envio da versão antiga é bloqueado no primeiro dispositivo. Teste a recuperação pelo e-mail de teste e confirme que o link abre o formulário de nova senha. Confira no painel do Supabase as políticas por usuário e as permissões de escrita administrativa antes de usar dados reais.

O teste scripts/test_conta.cjs usa Playwright e Edge com rede simulada, sem credenciais reais. Ele não substitui a verificação das políticas no servidor.

## Administração e atualização manual

O formulário de fontes opera sobre conectores de notícias previamente verificados. A configuração ativa mais recente para uma URL tem precedência. Para mudar um conector, edite e salve uma nova versão. Em diretrizes, registre o objetivo em linguagem natural e confirme as expressões literais em campo separado antes de ativar. As expressões marcam prioridade editorial entre notícias já elegíveis. O histórico de versões permanece visível na engrenagem. Os diagnósticos de coleta estão nos logs do Actions.

No GitHub, abra **Actions → Radar Tributário diário → Run workflow**, selecione `main` e o módulo desejado. Acompanhe a fila, a execução, a etapa de publicação e os resultados por fonte. O funcionamento dos coletores independe da ativação do Supabase.

## Cotações e clima

A Central consulta o JSON público de cotações do IMEA via Notícias Agrícolas e guarda o histórico disponível no navegador. Previsão e estimativas vêm do Open-Meteo, sob sua modalidade gratuita para uso não comercial. Avisos oficiais têm link para o INMET.

O coletor scripts/atualizar_mercado.py mantém data/mercado.json e data/mercado-local.js. A coleta compartilhada roda por padrão. Para pausar, defina HUB_ATIVAR_MERCADO=false no repositório.

No Actions, selecione diagnostico para consultar os conectores de notícias sem alterar os dados nem publicar. As categorias de legislação e documentação são reservas para uso futuro. Os conectores atuais atuam nos radares. A ação de exclusão remove apenas a categoria indicada de novas candidatas. A prioridade destaca notícias elegíveis. Nenhuma das ações exclui o histórico.
