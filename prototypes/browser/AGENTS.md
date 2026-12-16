# Project Clean Streets

These instructions apply throughout the repository. Read [README.md](README.md) for the FH Aachen project brief. It describes a proposed prototype. Inspect the source tree, migrations, package scripts, and lockfile before assuming a feature or command exists.

## Implementation defaults

- Follow the repository's `dev` workflow for this prototype. Commit on the existing `dev` branch and push directly to `origin/dev`. Use an existing source branch for a pull request only when explicitly requested.
- Build a mobile-first web app that opens from a QR code on iPhone and Android. Use the same app for desktop review.
- For new implementation, use React, TypeScript, Vite, and plain CSS. Use Leaflet with OpenStreetMap tiles, keep attribution visible, and load tiles on demand.
- Use Supabase Auth for identity, Postgres for cleanup records and participation, and a private Storage bucket for photos. AWS Amplify Hosting is the intended HTTPS deployment target.
- Keep the pilot focused on reporting, joining, submitting evidence, and human review. AI verification and redeemable rewards are future experiments.

## Rules to enforce in code

| Action | Required behavior |
| --- | --- |
| Browse | Guests can see cleanup pins and status. Expose only the fields needed for the public map. |
| Report | Require sign-in. Ask for location when the user requests it. Allow manual pin placement and correction. Show nearby open reports before creating one. A report alone earns no credit. |
| Join | Allow the reporter to join. Enforce a unique cleanup/user pair in Postgres so retries and simultaneous joins by the same person create one participation entry. |
| Submit | A participant supplies an after-photo and a disposal note. Move the cleanup to pending review only after both are saved. If the upload fails, keep the submission retryable. |
| Review | Check reviewer authorization on the backend. Exclude the reporter and all participants from reviewing that cleanup. Support confirmation, a request for more information, and rejection. Let the submitter respond to a request for more information. |
| Count | Count each approved cleanup once. Derive the total from approved records. Two reviewers confirming at the same time must produce one completion. |

Use database permissions and row-level security for reads and writes, including Storage access. Prevent participants from writing approval fields directly. Keep reviewer roles outside user-editable profile fields and keep privileged credentials out of the frontend. Geolocation and photos are evidence for a reviewer; neither establishes who originally left the litter.

## Acceptance checks

Exercise the checks relevant to the change. Use the project's actual scripts and report which checks ran.

- **Across devices:** On phone A, report a spot with location permission denied. On phone B, find it and join. Submit a photo and disposal note, then approve from a separate reviewer account. Both phones should show the same completed cleanup after refresh.
- **Permissions:** A guest can browse the map. A guest cannot read private evidence. A reporter or participant with a reviewer role still cannot approve that cleanup through the backend.
- **Retries:** Join twice with the same account and confirm twice as reviewers. For one approved cleanup with three distinct helpers, the result must remain one cleaned location and three participation entries.
- **Incomplete evidence:** Interrupt the photo upload. The cleanup must stay eligible for submission. After a successful retry, the reviewer should see one submission ready for review.
- **City handoff:** A volunteer can finish collecting loose litter and still follow the link to the Aachener Mängelmelder for a bin that needs emptying.
