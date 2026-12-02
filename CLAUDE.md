# Tô Dentro do Limite — instruções para o Claude

App PWA para autônomos pessoa física (diaristas, manicures, professores, motoristas…) acompanharem o limite anual do **nanoempreendedor** (LC 214/2025, art. 26) e do **MEI** (LC 123/2006, limites da LC 238/2026). Público leigo: textos curtos, em português do Brasil, sem jargão.

Este repositório é a **fonte da verdade**. O AI Studio continua ligado ao repositório só para acompanhar: ele faz Pull antes de qualquer edição, e um Push só depois de um Pull.

## Stack
- React 19 + TypeScript + Vite 8 + Tailwind CSS 4 (`@tailwindcss/vite`)
- PWA com `vite-plugin-pwa` (service worker gerado no build)
- Supabase (Auth: e-mail e senha, link mágico, Google e recuperação de senha; Postgres, Storage, Edge Functions) — somente chave **publishable** no front (fallback em `src/config.ts`)
- Sem servidor Node próprio: o build (`dist/`) é estático e servido pelo Nginx da VPS
- Publicado em **subpasta**: https://approutinetech.com.br/todentrodolimite/ (`base` no `vite.config.ts`). Caminhos de arquivos públicos no código usam `import.meta.env.BASE_URL`, nunca `/arquivo` solto.
- O domínio e o projeto Supabase são compartilhados com outros apps: a sessão usa `storageKey: 'tdl-auth'` e as chaves do localStorage têm prefixo `to_dentro_do_limite_`. Nunca usar `localStorage.clear()`.

## Comandos
- `npm install` — instala dependências
- `npm run dev` — servidor de desenvolvimento em http://localhost:3000/ (na raiz; a subpasta só vale no build)
- `npm test` — testes (`node:test` via `tsx`) em `src/**/*.test.ts`
- `npm run lint` — checagem de tipos
- `npm run check` — lint + testes + build. **Rode antes de todo commit.**

## Variáveis de ambiente (`.env`, nunca commitar)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

## Estrutura
- `src/App.tsx` — estado global e autenticação; `src/AppRouter.tsx` decide entre landing, login, app grátis, app Pro e admin (rotas por hash, ex.: `#admin`)
- `src/contexts/PlanoContext.tsx` — plano do usuário (`gratis`/`pro`) lido do servidor pela RPC `tdl_meu_plano`; admin pode "ver como" grátis/Pro
- `src/pro/` — landing page, login e telas do plano Pro (`ProShell`, `ProDashboardView`, `ProRelatoriosView`)
- `src/lib/pagamento.ts` — pagamento do Pro (ainda "em breve"); `src/config.ts` — `PRECO_PRO_ANUAL`
- `src/components/` — uma view por aba (`DashboardView`, `ExtratoChartsView`, `ComprasComNotaView`, `SimulatorView`, `LearnView`, `SettingsView`) + modais
- `src/utils/calculations.ts` — **regra de negócio do limite** (resumo anual, projeção, simulador). Toda mudança aqui exige teste em `calculations.test.ts`.
- `src/utils/nfe.ts` — decodificação da chave de 44 dígitos da NFC-e/NF-e
- `src/services/storage.ts` — sincronização com Supabase + cache/fila offline no localStorage
- `src/services/ai.ts` — chamadas à Edge Function `tdl-gemini` (leitura de texto/foto). Sempre com fallback para preenchimento manual.
- `src/constants/professions.ts` — profissões, limites padrão por ano e parâmetros do simulador

## Supabase (tabelas com prefixo `tdl_`)
- `tdl_recebimentos`, `tdl_notas`, `tdl_config`, `tdl_acessos`; bucket privado `tdl-notas` (pasta `{user_id}/`)
- RPCs: `tdl_meu_plano`, `tdl_registrar_acesso`, `tdl_apagar_meus_dados`, e as de admin `tdl_eu_sou_admin`, `tdl_admin_usuarios`, `tdl_admin_acessos_por_dia`, `tdl_admin_liberar_pro`, `tdl_admin_cancelar_pro`
- O projeto Supabase (`qekloczalxyolscxkgvb`, "studio-arte") é compartilhado com o Studio Arte: não mexer em tabelas sem prefixo `tdl_` nem na Site URL do Auth
- RLS obrigatório em toda tabela: cada usuário só lê/escreve as próprias linhas. O front nunca envia `user_id`.
- Mudanças de banco vão em `supabase/migrations/` (SQL versionado), nunca só pelo painel.

## Regras
- Textos de interface em pt-BR, linguagem simples, botões com no mínimo 48px de altura.
- Valores monetários sempre com `formatBRL`; datas no formato `YYYY-MM-DD` internamente.
- Nada de chave secreta (service role, Gemini, Mercado Pago) no front ou no repositório.
- Recursos do plano Pro precisam ser liberados pelo servidor (tabela de assinatura com RLS / Edge Function), não só escondidos na interface.
- O app é ferramenta de controle pessoal: manter o aviso "confirme seu enquadramento com um contador".
- Commits pequenos, mensagem em português, descrevendo o porquê.

## Deploy
Push na `main` → GitHub Actions (`.github/workflows/deploy.yml`) roda `npm run check`, gera `dist/` e envia por rsync para `/var/www/todentrodolimite/` na VPS. Os blocos do Nginx (dentro do server de approutinetech.com.br) estão em `deploy/nginx-todentrodolimite.conf`; `deploy/instalar-na-vps.sh` prepara a VPS (pasta, snippet e include, com teste e rollback).
