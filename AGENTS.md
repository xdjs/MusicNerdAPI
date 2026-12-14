# MusicNerdAPI — Agent Guide

The Music Nerd API: the endpoints behind [Music Nerd](https://github.com/xdjs/MusicNerdWeb), MNTV and other clients. Next.js 16 App Router, **API routes only**. The one page (`app/page.tsx`) tells a browser visitor this is an API and links to the docs. Split out of MusicNerdWeb at the 2026-09-25 standup; the architecture follows Recoup's API.

Issues and trackers live in [xdjs/MusicNerdWeb](https://github.com/xdjs/MusicNerdWeb/issues). Link PRs here by full ref (`xdjs/MusicNerdWeb#1347`).

## Docs first

Every endpoint is documented before it is built (2026-09-25 standup):

1. **Docs PR** in the docs codebase: the endpoint's page (request, response, errors, auth).
2. **API PR** here: code that meets the page, test first.
3. **Client PR:** in whichever app uses it.

The docs don't live in this repo. Document only what the code will actually do; when behaviour changes, update the doc too.

## Layout

| Path | What lives there |
| --- | --- |
| `app/api/<route>/route.ts` | Thin route files: JSDoc, `OPTIONS` preflight, then delegate to a handler |
| `lib/<domain>/` | Business logic by domain: handlers (`get<Name>Handler`), `validate<Name>Body` / `validate<Name>Query` (Zod) |
| `lib/networking/` | Shared HTTP helpers (`getCorsHeaders`) |

## Database

The API queries the Music Nerd database through drizzle-orm; it never changes the schema. Migrations live in [xdjs/MusicNerdDatabase](https://github.com/xdjs/MusicNerdDatabase): merging there applies them to production and staging. A change that needs a new table or column ships as a MusicNerdDatabase PR first, then a PR here that updates `lib/db/schema.ts` by hand (until it is generated from MusicNerdDatabase) and uses it.

## Code principles

- **One exported function per file**, named after the file, with a test beside it in `__tests__/`. A constants or types module is the one exception.
- **Open/closed (OCP):** extend, don't modify. Net new behaviour goes in a new lib file (a new function with its own test) that the existing code calls, not as new conditions and text added inline to an existing function (Sweetman, 2026-12-10; example: `lib/stories/generate/buildStoriesTask.ts`).
- **TDD:** write the test, run it and **see it fail**, then write the minimum code to pass, then refactor.
- **Flat responses:** `{ "status": "ok", ... }`, never a `data` wrapper. Errors: `{ "status": "error", "error": "<message>" }`.
- **Validate input** with a `validate<Name>Body` / `validate<Name>Query` function that returns the parsed value or a 400 `NextResponse`.
- **Zod for any data you didn't write in this request:** external API responses, model output, JSON columns and a job's saved `state`. Parse it with `safeParse`, never cast it (`as T`). Keep the schemas in a domain's `schemas.ts` and infer the types from them (`z.infer`), so the model's output schema and the saved shape stay one definition. Parse a list item by item, so one bad entry drops only itself. A saved state that doesn't parse starts the job over (example: `lib/stories/generate/`). Logic that isn't about data shape (an image check, a rule between fields) stays plain code (Sweetman, 2026-12-08).
- **JSDoc on every route**, enforced by ESLint for `app/api/**`.
- **Terminology:** "artist", "account". Never take an account ID from a request body; derive it from authentication.
- **No proactive code:** don't add config, env vars, dependencies or abstractions until an endpoint needs them. Name the case first.

## Commands

```bash
pnpm install
pnpm dev            # http://localhost:3000
pnpm test           # vitest
pnpm type-check     # tsc, tests included
pnpm lint:check     # eslint
pnpm format:check   # prettier
pnpm build
```

CI runs all of these on every PR (`.github/workflows/ci.yml`).

## Git and releases

- Branch from `main`, open a PR to `main`, squash merge. Code branches are `<contributor>/<slug>`, docs-only branches may be `docs/<slug>`. Use conventional commits.
- Never merge without the owner's say-so.
- **The repo is public.** No secrets, tokens, emails or database refs in code, issues, PRs or docs. Env var names only (`.env.example`).
- **Domain:** `api.musicnerd.xyz` still serves MusicNerdWeb's endpoints, and SleeveNote and others call them. Don't point it here until every endpoint it serves has been ported (2026-09-25 standup).
