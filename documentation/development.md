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

The feed covers recent public reports. The exporter matches German waste and pollution terms in the report text, then checks the linked detail pages for report photos and coordinates. The JSON contains source links, publication dates, inferred topics, approximate coordinates where available, and public gallery image URLs. Check inferred topics before using them as labels. Confirm the applicable image rights before using the photos for training or displaying them in the app.

The portal specifies a 120-second crawl delay, so a full run can take several minutes. Use `--max-details 1` to check only the first matching detail page or `--input feed.xml` to start from a saved feed. Each run produces a snapshot of one RSS feed.

To accumulate up to 100 distinct reports with both a photo and approximate coordinates, keep the same output file across runs.

```sh
python3 scripts/aachen-reports.py --collect 100 --output aachen-reports.json
```

Each run checks the current RSS feed and saves eligible reports as it finds them. Once the collection reaches 100, the command exits without requesting the feed. A feed update is needed when the current snapshot has no more eligible reports. The separate photo review and import steps below apply to the collected records.

For older reports, use the public map instead. The importer accepts either collection format.

```sh
python3 scripts/aachen-reports.py --from-map --collect 100 --output aachen-reports.json
```

The map run filters the city's waste and pollution categories, checks each public report page for a photo, and records the rounded position. The collection file saves every checked case, so rerunning the command with the same file resumes the collection. Run one collector per output file. At a 120-second request interval, 100 matches may take several hours.

### Import reviewed photos into local Supabase

Use a fresh JSON export with approximate coordinates. Download the source photos into a local review folder.

```sh
python3 scripts/aachen-reports.py --import-export aachen-reports.json --prepare-photos aachen-photos-original
```

Review every photo for identifiable people, license plates, addresses and other identifying details. Redact those details or skip the photo. Save only reviewed copies in `aachen-photos-reviewed/` using the same filename stem. The importer accepts JPEG, PNG and WebP files up to 10 MiB.

Start the local stack with `npm run db:start`. For an already running stack, use `npx supabase migration up --local` to apply the new migration. Set `SUPABASE_SERVICE_ROLE_KEY` in your shell using the local service role or secret key from `npm run db:status`.

```sh
python3 -m pip install Pillow
python3 scripts/aachen-reports.py --import-export aachen-reports.json --reviewed-photos aachen-photos-reviewed
```

The importer re-encodes reviewed images as JPEG to remove metadata. Supabase Storage keeps the bytes in the private `aachen-report-photos` bucket. Postgres links each photo to a keyed report identifier, coordinates rounded to two decimal places (roughly a kilometre), and a description made from approved terms such as bulky waste and glass shards. Raw report text, source links, and exact dates stay out of Postgres. Repeating an import with the same local key and reviewed photo uses the same storage path and database row. The privileged local key stays in the shell.

Imported examples appear as blue markers on the home map. The public map reads approximate locations and standard descriptions. Signed photo access is available to reviewers under **Lagebild**.

For a map preview without a configured Supabase instance, generate the ignored local preview file. Vite serves this preview in development mode.

```sh
python3 scripts/aachen-reports.py --import-export aachen-reports.json --reviewed-photos aachen-photos-reviewed --preview-output aachen-map-examples.local.json
```
