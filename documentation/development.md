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

## Export recent Aachen reports with photos

Use Python 3 to export waste and pollution reports from the public [Aachen Mängelmelder RSS feed](https://maengelmelder.aachen.de/bms/rss). No Python packages are needed. On Windows, use `py -3` in place of `python3` if needed.

```sh
python3 scripts/aachen-reports.py --output aachen-reports.json
```

The feed covers recent public reports. The exporter matches German waste and pollution terms in the report text, then checks the linked detail pages for report photos. The JSON contains source links, publication dates, inferred topics, and public gallery image URLs for reports with photos. Check inferred topics before using them as labels. The exporter leaves the photos at their source. Confirm the applicable image rights before using them for training or displaying them in the app.

The portal specifies a 120-second crawl delay, so a full run can take several minutes. Use `--max-details 1` to check only the first matching detail page or `--input feed.xml` to start from a saved feed. Each run produces a snapshot of one RSS feed.
