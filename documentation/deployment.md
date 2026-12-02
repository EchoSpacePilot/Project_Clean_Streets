# Deployment

Use separate Supabase projects for the field test and for any preview environment where you need real backend access.

## Supabase

From a clean checkout, install the pinned project dependencies. Use the Supabase CLI to link the intended project and apply the committed migrations.

```sh
npm ci
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push --remote
```

In Supabase Auth, set the deployed app's HTTPS URL as the Site URL. Add the exact allowed preview URLs if you want to test email confirmation there. Create reviewer accounts and grant access as described in [local development](development.md#give-an-account-reviewer-access).

## AWS Amplify Hosting

Connect the GitHub repository and the deployment branch in Amplify. Select a build environment with Node.js 22.12 or newer. The repository build specification runs `npm ci` and `npm run build` and publishes `dist/`.

Set these Amplify build environment variables:

- `VITE_SUPABASE_URL` for the target Supabase project.
- `VITE_SUPABASE_PUBLISHABLE_KEY` for the project's public browser key. Keep privileged keys in administrative or server-side environments.

Configure an Amplify [SPA rewrite](https://docs.aws.amazon.com/amplify/latest/userguide/redirects.html#redirects-for-single-page-web-apps-spa) to serve `/index.html` with HTTP 200 on client-side routes and preserve static asset paths. Check direct navigation to `/admin` and a cleanup detail page over HTTPS. Test the final URL before printing the QR code.

The app retrieves map tiles from OpenStreetMap. The browser also retrieves model and runtime files when the optional image analysis runs. See [litter detection](litter-detection.md) for details.
