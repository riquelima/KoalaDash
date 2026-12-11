# KoalaDash

Painel operacional ao vivo (PWA mobile) para empresas de limpeza que usam o
Booking Koala. Lê os e-mails do Gmail da empresa, acompanha a agenda, os
cleaners, os pagamentos e os alertas em tempo real.

## O que já vem pronto

- Login com conta de administrador (acesso total) e contas de equipe.
- Conexão com o Gmail via Google OAuth (somente leitura).
- Sincronização e leitura dos e-mails do Booking Koala, Square, Venmo e Zelle.
- Agenda do dia com status de cada limpeza (a caminho, chegou, limpando, finalizada, atrasada).
- Aba de alertas e pagamentos, com confirmação de reservas.
- Caixa financeiro com o que entrou, o que está pendente e o que foi pago.
- Notificações push (inclusive no iPhone instalado na Tela de Início).

## Contas

- **Login com Google (Gmail)**: cada conta Google cria o próprio painel isolado e
  já conecta o Gmail dela na mesma autorização. É o fluxo de "Criar conta" da tela
  de login. Todos os dados (agenda, pagamentos, tokens) ficam separados por conta.
- **Login por e-mail e senha**: continua disponível para o administrador
  (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) e para usuários de equipe criados por ele.

## Contas Gmail e período de teste

- Cada conta Google tem 7 dias de teste (`TRIAL_DAYS`). Depois disso o app fica
  bloqueado e mostra a tela de contato com o WhatsApp
  (`NEXT_PUBLIC_WHATSAPP_CONTACT`).
- O administrador principal (`ADMIN_EMAIL`) nunca é bloqueado e vê a lista de
  contas em Ajustes → Contas Gmail, onde pode liberar mais 7 dias, bloquear ou
  desbloquear cada conta.
- A trava é validada no servidor: `/api/live`, sync, operações, configurações e
  push recusam requisições de contas bloqueadas.

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local # preencha as variáveis
npm run dev -- -p 3050
```

## Deploy na Vercel

Configure as variáveis de ambiente no projeto da Vercel (Preview e Production):

- `ADMIN_EMAIL` e `ADMIN_PASSWORD` (a conta administradora)
- `SESSION_SECRET` (chave aleatória forte)
- `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`
- `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` (persistência compartilhada entre Vercel e localhost; aplique as migrations em `supabase/migrations/`)
- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Realtime)
- `GOOGLE_REFRESH_TOKEN` (opcional: pré-conecta o Gmail via env)

No Google Cloud Console, adicione nas **URIs de redirecionamento autorizados** do
OAuth Client:

- `http://localhost:3050/api/auth/google/callback`
- `http://localhost:3060/api/auth/google/callback` (porta usada no desenvolvimento local)
- `https://<seu-dominio>.vercel.app/api/auth/google/callback`

Se `GOOGLE_REDIRECT_URI` estiver definido no ambiente, ele precisa apontar para
o mesmo domínio onde o app roda; caso contrário o Google responde
`redirect_uri_mismatch`.

## Personalização (marca)

O arquivo `.env.local` (ou `src/lib/brand.ts`) concentra o que muda por cliente:

- `NEXT_PUBLIC_COMPANY_NAME`: nome da empresa que aparece nas mensagens.
- `NEXT_PUBLIC_BOOKING_KOALA_ADMIN_URL`: domínio do Booking Koala da empresa, usado nos links de reagendamento.
- `NEXT_PUBLIC_SUPPORT_EMAIL`: e-mail de contato exibido.

As cores ficam nos tokens `--kd-*` em `src/app/globals.css`, e o ícone em
`src/components/koaladash/BrandLogo.tsx` + `public/brand/`.
