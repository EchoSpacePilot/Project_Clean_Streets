# Project Clean Streets

Project Clean Streets is a proposed mobile web app for the *Interdisziplinäre Prototypentwicklung* course at FH Aachen. It helps people in Aachen find litter, team up to collect it, and see which locations volunteers have cleaned.

## What we want to test

Can someone scan a QR code near campus, find a nearby cleanup, and take part without anyone explaining the app? A mobile-first web app lets iPhone and Android users open the same link. A reviewer can use that same app on a laptop.

## How a cleanup works

| Step | What happens |
| --- | --- |
| Discover | Anyone can browse open cleanups on the map. |
| Report | A signed-in volunteer adds a photo and places a pin. They can use their current location, adjust the pin, or place it manually. The app shows nearby reports so they can join an existing cleanup. |
| Join | One or more volunteers select *Ich sammle mit*. The person who reported the spot can also clean it immediately. |
| Submit | A volunteer uses the original photo as a reference, adds an after-photo, and records where the collected waste went. The cleanup goes to review. |
| Review | A reviewer who took no part in the cleanup can confirm it, ask for more information, or reject the submission. Confirmation marks the spot as cleaned on the map. |

Loose litter and an overflowing bin can occur at the same spot. Volunteers can record that they collected the litter and still report the full bin through the [Aachener Mängelmelder](https://serviceportal.aachen.de/suche/-/vr-bis-detail/dienstleistung/5802006/show).

## Verification and incentives

Photos and location help a reviewer judge whether a spot looks cleaner. They cannot establish who originally put the litter there. The proposed pilot therefore uses visible participation and a shared count of cleaned locations as its rewards.

- **One cleanup counts once.** Three people cleaning one spot contribute one approved cleanup and three participation entries. Repeated joins or approvals must leave those totals unchanged.
- **Reports earn no points.** Before creating a new task, the reporter can check whether someone has already reported the same litter.
- **Approval happens on the backend.** Only an authorized reviewer outside the reporting and cleanup group can approve a submission. Before-and-after photos are stored privately with access rules for participants and reviewers.
- **Rewards can be tested separately.** If the field test suggests that vouchers would motivate volunteers, a later trial could offer one per attendee at an organized event where a host confirms participation.

## Proposed stack

| Layer | Technology | Role |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite, plain CSS | Mobile reporting and participation screens, plus the reviewer view |
| Map | Leaflet and OpenStreetMap tiles | Display nearby cleanups and let volunteers place or correct a pin |
| Backend | Supabase Postgres and Auth | Store cleanups, participation, and review decisions; enforce permissions and unique participation per cleanup |
| Photos | Supabase Storage | Keep image files in a private bucket with role-based access |
| Hosting | AWS Amplify Hosting | Deploy the frontend from Git and provide the HTTPS link used in the field test |

Implementation references include the [Supabase React quickstart](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs), [Storage access controls](https://supabase.com/docs/guides/storage/security/access-control), [Leaflet quickstart](https://leafletjs.com/examples/quick-start/), [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/), and [Amplify Hosting guide](https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html).

## First field test

1. On phone A, scan the QR code and report a spot near campus with a photo and a pin. Try placing the pin with location permission turned off.
2. On phone B, open the same map, find the existing report, join it, and submit an after-photo and disposal note.
3. On a laptop, have an independent reviewer compare the photos and confirm the cleanup.
4. Refresh both phones and repeat the confirmation. Check that the map shows one cleaned location and each volunteer appears at most once.

Record where testers hesitate or need help. Ask what would make them return for a second cleanup: seeing a spot marked clean, joining friends, or earning a reward.

## Litter detection prototype

With Node.js 22.12 or newer, run `npm ci` and `npm run dev`, then open the local Vite URL. Pick a street photo, select **Foto analysieren**, and review the numbered boxes. You can change each item's category or remove a false detection. Run `npm run build` to type-check and package the prototype.

The detector runs in a browser worker using [quantized OWLv2](https://huggingface.co/onnx-community/owlv2-base-patch16-ONNX). The browser downloads approximately 163 MB of model weights from Hugging Face when needed. The photo and edits stay on the device for the current session. Categories are experimental suggestions, especially for small, obscured, or crowded objects. The prototype is separate from cleanup reporting and review.

## License

This project is licensed under the GNU General Public License version 3 only (`GPL-3.0-only`). See [LICENSE](LICENSE) for the full license text.
