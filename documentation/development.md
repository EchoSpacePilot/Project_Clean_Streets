# Local development

## Requirements

Install Node.js 22.12 or newer, npm, and a running Docker engine with Linux container support. The Supabase CLI is a project dependency.

```sh
npm ci
npm run db:start
npm run db:status
```

Copy `.env.example` to `.env.local`. Use the displayed API URL and the local publishable key (or local anonymous key) as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The app uses those public values in the browser.

```sh
npm run dev
```

Open the Vite URL. Signup uses email and password. If email confirmation is enabled, use the local mail inbox listed by `npm run db:status`. Use distinct accounts for reporting, participating, and review.

## Give an account reviewer access

Create the account first, then run this in the local Supabase Studio SQL Editor as the project owner. Use a test account.

```sql
insert into public.reviewer_roles (user_id)
select id from auth.users where email = 'reviewer@example.test'
on conflict (user_id) do nothing;
```

The account can now open `/admin`. The dashboard omits cleanups it reported or joined. Remove a grant by deleting that account's row from `public.reviewer_roles`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and create the frontend in `dist/` |
| `npm run preview` | Serve the built frontend locally |
| `npm run db:start` | Start the local Supabase stack |
| `npm run db:status` | Show local endpoints and keys |
| `npm run db:reset` | Recreate the **local** database from migrations and seed data |
| `npm run db:test` | Run role, evidence, and workflow checks against local Postgres |
| `npm run db:stop` | Stop the local Supabase stack |

Keep authoritative schema changes in `supabase/migrations/`. After applying a migration locally, regenerate the frontend types into a temporary file.

```sh
npx supabase gen types --schema public > database.types.next.ts
```

Check the output, then use it to update `src/lib/supabase/database.types.ts` alongside the migration. On Windows, run the redirect in Command Prompt or save the output as UTF-8.
