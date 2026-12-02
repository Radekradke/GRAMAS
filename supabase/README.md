# Conta e sincronização com Supabase

O GRAMA funciona sem conta e guarda tudo no aparelho. Quando a pessoa entra na conta, cada dia do diário e cada configuração compartilhada viram uma linha na tabela `records` do Supabase, e os aparelhos da mesma conta se mantêm iguais. Tudo aqui cabe no plano gratuito.

Sem as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` na build, a opção **Conta e sincronização** não aparece e a biblioteca do Supabase nem é baixada.

## 1. Criar o projeto

1. Crie uma conta em [supabase.com](https://supabase.com) e um projeto novo no plano **Free**.
2. Em **Region**, escolha **South America (São Paulo)**: os dados ficam no Brasil e a sincronização fica mais rápida.
3. Guarde a senha do banco num gerenciador de senhas. O app não precisa dela.

## 2. Criar a tabela

1. No painel do projeto, abra **SQL Editor → New query**.
2. Cole o conteúdo de [`schema.sql`](schema.sql) e clique em **Run**.

O script cria a tabela `records` com Row Level Security, de modo que cada pessoa só lê e grava as próprias linhas. Também cria a função `push_records`, que só substitui uma linha por uma alteração mais nova, e a função `delete_account`, que apaga a conta e todos os registros dela. Pode ser executado de novo sem perder dados.

## 3. Configurar a autenticação

Em **Authentication**:

- **URL Configuration**
  - **Site URL**: o endereço publicado, por exemplo `https://grama.pages.dev`.
  - **Redirect URLs**: adicione o mesmo endereço e `http://localhost:5173` para desenvolvimento.
- **Providers → Email**: deixe **Confirm email** ligado.
- **Sign In / Providers → Password**: defina o tamanho mínimo de **8** e exija letras e números.
- **Email Templates**: no iPhone, o link do e-mail abre no Safari, que não compartilha dados com o app instalado. Por isso o app pede o **código** do e-mail. Edite dois modelos para incluir o código:
  - **Confirm signup**: acrescente `<p>Seu código: <strong>{{ .Token }}</strong></p>`.
  - **Reset password**: acrescente `<p>Código para criar a nova senha: <strong>{{ .Token }}</strong></p>`.

### Envio de e-mails

O servidor de e-mail embutido no Supabase serve só para testes: envia poucos e-mails por hora e apenas para membros da equipe do projeto. Para abrir o cadastro por e-mail ao público, configure um SMTP gratuito em **Project Settings → Authentication → SMTP Settings**. O [Resend](https://resend.com) oferece 3.000 e-mails por mês e o [Brevo](https://brevo.com) 300 por dia, ambos de graça. Os dois pedem um domínio próprio verificado.

O login com Google não depende de e-mail e funciona sem SMTP.

## 4. Entrar com Google

1. No [Google Cloud Console](https://console.cloud.google.com), crie um projeto.
2. Em **APIs e serviços → Tela de consentimento OAuth**, escolha **Externo**. Preencha o nome **GRAMA**, o e-mail de suporte, o link da política (`https://SEU-DOMINIO/privacidade.html`) e publique o app. Os escopos `openid`, `email` e `profile` não exigem verificação do Google.
3. Em **Credenciais → Criar credenciais → ID do cliente OAuth**, escolha **Aplicativo da Web** e preencha:
   - **Origens JavaScript autorizadas**: o endereço publicado.
   - **URIs de redirecionamento autorizados**: `https://SEU-PROJETO.supabase.co/auth/v1/callback`. O valor exato aparece no Supabase em **Authentication → Providers → Google**.
4. Copie o **Client ID** e o **Client secret** para **Authentication → Providers → Google** no Supabase e ative o provedor.

## 5. Ligar o app ao projeto

Em **Project Settings → API**, copie a **Project URL** e a chave **anon** (ou **publishable**).

- **Cloudflare Pages**: em **Settings → Environment variables**, crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` para **Production** e **Preview** e faça um novo deploy.
- **Local**: copie `.env.example` para `.env.local` e preencha.

A chave anon é pública por natureza: a segurança vem das regras de RLS do passo 2. **Nunca** coloque a chave `service_role`/`secret` no app, no repositório ou nas variáveis do Pages.

## 6. Política de privacidade

Em [`public/privacidade.html`](../public/privacidade.html), troque `[NOME DO RESPONSÁVEL OU EMPRESA]`, `[CPF OU CNPJ]` e `[EMAIL DE CONTATO]` pelos dados reais antes de abrir o app ao público. Dados de alimentação e peso são dados de saúde, sensíveis pela LGPD. O app pede consentimento específico antes de criar a conta e o registra na conta (`health_consent` e `consent_version` nos metadados do usuário).

## Como a sincronização funciona

- Cada dia do diário (`day:2026-12-02`) e as configurações compartilhadas (`meta:goal`, `meta:profile`, `meta:recipes`, `meta:activitySettings`) são registros separados. Lembretes, tema e o arquivo da dieta ficam só no aparelho.
- Em caso de conflito, vale a alteração mais recente de cada registro.
- Na primeira vez que um aparelho entra na conta, os dias que existem nos dois lados são **unidos**: alimentos de ambos, a maior quantidade de água e os treinos de ambos. As receitas também são somadas. Nas metas e no perfil, vale o que já estava na conta.
- Sem internet, as alterações ficam numa fila e sobem quando a conexão volta. O app sincroniza ao entrar, ao voltar para o primeiro plano, ao reconectar, a cada 5 minutos e logo depois de cada alteração.
- Ao sair da conta, o diário continua no aparelho. Excluir a conta apaga a conta e a cópia na nuvem; os dados do aparelho continuam.

## Limites do plano gratuito

Banco de 500 MB (um ano de diário ocupa poucas centenas de KB por pessoa) e 50.000 usuários ativos por mês. Um projeto gratuito **é pausado depois de 7 dias sem nenhum acesso**. Com pessoas usando o app isso não acontece. Se acontecer, reative o projeto no painel; o app continua funcionando offline enquanto isso e sincroniza quando o projeto volta.
