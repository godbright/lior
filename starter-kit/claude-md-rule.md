## Session docs (required)
When you change code in this repo, keep a session doc in docs/ai/sessions/.
- Copy docs/ai/TEMPLATE.md to docs/ai/sessions/YYYY-MM-DD-HHMM-<slug>.md on your first code change.
- Set `session_id` to the Lior session id given at session start. If a doc with that id exists, update it instead of creating a new one.
- Small change (under about 20 lines, with no decision and no open question): write the short form, which is only `title`, `date`, `summary`, `type`, `author`, `files` and `session_id`, with no body.
- Otherwise fill every heading; write "None" rather than deleting one. Keep it under 60 lines. If a short doc's session grows, expand it.
- Write for a developer who was not in this session: what changed, why, decisions made, how to verify, open questions.
- Do not write `verified`: Lior's hook sets it from the test runs it saw.
- Run tests as their own command, not piped or followed by `;` or `||`, so the result can be recorded.
- List every file you touched in the `files` front matter, and set `feature` to the feature or module.
