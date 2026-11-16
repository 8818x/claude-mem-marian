# Claude-Mem: AI Development Instructions

> Modified by the claude-mem-marian fork: shared Claude/Codex guidance and
> Apache-2.0 requirements. Upstream attribution is retained.

Claude-mem is a persistent-memory plugin for coding agents. It captures tool
usage, compresses observations with an LLM, and injects the relevant memory into
future sessions.

The working/default branch is `main`. `origin` is
`https://github.com/8818x/claude-mem-marian.git`. The `upstream` remote points at
`https://github.com/thedotmack/claude-mem.git` and is **read-only**: fetch from it
if an upstream comparison is needed, never push, tag or open anything against it.
All work goes to `origin`.

## Scope

This fork is maintained for **Claude Code** and **Codex CLI**. Start with
`src/`, `tests/`, `plugin/` and `MARIAN.md`. Read other host integrations only
when the task requires them.

**DeepSeek Harness** and **OpenCode** are supported by optional bridge plugins
(`dsh-plugin/`, `opencode-plugin/`). They are not maintained install targets and
must not be widened into the maintained-host contract.

Agent hosts and LLM providers are separate choices.

Recommended observation providers are `claude` and `openai-compatible`. Do **not**
recommend OpenRouter, including its free models, in new documentation or setup
guidance. The dedicated `openrouter` provider and its `CLAUDE_MEM_OPENROUTER_*`
settings stay in the code for upstream compatibility and existing installs; do
not remove them, and do not delete their tests.

## Build and verify

Checkout-local verification — these never touch installed state:

| Command | Purpose |
| --- | --- |
| `npm run build` | Build the plugin. Required before installing. |
| `npm test` | Fast test lane (`bun scripts/test-lanes.ts fast`). |
| `npm run test:all` | Every test lane. |
| `npm run typecheck` | Root and viewer TypeScript, both must exit 0. |
| `npm run lint:hook-io` | Hook input/output discipline. |
| `npm run lint:spawn-env` | Subprocess environment discipline. |

`npm run dev` runs the same build as `npm run build`; it is not a watcher.
Build dependency caches stay under `.scratch/build-cache/`.

## Installed-state operations

These change an installation on the machine. They are **not** ordinary
verification, and each one previews before it writes.

| Command | Effect |
| --- | --- |
| `npm run build-and-sync` | Build, then preview marketplace/cache sync and worker restart. |
| `npm run build-and-sync -- --apply` | Perform everything the preview listed. |
| `npm run sync-marketplace` | Preview sync and dependency-install targets. |
| `npm run sync-marketplace -- --apply` | Apply the sync. |
| `npm run sync-marketplace:force` | Same preview with the beta-branch guard bypassed. |
| `npm run worker:restart` | Preview the installed worker restart target. |
| `npm run worker:restart -- --apply` | Restart it. |

Adding `--apply` is the only thing that writes. The sync command restarts the
worker only when `--restart` **and** `--apply` are both present. Review the
preview before applying, and back up `~/.claude/plugins/marketplaces/thedotmack/`
and `~/.claude-mem/` before replacing a live installation.

## File locations

| Path | Contents |
| --- | --- |
| `src/` | Editable application source. |
| `tests/` | Test suites; `helpers/` supports the harness. |
| `plugin/` | Distributed plugin. Generated files are built, not hand-edited. |
| `scripts/` | Build, packaging, sync, test lanes, diagnostics, release tools. |
| `docs/` | Public MDX docs, internal records, notices. See `docs/agents/domain.md`. |
| `~/.claude/plugins/marketplaces/thedotmack/` | Installed plugin. `origin/thedotmack` keeps its upstream marketplace id. |
| `~/.claude-mem/claude-mem.db` | SQLite memory database. |
| `~/.claude-mem/chroma/` | Vector store. |

The source checkout and the installed worker are **separate**. Building this
repository does not replace the worker serving port 37777. `npm run build-and-sync
-- --apply` does.

Full per-directory responsibilities: `docs/marian/reference/repository-guide.md`.

## Requirements

- **Bun** 1.1.31+ (auto-installed if missing)
- **uv** (auto-installed if missing; provides Python for Chroma)
- **Node.js** 20.19.x or later in the 20.x line, or 22.12+
- For Claude Code, **2.1.139+** so hooks receive their arguments

## Documentation

- **Public docs**: <https://docs.claude-mem.ai> (Mintlify)
- **Source**: `docs/public/` — MDX files; edit `docs/public/docs.json` for navigation
- **Deploy**: auto-deploys from GitHub on push to main

## Important

Upstream `CHANGELOG.md` is generated automatically. Maintain fork patch history
in `MARIAN.md`. Upstream version numbers identify the source baseline; they are
not Marian release numbers.

## Distribution policy

This fork is not published to npm or any public plugin marketplace. Install from
a repository clone or a GitHub source release.

```text
commit → push main → verify remote commit → create and push Maria-N tag → GitHub Release → stop
```

Use `Maria-N` tags for fork releases. Never create upstream-style `v*` tags.
`prepublishOnly` fails on purpose; do not work around it. After the GitHub
Release, do not publish to npm, submit to a public marketplace, or sync a public
listing.

## Hosting

No metered Cloudflare compute. New server-side work goes on Fly or Vercel.
Cloudflare Workers, Durable Objects, Queues, Workflows, crons or Workers AI need
an owner-approved cost comparison first. Free Cloudflare services (DNS, R2,
Email Routing) are fine.

## Apache-2.0 compliance

- Preserve all upstream copyright, license, and NOTICE information.
- Any modified upstream file must contain a prominent notice stating that it has
  been modified.
- Never remove or replace upstream attribution.
- Do not claim authorship of unchanged upstream code.

`package.json` keeps Alex Newman as author. 8818x maintains the fork and its
modifications.
