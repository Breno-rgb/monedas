# Monedas 2.0: como ligar tudo

Sem configurar nada, o app já roda em **modo demonstração**: a conta e os gastos ficam só no navegador, e não tem e-mail nem carteira a dois. Os passos abaixo ligam a versão de verdade.

## 1. Atualizar o projeto

1. Apague a pasta `src` antiga e copie tudo deste zip por cima da pasta `monedas`.
2. No terminal, dentro da pasta: `npm install`
3. Rode `npm run dev` e abra o endereço que aparecer. Vai estar em modo demonstração.

## 2. Criar o banco no Supabase

1. Entre em **supabase.com** (digite o endereço, não clique em link de e-mail) e clique em **New project**.
   - Nome: `monedas`, região: **South America (São Paulo)**.
   - Guarde a senha do banco num lugar seu.
2. Menu da esquerda: **SQL Editor** → **New query**. Cole o arquivo `supabase/schema.sql` inteiro e clique em **Run**. Tem que aparecer "Success".
   Depois, numa query nova de cada vez e nessa ordem, faça o mesmo com `supabase/2-entradas-e-fechamento.sql`, `supabase/3-gastos-fixos.sql`, `supabase/4-contas-e-mover.sql`, `supabase/5-vencimento-por-categoria.sql` e `supabase/6-role.sql`.
3. **Project Settings → API Keys**. Copie:
   - a **Project URL** (`https://xxxx.supabase.co`);
   - a **Publishable key** (`sb_publishable_...`).
   - ⚠️ A chave **secret** nunca vai no app, nem no GitHub.
4. Na pasta do projeto, copie `.env.example` com o nome `.env.local` e cole os dois valores. Esse arquivo não vai pro GitHub, porque o `.gitignore` bloqueia.
5. Pare o `npm run dev` (Ctrl+C) e rode de novo. O aviso de "modo demonstração" some.

## 3. Endereços do site

Em **Authentication → URL Configuration**:

- **Site URL**: o endereço do app na Vercel (ex: `https://monedas.vercel.app`).
- **Redirect URLs**: adicione `http://localhost:5173/**` e o endereço da Vercel com `/**` no fim (ex: `https://monedas.vercel.app/**`).

Isso faz o link do e-mail (confirmar conta e recuperar senha) voltar pro app certo.

## 4. E-mail de verdade (Resend)

O e-mail que vem com o Supabase só manda mensagem pra quem é do seu time. Pra mandar pra qualquer pessoa:

1. Crie uma conta grátis em **resend.com**.
2. **Domains → Add domain** e coloque um domínio seu. Ele mostra uns registros DNS: cole cada um no Cloudflare (ou onde o domínio está) e espere ficar **Verified**.
   - Sem domínio, o Resend só manda pro seu próprio e-mail. Serve pra testar.
3. **API Keys → Create API key**. Ela é um segredo: não salve no projeto.
4. No Supabase, em **Authentication → Emails → SMTP Settings**, ligue **Enable Custom SMTP** e preencha:

| Campo | Valor |
|---|---|
| Sender email | `nao-responda@seudominio.com.br` |
| Sender name | `Monedas` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | a API key do Resend |

5. *(Opcional)* Em **Authentication → Emails → Templates**, traduza os e-mails:
   - **Reset Password**
     - Assunto: `Crie uma senha nova no Monedas`
     - Corpo: `<p>Clique pra criar uma senha nova:</p><p><a href="{{ .ConfirmationURL }}">Criar senha nova</a></p>`
   - **Confirm signup**
     - Assunto: `Confirme sua conta no Monedas`
     - Corpo: `<p>Falta só confirmar:</p><p><a href="{{ .ConfirmationURL }}">Confirmar minha conta</a></p>`

## 5. Publicar na Vercel

1. Suba pro GitHub (`git add .`, `git commit -m "monedas 2.0"`, `git push`). Antes, confira que o `.env.local` **não** aparece no `git status`.
2. Na Vercel: **Settings → Environment Variables**. Adicione as duas com o tipo **Config** (não Secret: elas são públicas):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

   Essas duas podem ter `VITE_`, porque são públicas. Só segredo, tipo chave do Gemini, é que não pode.
3. **Deployments → Redeploy**.

## 6. Testar o casal

1. No celular, entre na sua conta: **Conta → Convidar → Mandar no WhatsApp**.
2. A outra pessoa abre o link, cria a conta e toca em **Entrar na carteira**.
3. Um anota um gasto e ele aparece na hora no celular do outro, com um somzinho.

## Lembretes

- O plano grátis do Supabase **pausa o projeto depois de 7 dias sem uso**. Se pausar, é só entrar no site do Supabase e clicar em **Restore**.
- Os gastos que estavam no celular (versão antiga) vão sozinhos pra conta no primeiro login.

## 7. Entrar com Face ID / digital (passkey, beta do Supabase)

1. No Supabase: **Authentication → Passkeys** → ligue **Enable Passkey authentication**:
   - Relying Party Display Name: `Monedas`
   - Relying Party ID: `monedas-umber.vercel.app` (sem https, sem barra)
   - Relying Party Origins: `https://monedas-umber.vercel.app`
2. Clique em **Save**.
3. No celular, entre no app com e-mail e senha.
4. Vá em **Conta → Ativar Face ID neste celular**.
5. Da próxima vez, use **"Entrar com Face ID"** na tela de entrar.

⚠️ Se um dia trocar o endereço do site (domínio próprio), quem ativou vai precisar ativar de novo.
