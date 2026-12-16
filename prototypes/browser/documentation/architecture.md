# Architecture

The React and TypeScript app uses Vite and plain CSS. The public map uses Leaflet and OpenStreetMap tiles. Volunteers and reviewers share Supabase Auth sessions, routes, and UI components. AWS Amplify Hosting serves the frontend over HTTPS.

## Repository layout

| Location | Responsibility |
| --- | --- |
| `src/app/` | Navigation, routes, and session handling |
| `src/features/map/` | Public map, open cleanup list, and approved count |
| `src/features/cleanups/` | Reporting, joining, private evidence, and submission |
| `src/features/review/` | Operations overview and reviewer dashboard under `/admin` |
| `src/features/litter-detection/` | Browser-based multi-object detection |
| `src/lib/supabase/` | Typed client and database contract |
| `supabase/migrations/` | Schema, permissions, workflow functions, and Storage policies |
| `supabase/tests/` | Database and access checks |

## Operations overview

The reviewer dashboard at `/admin` shows all cleanup pins on a shared map. Status cards filter both the map and the list. Selecting a pin or list entry opens the same cleanup details. The count available to the signed-in reviewer and the actions on each submission come from the authorized review queue. Refresh the overview to pick up changes made by other users.

## Records and permissions

| Relation | Purpose |
| --- | --- |
| `cleanup_map` | Public view of cleanup ID, coordinates, and status |
| `cleanups` | Reporter, location, before-photo path, optional categories, and current status |
| `participations` | One row per cleanup and volunteer, including a reporter who joins |
| `submissions` | Immutable evidence revisions with an after-photo path and disposal note |
| `review_decisions` | At most one decision per revision, with reviewer and comment |
| `reviewer_roles` | Reviewer grants administered by the database owner |

Public access uses only the map view. The approved total is derived from approved cleanups. Authenticated access to private records is filtered by Postgres row-level security. The private `cleanup-evidence` bucket uses scoped paths and Storage policies. Evidence authorized for viewing is displayed through a signed URL valid for five minutes.

Workflow writes go through the database functions `report_cleanup`, `join_cleanup`, `submit_cleanup`, and `review_cleanup`. The browser uploads a photo first, then calls the relevant function. The function checks that the uploaded object exists before advancing status. Retrying in the same form uses the same ID. Replacing the file creates a fresh upload ID. Incomplete uploads and abandoned form drafts can leave private, unattached objects. Any future cleanup job should remove those through the Storage API after a grace period and after checking all stored photo references.

Joining, submitting, and reviewing lock the same cleanup row. A reviewer must have a grant and be outside the reporter and participant group. The reviewer submits the exact revision ID. A repeated confirmation returns the existing result, while a decision for an older revision fails. A request for more information lets the original submitter send a new note and reuse or replace their after-photo.

The first pilot centers on human review and a shared completion count. Before and after photos and geolocation help reviewers assess the cleanup. AI verification and redeemable rewards are future experiments.
