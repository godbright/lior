# Ideas: keeping developers in context of AI work

Dec 14, 2026 · @Julius

Developers lose track because the AI's intent and verification vanish with the chat, while its changes stay in the code. The fix is a loop: capture what the AI did from ground truth, feed it back to the next session, and put the risky parts in front of the developer.

## Why developers lose track

Docs on their own treat the symptom. Six causes sit underneath, and each idea below targets one or more of them.

| Cause | What it looks like day to day |
| --- | --- |
| **Speed outruns reading** | The AI changes 30 files in an afternoon. The developer skims the diff, approves it, and a week later cannot say what is in there. |
| **Intent lives in the chat** | The why (the prompt, the dead ends, the trade-offs) stays in a transcript nobody reopens. The code keeps only the what. |
| **Work is fragmented** | Sessions run across repos, branches, worktrees and parallel agents, with no single place that shows them together. |
| **Cold starts** | Each new session, for the human or the AI, starts with no memory of what was half-done or decided last time. |
| **Trust gap** | It is unclear what the AI actually tested and what it assumed. Unverified code looks the same as verified code. |
| **Decisions drift** | One session picks an approach, and a later session quietly contradicts it because it never saw the first decision. |

Self-written docs also have a reliability problem. When the AI writes its own summary, it can leave things out or overstate them. The strongest ideas below build on what actually happened (tool calls, diffs, test runs), not only on what the AI says happened.

## Ideas

The ideas fall into four groups: capture what happened, bring it back at the right moment, flag what needs a human, and trace code back to its reason.

| Idea | Solves | How it would work | Effort |
| --- | --- | --- | --- |
| **1. Session flight recorder** | Intent in chat, unreliable self-reports | Hooks log each session's facts: prompts, files edited, commands run, tests run and their results, and the final diff. The session doc is then written from this log, and the AI adds only the why. | Medium |
| **2. "Where was I?" briefing** | Cold starts | When a session starts, a hook injects a short briefing into Claude's context: the last sessions on this branch, open questions, half-done work. The developer sees the same 5 lines in the terminal. | Low |
| **3. AI blame** | Speed outruns reading, intent in chat | Like git blame, but each line links to the session that wrote it, with its goal and decisions. Shown as an editor hover and a CLI command (`ai-blame path:line`). | Medium |
| **4. Unverified changes queue** | Trust gap | Every change is marked tested, partly tested or untested, using the flight recorder's test runs. A review inbox lists untested AI changes until a human checks them off. | Medium |
| **5. Decision guard** | Decisions drift | Decisions are stored per module. When Claude is about to edit that module, a hook gives it the relevant decisions. If a change contradicts one, Claude says so in the session doc. | Medium |
| **6. Open loops inbox** | Fragmentation, cold starts | One list of everything left hanging across repos: open questions, partial sessions, abandoned branches, TODOs the AI left. Each item closes when a later session resolves it. | Low |
| **7. Daily "your AI today" digest** | Speed outruns reading | An end-of-day or Monday summary per developer, in the terminal, Slack or email: what changed, what is untested, what is still open. It takes about 2 minutes to read. | Low |
| **8. Live agents board** | Fragmentation | For people running parallel agents or worktrees: one view of every running session, its goal, current step and files it holds. Clashes are flagged when two agents touch the same file. | High |
| **9. PR story** | Speed outruns reading | The PR description is built from the session docs as a short story: the goal, the approach, the dead ends, the decisions, what to review closely. Reviewers start from intent, not the raw diff. | Low |
| **10. Ask the docs** | All of the above | A chat over the docs, logs and decisions. It answers questions like "why does billing round half to even?" with links. | Medium |

Ideas 2 and 5 matter most here. They feed context back to the AI, not only to the human. That keeps the next session from repeating mistakes or undoing earlier decisions, which a docs site alone cannot do.

## Recommendation

Build a "context loop" first, made of three ideas that reinforce each other. Each one is cheap on its own, and together they cover all six causes.

1. **Session flight recorder (idea 1)** becomes the source of truth. The session docs and the timeline we already designed are built from it, so they are accurate rather than self-reported.
2. **"Where was I?" briefing (idea 2)** closes the loop. Every new session, human or AI, starts from the last one's open questions and unfinished work.
3. **Unverified changes queue (idea 4)** addresses trust. Developers see at a glance which AI changes nobody has tested yet.

Next, in order: the open loops inbox (6) and the daily digest (7), both cheap once the recorder exists. Then AI blame (3) and the decision guard (5). The live agents board (8) waits until teams run parallel agents regularly.

Two things to confirm before this becomes a feature spec:

- [ ] Is it fine to log prompts and commands per session? They can contain sensitive data. The recorder would keep logs in the repo's `.claude/` folder and never upload them by default.
- [ ] Which surface do developers live in most: terminal, editor or browser? That decides where the briefing and digest show up first.
