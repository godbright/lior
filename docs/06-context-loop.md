# Milestone 5: the context loop

Dec 14, 2026. **Status: proposed. The two decisions below are settled; the rest awaits agreement.**

## Decisions
The owner asked for best practice on both.

| Question | Decision |
| --- | --- |
| Record prompts and commands? | Record as little as possible, on the developer's machine only. Edited files and commands, yes; **prompts and command output, no**. Prompts can be switched on per developer. |
| Terminal, editor or browser first? | Inside Claude Code, which covers the terminal and the editor extension. The portal shows the full list. |

## 1. Flight recorder
- Hooks append one line per event to `.git/lior/<session>.jsonl`: time, file edited, or command run and whether it succeeded.
- Inside `.git/`, so it cannot be committed or pushed by accident.
- Likely secrets in commands (tokens, passwords, `KEY=value`, URL credentials) are masked before writing.
- Logs older than 30 days are deleted. `LIOR_RECORD=0` turns recording off.
- Claude writes the session doc from this log and adds the reasons.

## 2. "Where was I?" briefing
- At session start, a hook reads the session docs in the repo and gives Claude at most five lines: open questions and unfinished work from the latest sessions on this branch.
- Claude shows them at the top of its first reply.

## 3. Unverified changes
The stop hook works out one value from the log, and the doc carries it as `verified`:

| Value | Meaning |
| --- | --- |
| `tested` | A test command succeeded after the last code edit |
| `partly` | Tests ran, but failed or code changed afterwards |
| `untested` | No test command ran |

It says that tests ran and passed, not that they cover the change.

The portal gains a **Needs review** screen listing sessions that are not `tested`, with a "Mark as checked" button. Who checked and when is stored in the database, visible only to people who can read the repo, and kept across re-syncs.

## Done when
- A session with edits and no test run shows as untested in the portal, and can be checked off.
- A new session in the same repo starts with the previous open questions.
- Tests show that masked secrets and prompts never reach the log.

## To confirm while building
Which hook events Claude Code sends for failed commands, from the hooks reference.
