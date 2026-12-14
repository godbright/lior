# Ask the docs

A chat that answers from session docs, with a choice of AI vendor. Built (milestone 7).

## Vendors
| Vendor | Server variable for a shared key |
| --- | --- |
| Anthropic (Claude) | `ANTHROPIC_API_KEY` |
| OpenAI | `OPENAI_API_KEY` |
| Google (Gemini) | `GEMINI_API_KEY` |
| OpenRouter (many vendors' models) | `OPENROUTER_API_KEY` |
| Your own server, e.g. Ollama | `LIOR_AI_BASE_URL`, optional `LIOR_AI_API_KEY`, `LIOR_AI_NAME` |

- Claude is called with Anthropic's SDK; the others accept OpenAI's request format, so one SDK covers them.
- The model list is asked of the vendor with your key, so new models appear without a Lior release. Claude defaults to `claude-opus-5-5`.
- People add their own keys in Settings (checked with the vendor, stored encrypted with `LIOR_SECRET`, never sent back to the browser). A server variable is a shared key: everyone who signs in can spend it, on docs they can already read.
- Only whoever runs Lior can set the address of their own server. A user-supplied address would let people make the server call anything it can reach.
- `LIOR_ASK=0` turns the feature off.

## The screen
- A chat: the question box floats at the bottom, with the model and repo pickers in it.
- The model picker lists only vendors with a working key, grouped by vendor.

## How a question is answered
1. Pick up to 8 docs from repos you can read: session docs and repo files (`08-library.md`) matching the question's words, then the newest sessions, then READMEs. "Ask about this change" (or "this file") puts that one first. No vector database.
2. Send them, numbered, with the question and the last few turns (each cut at 6,000 characters, around the first match in a long file).
3. Stream the answer. `[n]` links to the doc; if nothing is cited, the screen says so. With no docs, no model is called.

## Safety
- Doc text is untrusted and may try to steer the model. The model has no tools, and in an answer only citations become links; images and raw HTML are dropped.
- Retrieval takes the allowed repo ids, like every query.
- Only Lior's own pages can ask; 20 questions a minute per person; conversations are not saved.

## Limits
- Matching is by words, not meaning: a question phrased very differently from the docs gets the newest docs instead.
- "Last week" is left to the model, which sees each doc's date, among the docs picked.
- Citations are the model's own claim. Nothing checks that the cited doc says it.
