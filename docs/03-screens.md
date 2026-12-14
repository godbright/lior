# Screens and theme

Six screens, all sharing one top bar: product name "Lior", navigation (Recent changes, Feature map, Ask the docs, Repos and setup), a repo picker ("All repos (3)") and a search box (`/` focuses it). Source markup: `design/screens/`. In the app, "Recent changes" is now called **Docs**, and the untested-changes queue is **To verify**.

| Screen | File | Content |
| --- | --- | --- |
| Recent changes (timeline) | Main.dc.html | Title, "Rebuilt on merge to main · last build" status, stats strip (sessions in 7 days, files touched, open follow-ups, repos reporting), filter rail (repo, type, status, author, tags), entries grouped by day. Card: type badge, partial flag, repo, time, author, file count, open count, title, Goal line, summary, tags, PR link. |
| Session doc | Doc.dc.html | Badges, repo, date, feature; title; summary; info strip (goal, author, branch, PR, session id); sections What changed, Why, Decisions made, How to verify; side panel: open questions (accent border), files touched with A/M markers, tags, "Ask about this change", source path; links to earlier session and feature map. |
| Search and filters | Search.dc.html | Result count heading, highlighted matches incl. file path matches, active tag chip, Clear link, search tips. |
| Feature map | Features.dc.html | Feature list with counts (left); selected feature: "What was implemented in Billing", decisions made, open questions, "where the changes landed" bars by folder, all sessions in order. |
| Ask the docs | Ask.dc.html | Question bubble, answer with numbered citations and source cards, suggested questions, input with Ask button, scope note. |
| Repos and setup | Repos.dc.html | Table: repo, CLAUDE.md rule, hook installed, docs last 7 days, last build (flags missing hook); "Add a repo in three steps"; template preview with Copy. |

## Theme
Based on roova.africa (see `04-tech-stack.md` and `design/theme/tokens.css`). The screen source files still show the earlier Anthropic look: follow them for layout and copy only.
