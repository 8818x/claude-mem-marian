# Issue tracker: Local Markdown under `tasks/`

Issues, tasks and specifications for this repo live as markdown files in `tasks/`.

`tasks/` is gitignored and untracked. It is local working state, not a published
artifact. Do not commit it, do not reference it from tracked files, and do not
include it in a package or release.

## Conventions

- One task per file: `tasks/<NN>-<slug>.md`, numbered from `01` and zero-padded.
  The next free number is the next task number; a task file is never reused or
  renumbered.
- The task template is `tasks/task-md-template.md`. Copy it for any new task and
  keep its section headings.
- A task's status is recorded as a `Status:` line near the top of the file. The
  canonical values are the five triage roles in
  [`triage-labels.md`](./triage-labels.md). A file with no `Status:` line is
  `needs-triage`.
- Completed task reports live beside their task as `tasks/<NN>-report.md` when
  the task requires one. The task file itself records the outcome.
- Approved decisions live in `tasks/decisions/`. Decision documents are
  authoritative when they conflict with historical reports.
- Evidence produced while completing a task lives under
  `.scratch/task<NN>-*/` and is referenced by absolute path from the report.

## Supported hosts

The maintained installation targets are Claude Code and Codex CLI. Tasks that
concern another host must state why the change is required and must not widen
the maintained-host contract.

## When a skill says "publish to the issue tracker"

Create `tasks/<NN>-<slug>.md` from `tasks/task-md-template.md`, filling in
Goal, Context, Required Outcome, Scope, Acceptance Criteria and Verification
Requirements. Set `Change permission:` to `Read-only` or `Implementation`.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user normally passes the path or the
task number directly. For the series index, list `tasks/` in numeric order.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `tasks/<effort-slug>-map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `tasks/<effort-slug>-<NN>-<slug>.md`, numbered from `01`,
  with the question in the body. A `Type:` line records the ticket type
  (`research`/`prototype`/`grilling`/`task`); a `Status:` line records
  `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked
  when every file it lists is `resolved`.
- **Frontier**: scan `tasks/` for effort files that are open, unblocked and
  unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set
  `Status: resolved`, then append a context pointer (gist + link) to the map's
  Decisions-so-far.
