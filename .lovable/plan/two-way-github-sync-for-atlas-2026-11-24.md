# Two-way GitHub sync for Atlas

## What I found
- This project's latest saved work is `7657d064` (the Puppeteer switch). Project notes say `onsite-hero-app` already matches this exactly, and `atlas` main (`edb52b65`) holds different history.
- I can't turn on two-way sync myself, pick its repository, or see whether it's on. Only you can, in Project settings → Git.
- Lovable sync can only **create a new repository**. It can't link `atlas` or `onsite-hero-app` if they already exist and aren't linked to this project.

## Steps
1. **You:** open Project settings → Git and check the status card.
   - If it says it's connected to `onsite-hero-app`, sync is already two-way. I'll check that a new change reaches GitHub.
   - If it isn't connected, connecting creates a **new** private repository. Neither existing repository becomes the synced one.
2. **Me, after you confirm (read-only):** compare this project, `onsite-hero-app` and `atlas` main commit by commit through the GitHub connection, then give you a receipt of what matches and what differs.
3. **Getting work into `atlas` (only if you approve):** dry-run first, then open one PR from the synced branch into `hometradescompany-director/atlas`. No direct push to main, nothing merged, and PRs #234, #236, #237 and #252 are left alone.

## What stays held
- No force-push, rebase, or deleting branches.
- No reconnecting or switching sync without your click.
- No publish or deploy.
