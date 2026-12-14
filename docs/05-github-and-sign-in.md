# Milestone 3: GitHub, sign-in and access

Dec 14, 2026. **Status: agreed 14 Dec 2026.**

## Outcome
An install reads session docs from GitHub, and each person signs in with GitHub and sees only the repos they can already read there.

## Setup, once per install
1. Start with `docker compose up` (app and Postgres).
2. Open `/setup` using a one-time code printed in the server log, so a stranger cannot claim a new install.
3. Lior creates its GitHub App through GitHub's manifest flow. Permissions: contents and metadata, read only.
4. Choose which repos the app is installed on.

App credentials are stored in the database, encrypted with a `LIOR_SECRET` from the environment.

## Sign-in and access
- Better Auth with the GitHub App's user login. Tokens are stored encrypted.
- Anyone may sign in; they see only repos that are both installed and readable by them. No repos means an empty portal.
- The readable list comes from GitHub and is cached in memory for 5 minutes, so removed access takes up to 5 minutes to apply. If GitHub cannot confirm it, show nothing.
- Every query takes the allowed repos as a required argument: timeline, filter counts, stats and session pages.
- A session page for a repo you cannot read returns "not found".

## Sync
- Only the default branch, only `docs/ai/sessions/`, fetched through the GitHub API.
- Push webhooks, verified by signature, when the install has a public URL.
- Re-sync every hour (configurable), plus "Sync now", at most once every 15 seconds. Without a public URL, as on a laptop, this is the only sync.
- Uninstalling the app or removing a repo deletes its copied docs.

## Local folder mode
Reading folders from disk stays, for trying Lior and for development. It has no sign-in, so it must be switched on with `LIOR_LOCAL_MODE=1` and is refused once a GitHub App is set up.

## Data
A `repos` table (GitHub id, name, installation, default branch, last synced commit). Sessions belong to a repo id, so renames do not break them. The current table is only a copy, so it is rebuilt rather than migrated.

## Done when
- Two GitHub accounts with different access see different timelines, filter counts and session pages.
- A push to a repo shows up after a webhook or a re-sync.
- Tests cover access filtering, webhook signatures and setup protection.

## Not in this milestone
Search, teams or roles inside Lior, GitHub Enterprise Server, hosting for other organisations.

## Needed from the owner
- The GitHub account or organisation that will own the test app.
- One private repo with session docs, and ideally a second GitHub account to check access.
