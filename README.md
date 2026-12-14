# clarix-frontend

Next.js web app for Clarix, a disaster-relief coordination prototype (final-year project). It talks to [clarix-backend](../clarix-backend), which enforces every permission; the frontend only hides what a role cannot use.

Status: complete and deployed (2026-12-14): the landing page, public events, appeals, transparency and leaderboard, the member, organization workspace and admin pages, wallets and donations, notifications, reports, and the copilot (Ops Desk). Routes and design choices are in the project's `docs/frontend-plan.md`; folder rules are in [AGENTS.md](AGENTS.md).

## Stack

Next.js (App Router) with TypeScript, Tailwind CSS and shadcn/ui, TanStack Query, `openapi-fetch` with types from `openapi-typescript`, react-hook-form with zod, and sonner for toasts. MapLibre GL for maps; the landing page uses three.js and Lenis. Monsoon Slate light and dark themes; the landing page follows the site theme. Node 24, npm.

## Setup

```bash
npm ci
npm run dev
```

The dev server runs on `http://localhost:3001`. Run the backend alongside it on port 3000 (`npm run start:dev` in `clarix-backend`) and make sure `http://localhost:3001` is in the backend's `FRONTEND_ORIGINS`.

The browser always calls relative `/api/v1/...` paths so the app and API share one origin: in development Next.js forwards `/api/*` to `http://localhost:3000`, and in production Caddy does.

## API types

`src/lib/api/schema.d.ts` is generated from the backend's OpenAPI document and committed, so the app builds without a running backend. After any backend API change:

```bash
(cd ../clarix-backend && npm run openapi:export)
npm run gen:api
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 3001 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run gen:api` | Regenerate API types from `../clarix-backend/openapi.json` |

## Layout

- `src/app/`: routes only; thin pages that compose feature components
- `src/features/<module>/`: one domain each (`auth`, `landing`, `home`, `organization`, `event`, `request`, `mission`, `wallet`, `donation`, `transparency`, `notification`, `live`, `report`, `agent`, `copilot`, `admin`)
- `src/components/`: shared display, form, table and layout pieces; `ui/` is shadcn-generated
- `src/lib/`: the typed API client (`api/`) and shared helpers
- `src/proxy.ts`: sends signed-out visitors of protected pages to `/login` (cookie presence check only)

## CI

GitHub Actions ([ci.yml](.github/workflows/ci.yml)) type-checks and lints, then publishes the Docker image (`output: "standalone"`) to GitHub Container Registry and bumps its tag in [clarix-deploy](../clarix-deploy).

## Notes

- Use synthetic data only; never real personal or beneficiary data.
- Do not store tokens in `localStorage` or readable cookies.
