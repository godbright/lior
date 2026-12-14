# Repo files in the Docs list

The Docs page is one list, newest first: session docs (what the agent wrote about its changes) and the repos' own Markdown. Agreed and built.

## Which files
- The root `README.md` and every `.md` or `.markdown` file under `docs/`, in every repo Lior can read, set up or not.
- Not session docs (listed as themselves), not `docs/ai/TEMPLATE.md`, not `node_modules` or hidden folders.
- At most 300 files per repo, each up to 256 KB. Links (symlinks) are not followed.

## How it behaves
- A copy of git, like session docs: sync downloads only changed files and it can be rebuilt. Table `pages`.
- Each file is dated by its last commit, asked of GitHub once per changed file. Local folder mode uses the file's modified time.
- Both show as the same kind of card, on one timeline with a dot at each date. A file is labelled `doc`, and its opening words stand in for a summary.
- One repo filter covers both. Files have no type, status, author or tags, so choosing one of those shows session docs only.
- Search gives one list too. Feature map, To verify and the stats count session docs only.
- A file opens in a reader: links between files stay in Lior; raw HTML and images are dropped.
- Ask the docs answers from files as well as sessions, and "Ask about this file" puts one first. Their text goes to the AI vendor you pick.
- Access is the same as everywhere: every query takes the repos you can read.
