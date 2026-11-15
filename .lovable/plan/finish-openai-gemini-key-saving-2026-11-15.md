# Finish OpenAI/Gemini key saving

## Current state (checked 15 Nov 2026, 08:30 UTC, read-only)
Google still reports the Secret Manager API as **switched off** in project `atlas-substrate-contacts` (SERVICE_DISABLED). The role is probably fine, but saves can't work until the API is on.

## Step 1 — You (about 1 minute)
1. Open: https://console.developers.google.com/apis/api/secretmanager.googleapis.com/overview?project=atlas-substrate-contacts
2. Check the project picker at the top says `atlas-substrate-contacts` (not another project).
3. Click **Enable**. Wait 2 to 5 minutes.
4. Confirm the role (Secret Manager Admin) is on the service account the Google Cloud connector uses, in that same project.

## Step 2 — Me, after you approve
1. Re-run the same read-only check. If still off, stop and tell you the exact message.
2. If on: you paste your real OpenAI key into the OpenAI card on the Cloud page yourself (I never see or type it).
3. Confirm the save shows in the recent saves list (fingerprint only) and **Check** says ready.
4. Send one test companion chat message to confirm a live OpenAI reply.
5. Write a short receipt. No publish, no access changes, no GitHub main changes.

## If a permission error appears instead
I report the exact missing permission and the service account; I won't change access myself.
