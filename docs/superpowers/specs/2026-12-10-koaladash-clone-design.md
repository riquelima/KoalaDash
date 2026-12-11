# KoalaDash — Clone do North Live (design)

Data: 2026-12-10

## Objetivo

Criar o KoalaDash como um clone rebrandado do North Live: mesmo fluxo
(conectar Gmail → ler e-mails do Booking Koala → agenda, alertas,
pagamentos), com marca e cores próprias, para ser vendido como produto.

## Escopo desta versão (núcleo)

- Login (admin + contas de equipe)
- Conexão e sincronização do Gmail
- Agenda ao vivo
- Alertas e pagamentos
- Caixa financeiro
- Configurações essenciais (Gmail, push, usuários, recorrências, tema)

Fora por enquanto: Semana, Qualidade/Reviews, Leads, Equipes & Escalas.
O backend dessas áreas continua no repositório para poderem ser religadas
depois, mas nenhuma tela delas é exposta.

## Marca

- Nome: KoalaDash
- Ícone: koala geométrico (placeholder até a logo oficial chegar)
- Paleta: verde eucalipto + âmbar
  - Fundo escuro `#071f19`, superfícies `#0b2921`/`#103a2f`
  - Destaque âmbar `#e8a33d` (primário), `#f2bd6b` (brilhante), `#f7d9a8` (suave)
  - Verde de apoio `#2e8b6a`
- Tema claro e escuro mantidos, com os mesmos tokens `--kd-*`.

## Configuração por cliente

`src/lib/brand.ts` + variáveis `NEXT_PUBLIC_*`:

- `NEXT_PUBLIC_COMPANY_NAME`
- `NEXT_PUBLIC_BOOKING_KOALA_ADMIN_URL`
- `NEXT_PUBLIC_SUPPORT_EMAIL`

## Decisões técnicas

- Base: o código do North Live foi copiado e rebrandado (não reescrito),
  para manter o comportamento idêntico e reduzir risco.
- Identificadores internos renomeados: `north-live` → `koaladash`,
  `nl-`/`nl_`/`NL_` → `kd-`/`kd_`/`KD_`.
- Persistência: Supabase em produção, arquivo local `.data/` em dev.
- Sem credenciais reais copiadas: `.env.local` de desenvolvimento é
  placeholder; produção exige Google OAuth e Supabase próprios.

## Idiomas

- Padrão: inglês. Configuração em Ajustes → Idioma do aplicativo.
- Idiomas: English, Português e Español, com bandeiras.
- Implementação: `src/lib/i18n.tsx` (contexto + dicionários EN/ES chaveados
  pelo texto original em PT). A escolha fica no `localStorage` (`kd_lang`)
  por aparelho.
- O Font Awesome Free só traz a bandeira dos EUA, então as três bandeiras
  são SVGs próprios (`FlagIcon.tsx`) para ficarem consistentes.

## Pendências conhecidas

- Trocar o ícone placeholder pela logo enviada pelo cliente
  (`src/components/koaladash/BrandLogo.tsx` e `public/brand/`).
- O usuário optou por usar a marca do Booking Koala; isso envolve risco de
  marca registrada e deve ser revisto antes da venda.
