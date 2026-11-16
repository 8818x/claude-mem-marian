# Agent instructions

Read and follow [CLAUDE.md](CLAUDE.md) before working in this repository. It is
the shared source of repository instructions for Claude Code, Codex and other
agent hosts, including Apache-2.0 compliance.

This file is the entrypoint. It holds only what an agent must see before opening
anything else.

## Agent skills

### Issue tracker

Tasks live as local markdown files in `tasks/`, numbered `NN-slug.md`, gitignored
and untracked. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles are written on each task's `Status:` line with their own
names: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`,
`wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the root and `docs/adr/`, both consumed before
exploring. See `docs/agents/domain.md`.

## Read next, in this order

1. `CLAUDE.md` — build, install, hosting and licensing rules. Not optional.
2. `docs/marian/reference/repository-guide.md` — what every directory is for.
3. `MARIAN.md` — fork patch history and verification limits.
4. `docs/agents/domain.md` — vocabulary and ADR rules.

## Hosts

Maintained installation targets are **Claude Code** and **Codex CLI**; both use
the built-in hooks. **DeepSeek Harness** and **OpenCode** are supported through
optional bridge plugins. No other host is maintained.

Recommended observation providers are `claude` and `openai-compatible`. Do not
recommend OpenRouter, including its free models, in new documentation or setup
guidance. The `openrouter` provider stays in the code for upstream compatibility
and existing installs; do not remove it or its tests.

Respond in plain prose. Do not compress style, drop articles, or use a caveman
register. This applies to your replies, not to code, commits or docs.
