# GRAMA · Servidor de lembretes

Worker do Cloudflare que guarda as inscrições de notificação e envia os lembretes de refeição e água. Roda no plano gratuito do Cloudflare Workers com o banco D1 e não tem dependências.

O app funciona sem este servidor. Enquanto `VITE_PUSH_URL` e `VITE_VAPID_PUBLIC_KEY` não estiverem configurados na build, a seção **Lembretes** não aparece nas Configurações.

## Publicar

Os comandos usam o Wrangler, a ferramenta oficial do Cloudflare. Rode-os dentro da pasta `push/`.

1. Entre na sua conta do Cloudflare:

   ```bash
   npx wrangler login
   ```

2. Gere o par de chaves VAPID e guarde as duas:

   ```bash
   node generate-vapid.mjs
   ```

3. Crie o banco e copie o `database_id` exibido para o `wrangler.toml`:

   ```bash
   npx wrangler d1 create grama-lembretes
   ```

4. Crie a tabela:

   ```bash
   npx wrangler d1 execute grama-lembretes --remote --file=schema.sql
   ```

5. No `wrangler.toml`, preencha `ALLOWED_ORIGIN` com o endereço do app (por exemplo `https://gramas.pages.dev`), `VAPID_SUBJECT` com um `mailto:` seu e `VAPID_PUBLIC_KEY` com a chave pública.

6. Guarde a chave privada como segredo. Ela nunca vai para o repositório:

   ```bash
   npx wrangler secret put VAPID_PRIVATE_KEY
   ```

7. Publique e anote o endereço `https://grama-lembretes.<sua-conta>.workers.dev`:

   ```bash
   npx wrangler deploy
   ```

8. No projeto do Cloudflare Pages, em **Settings → Variables**, crie `VITE_PUSH_URL` com o endereço do Worker e `VITE_VAPID_PUBLIC_KEY` com a chave pública. Faça um novo deploy do app.

## Como funciona

- O app envia a inscrição do navegador, o fuso horário e os horários escolhidos (`PUT /subscription`). Desativar remove a inscrição (`DELETE /subscription`).
- A cada 15 minutos o Worker confere o horário local de cada inscrição e envia os lembretes daquele intervalo. Por isso os horários usam múltiplos de 15 minutos.
- As mensagens são cifradas de ponta a ponta (RFC 8291) e assinadas com VAPID (RFC 8292). Só os serviços de push dos navegadores (Apple, Google, Mozilla e Microsoft) são aceitos como destino, e só a origem do app pode cadastrar inscrições.
- Inscrições expiradas (resposta 404 ou 410 do serviço de push) são apagadas automaticamente.
- O servidor não recebe nenhum dado do diário: só o endereço de entrega, o fuso e os horários.

## Limites do plano gratuito

O plano gratuito permite 50 requisições de saída por execução, então o Worker envia até 45 lembretes a cada 15 minutos. Isso atende algumas dezenas de pessoas com horários coincidentes. Para mais usuários, o plano pago do Workers (US$ 5/mês) eleva esse limite.

No iPhone, os lembretes exigem iOS 16.4 ou posterior e o GRAMA instalado na Tela de Início.
