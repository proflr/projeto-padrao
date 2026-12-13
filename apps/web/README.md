# apps/web

Aplicação Next.js (App Router, TypeScript e Tailwind CSS) da plataforma Horaria.

## Desenvolvimento

```bash
npm install
cp .env.example .env.local   # preencha as credenciais do Supabase
npm run dev
```

A aplicação abre em http://localhost:3000. Sem as variáveis do Supabase, a tela
de login exibe as instruções de configuração.

## Scripts

- `npm run dev` — servidor de desenvolvimento
- `npm run build` / `npm start` — build e execução em produção
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript
- `npm test` — testes unitários com Vitest

## Organização

- `src/app` — rotas, layouts e Server Actions
- `src/components` — interface (UI, layout e marca)
- `src/lib/auth` — sessão e matriz de permissões
- `src/lib/data` — consultas tipadas ao Supabase
- `src/lib/services` — regras de negócio e auditoria
- `src/lib/validation` — schemas Zod
- `src/lib/supabase` — clientes browser, server e admin
- `src/proxy.ts` — renovação de sessão

Consulte `../../docs/architecture.md` e `../../supabase/README.md`.
