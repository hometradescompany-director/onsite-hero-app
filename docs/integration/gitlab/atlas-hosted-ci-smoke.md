# Atlas manual GitLab.com hosted CI smoke

## Ownership and limits

This extends the existing Atlas Cloud Console and software integration branch. GitLab owns execution and pipeline state; Atlas owns the authenticated manual request and its event receipt. No new registry, table, execution service, schedule or GitHub transport is introduced.

The server requires an authenticated Atlas caller, explicit error-free owner or admin role, active organisation, and organisation stewardship. Here “operator” means the existing verified owner/admin operator, not any staff member, workspace member or agent. It uses the same gate as the direct GitHub controls; Google sign-in is unchanged. Iris execution remains disabled.

## Configuration inputs

Configure in **Project Settings → Secrets**:

| Name | Meaning |
| --- | --- |
| `ATLAS_GITLAB_PIPELINE_TRIGGER_TOKEN` | A project pipeline trigger token issued by that same GitLab project, not a personal access token or connector credential. Server-only. |
| `ATLAS_ROOT_SECRET` | Existing Atlas signing secret. Already configured; do not replace it for this feature. |

Alternative for the trigger token only: store it as `atlas-gitlab-pipeline-trigger-token` in the existing Google Secret Manager project. An explicitly configured `ATLAS_GITLAB_PIPELINE_TRIGGER_TOKEN` wins; no GitLab connector, GitHub credential or automatic provider fallback is used. Existing Cloud identity must be able to read that fixed secret. No key is entered in the browser control, logs, receipts or YAML.

The target is fixed in code to **project `90164319`, namespace `hometradescompany-director/atlas-compute`, ref `main`**. `ATLAS_GITLAB_PROJECT_ID` is no longer required or read; environment variables cannot override the approved target. There is deliberately no ref, command, variable, URL, secret-name or repository input in the action. Changing the target requires an approved code change and a fresh preview. Receipt URLs must match this exact namespace and provider pipeline ID.

On 10 December 2026, the operator reported that smoke pipeline **3182777994** passed and that a project-specific trigger token exists. This is operator-provided evidence, not an Atlas-originated dispatch or an independently fetched provider observation. It is not seeded into Atlas event history or presented as a new trigger receipt. The project secret listing does not currently contain `ATLAS_GITLAB_PIPELINE_TRIGGER_TOKEN`; the alternate Secret Manager token has not been verified in this configuration pass. Add the token only through **Project Settings → Secrets**, never chat. This session has no tool that opens an in-chat secret-entry form.

## Dedicated private GitLab project

1. Create or choose one **private** GitLab.com project used only for this smoke job; do not mirror or import the Atlas GitHub repository.
2. Copy `docs/integration/gitlab/atlas-smoke.gitlab-ci.yml` into that project as `.gitlab-ci.yml` on `main`.
3. Enable GitLab-hosted runners for that project; the YAML explicitly selects `saas-linux-small-amd64` (GitLab's default small Linux x86-64 runner).
4. Keep CI/CD variables empty for this project: no GitHub token, repository keys, private source or unrelated deployment credentials. Do not enable debug tracing or add includes/services/artifacts. Restrict maintainers and protect `main`; changing the target project's YAML changes what its trigger executes, so that project is part of the trust boundary.
5. GitLab project **Settings → CI/CD → Pipeline trigger tokens**: a Maintainer/Owner creates a trigger token, then saves it through the secure configuration above. No token goes into the YAML.
6. Check available GitLab hosted-runner compute quota and any account verification GitLab requires. This is a bounded smoke job, not a cost guarantee or a private GitHub build.

The job has a two-minute timeout, zero retries, no clone (`GIT_STRATEGY: none`), no submodules, no services or external includes, no cache/artifacts, no package installs, and only fixed Linux/arithmetic smoke commands. Its workflow accepts only trigger-token pipelines on `main`; pushes, schedules, web and merge-request events do not run it.

## Operator workflow and receipts

Open **More → Cloud Console → GitLab hosted CI smoke**. Select **Preview GitLab smoke**. Preview reads configuration, performs no GitLab or database writes, and returns a five-minute owner/project-bound signed proof. Explicitly confirm the fixed target, then select **Trigger GitLab smoke**.

The action atomically reserves a request in the existing `system_events` spine before one form-encoded POST to `https://gitlab.com/api/v4/projects/<fixed-id>/trigger/pipeline`. The token is in the server body, never the URL. Redirects are refused, response parsing is capped at 64 KiB, and the request times out after ten seconds. There is no retry. The database function is executable only by the server role; caller identity/authority is verified before privileged storage access.

Request UUIDs are permanently deduplicated in event history. A transaction advisory lock and a global two-minute cooldown also guard separate tabs/operators. A lost reservation acknowledgement fails closed. A duplicate does not dispatch again. A fresh preview starts an intentional new request, not a retry; if the previous outcome is unknown, inspect GitLab before doing that.

Receipts contain actual GitLab `id` and `web_url` only after verifying positive IDs, exact project/ref, GitLab.com pipeline URL shape and matching pipeline ID. `pending`/`created` means **queued**, `running` means **running**, and only GitLab `success` means **succeeded**. HTTP 201 is not success of the job. Unacknowledged/invalid/oversized responses remain **unknown**, with no invented ID/URL. Private response bodies and exceptions are never returned or logged. The observed outcome is separately appended to the existing event spine; a missing audit acknowledgement never triggers a second POST.

A project trigger token cannot read private pipeline status through the general pipelines API. No second token/service is added: follow the receipt's **Open GitLab pipeline** link to inspect final status. Atlas does not poll or pretend that an initial queued receipt became successful. The receipt is a dated observation, not live status.

## Deployment and verification

The database reservation function was applied independently of web publication; it introduces no automatic jobs. App code/configuration must be included in an approved web deployment before this action is available on published domains. Preview uses newly saved project secrets now; published code receives them at its next approved deployment. No OAuth callback, webhook, custom runner, new domain, extra service or repository sync is required.

**Do not publish unrelated pending Atlas changes.** This request does not authorize a publish, release bump, GitHub push, project-type conversion or deployment of the broader backlog. Review and isolate an approved release with the existing exact-HEAD publication gate first.

Live Atlas dispatch requires the configured trigger token and the smoke YAML in the approved private project. No new Atlas pipeline ID/status or independently verified completed GitLab CI run is claimed without an actual provider response.

References: [pipeline trigger API](https://docs.gitlab.com/api/pipeline_triggers/), [trigger token setup](https://docs.gitlab.com/ci/triggers/), [small hosted Linux runners](https://docs.gitlab.com/ci/runners/hosted_runners/linux/), [YAML and CI Lint](https://docs.gitlab.com/ci/yaml/).

### Verification receipt

- Full suite: 3,990 passed / 49 skipped; the GitLab boundary contributes 42 focused cases.
- Latest app check: build OK. Protected migrations: 2/2 intact.
- Running browser: signed-in owner/admin operator reaches the card; missing configuration keeps trigger disabled; mobile controls render; anonymous page remains behind sign-in. Direct anonymous preview RPC returned HTTP 401.
- Synthetic network-only browser check: confirmation required, one submission, pipeline ID/link shown, queued not succeeded and repeat control disabled. The synthetic ID is not a live GitLab receipt.
- YAML parser and bounds passed; GitLab CI Lint and live hosted execution not run.
- Database inspection confirms the atomic reservation function exists and is executable only by its owner/server role. Actual concurrent database dispatch and live provider response remain unexercised without configuration.
- Nothing published, no repository cloned, no external pipeline triggered.
