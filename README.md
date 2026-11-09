# clarix-frontend

Next.js web app for Clarix, a disaster-relief coordination prototype (final-year project). It talks to [clarix-backend](../clarix-backend), which enforces every permission; the frontend only hides what a role cannot use.

Status: S0 in progress. The landing page at `/` and the signed-in profile menu (wallet address, logout) are built; `/login`, `/register` and `/admin` are not.

## Stack

Next.js (App Router) with TypeScript, Tailwind CSS and shadcn/ui, TanStack Query, `openapi-fetch` with types from `openapi-typescript`, react-hook-form with zod, and sonner for toasts. The landing page uses three.js and Lenis. Monsoon Slate dark and light themes, dark by default; the landing page is always dark. Node 24, npm.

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
| `npm run gen:api` | Regenerate API types from `../clarix-backend/openapi.json` |

## Layout

- `src/app/`: routes and the root layout
- `src/features/auth/`: `AuthProvider`, `useAuth` (current account; CSRF token kept in memory only) and the profile menu
- `src/features/landing/`: the landing page and its three.js scroll scenes
- `src/lib/api/`: typed client, CSRF and error handling, per-module API calls
- `src/components/ui/`: shadcn/ui components
- `src/proxy.ts`: redirects every page except `/`, `/login` and `/register` to `/login` when no session cookie is present (presence check only)

## Notes

- Use synthetic data only; never real personal or beneficiary data.
- Do not store tokens in `localStorage` or readable cookies.
