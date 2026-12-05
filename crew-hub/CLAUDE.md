# Crew Hub

A shared hub for Hemanth and two friends: work status, tasks, a work log, messages,
notes, and per-project agents that ask questions, request files and work from them.

It is a single-file Claude artifact (hosted page on claude.ai), not a standalone app.

- Live artifact: https://claude.ai/artifact/AfgXzXb2V6Vm51zypU6vzt
- Artifact slug: `4e48e006-d076-44a9-be3b-951c08439de9`
- Source of truth: `index.html` in this folder (identical to the live version when this was written)
- Repository: `crew-hub/` in `ihemu45/CLAUDE-CLOUD-SESSIONS`

## Files

- `index.html` – the whole hub: markup, styles and script in one file. No build step.
- `tests/mock.js` – in-memory stand-in for the artifact's `db`, `user` and `sample` capabilities.
- `tests/run.py` – 88 browser checks (Python Playwright, headless Chromium).

## Run the tests

```bash
pip install playwright && playwright install chromium   # once
python3 tests/run.py index.html                          # expect: passed 88, failed 0
```

Where a Playwright Chromium is already installed (Claude cloud sessions ship one under
`/opt/pw-browsers`), skip `playwright install` and pin the Python package to the same
release instead, for example `pip install playwright==1.63.0`; a newer package looks for a
browser build that is not there. The suite writes three screenshots next to itself
(`flow-desktop.png`, `hostile-phone.png`, `phone-dark.png`); they are git-ignored.

Run them before every publish. They cover every form, hostile and malformed stored
data, phone and desktop widths, dark mode, no-access states, agent failures, and
the worst-case size of an agent request.

## Publishing

Publish `index.html` to the existing artifact (same slug) so the link and the stored
data are kept. Do not create a new artifact: the data lives with this one.

The artifact declares these capabilities, and the declaration must stay in step with the code:

```json
{ "db": { "rules": [ { "path": "", "read": "interact", "write": "interact" } ] }, "user": {}, "sample": {} }
```

The page source must not contain a raw U+FFFD or NUL character; publishing rejects it.
Build such characters with `String.fromCharCode`.

## How it works

Capabilities come from `await window.claude.use(name)`; each can be `null` and the page
must still render (see `noData()` and the `sample` checks).

- `db` – shared realtime document store. One subscription per collection, opened once.
- `user` – only `can("data.write")`, to detect a viewer without access.
- `sample` – asks Claude on the viewer's own usage. Used only by the project agent, only on a click.

Data layout (all shared):

| Path | Fields |
| --- | --- |
| `members/{id}` | `name, focus, state (ok/blocked/review/away), updatedAt` |
| `tasks/{id}` | `title, owner (member id), due (YYYY-MM-DD), status (todo/doing/done), project (project id or ""), by, at, updatedAt` |
| `log/{id}` | `text, project (free text), by, at` |
| `messages/{id}` | `text, to (member id or "all"), by, at` |
| `notes/{id}` | `title, url (https only), body, by, at` |
| `projects/{id}` | `name, goal, status (active/paused/done), by, at` |
| `projects/{id}/files/{id}` | `name, text, truncated, by, at` |
| `projects/{id}/thread/{id}` | `role (user/agent), text, by, at` |

`by` is a member id, or `"claude"` for entries Claude wrote through its tools.
Identity is a self-chosen name stored in `localStorage` (`crewhub-me`); it is a
convenience, not authentication. Access control is the artifact's sharing plus the db rule.

## Security rules to keep

- Stored data, file contents and agent output are untrusted. Render with `textContent`
  only (the `h()` helper). Never `innerHTML`.
- Read every stored field through `str()` / `num()`; they tolerate wrong types.
- Links: render an `<a>` only when the value matches `^https://[^\s]+$`.
- Look up stored keys with `hasOwnProperty`, and skip `__proto__` when copying rows.
- Every delete goes through `removeBtn()` (two clicks).
- The agent only writes text into the thread. Tasks it proposes (`TASK:` lines) are
  added only when a person taps the button.
- Agent requests are budgeted in UTF-8 bytes (`clip()`), under the 256 KiB limit.
- The db rule keeps link-only visitors from reading anything. Verified live:
  a `view`-level read returns no documents and a `view`-level write is refused.

## Known limits and open items

- People outside the owner's account can write only if invited by email as an Editor.
  Whether the Share menu offers that on a personal plan is untested. If it does not,
  options are loosening the read rule to `view`, or moving to a Team plan.
- An Editor can also republish the page, so only trusted people should be Editors.
- The agent has been tested only against the stand-in in `tests/mock.js`, not with a
  real Claude answer.
- Agent files are text only (code, Markdown, CSV, JSON, logs), up to 2 MB each, cut at
  50,000 characters, 25 per project. No PDFs, Word files or images.
- Removing a project sweeps its whole `files` and `thread` collections page by page
  (`sweep()`), then deletes the project. Tasks linked to it keep their `project` id and
  are shown without a project name.
- Log and messages show the latest 100 entries; "Show older" widens the window by 100
  each time, up to 1,000 (the store's query limit). The thread of a project shows its
  latest 100 entries and the agent sees the last 24.
- Each log entry, message and thread post is one document, and the store holds at most
  25,000 documents per artifact. Fine for three people; prune if it ever gets close.
- Entry order uses each device's clock, so a badly wrong clock can misorder entries.
- No keys, passwords or other secrets belong in the hub.

## Changes since the first publish

- Tasks: the owner can be changed on the task itself, and the new-task form offers a
  project picker once a project exists, so a task can be linked to a project and show up
  in that agent's "open tasks" context. Agent-proposed tasks start unassigned and can be
  handed out the same way.
- Log and messages: "Show older" button.
- Removing a project no longer leaves orphaned files or thread entries.
- Remove buttons re-arm after a failed removal instead of staying disabled.
- The project panel says "Loading…" for files until the first snapshot, reports a failed
  project subscription, and tells you when the agent returned an empty reply.

## Ideas not built yet

- Images and PDFs for the agent (needs the `assets` capability and `sample` images).
- A standalone version with its own login (for example Next.js + Firebase), if the
  Editor-invite limit turns out to block the friends.
- Per-person private notes under `data/users/{id}/`.
