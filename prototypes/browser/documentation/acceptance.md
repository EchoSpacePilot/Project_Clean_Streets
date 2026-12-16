# Field test and acceptance checks

The FH Aachen pilot tests whether someone can scan a QR code near campus, find a cleanup, and take part without instructions.

1. On phone A, deny location permission, place and correct a pin manually, and report a spot with a before-photo. Check that the form shows any open reports nearby before saving.
2. On phone B, open the same map, find the spot, and select **Ich sammle mit**. Confirm that joining again leaves one participation for that account.
3. Interrupt an after-photo upload. Check that the cleanup remains open. Retry, complete the disposal note, and send the evidence. Confirm that the reviewer sees one pending submission.
4. Sign in at `/admin` as an independent reviewer. Compare the photos, request more information, and check that the original submitter can respond. Confirm the new revision. Repeat confirmation from another eligible account and check that one cleanup is counted.
5. Refresh both phones and check that they show the same completed cleanup. Confirm that one completed cleanup with three different helpers has three participation rows.
6. Confirm that guests can browse map pins and cannot access private evidence. Give the reporting and participating test accounts reviewer grants and confirm that the backend still blocks their review of that cleanup.
7. Follow the Aachener Mängelmelder link from the completed cleanup to report a bin that needs emptying.

Record where testers hesitate and what would make them return for a second cleanup. The browser image detector can be tested independently or opened from the reporting form. Compare its suggestions against each photo and record missed or incorrectly labeled items.
