# Domain Docs

How the engineering skills should consume this repo's domain documentation when
exploring the codebase.

**Layout: single-context.** One glossary and one ADR directory at the repo root.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root.
- **`docs/adr/`**: read the ADRs that touch the area you are about to work in.
  ADR filenames are `YYYY-MM-DD-<slug>.md` and each one carries Context,
  Decision, Alternatives and Consequences sections. Several were inherited from
  upstream; a Marian decision may supersede one, so check the date before
  treating an old ADR as current.
- **`MARIAN.md`** for fork patch history, and **`CLAUDE.md`** for the build,
  licensing and hosting rules that constrain a change.

`GLOSSARY.md` does not exist yet. If it is absent, **proceed silently**: do not
flag the absence and do not propose creating it upfront. The `/domain-modeling`
skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`)
creates it lazily when terms actually get resolved.

## File structure

```
/
├── GLOSSARY.md          ← created lazily by /domain-modeling
├── docs/
│   ├── adr/             ← one file per decision, YYYY-MM-DD-<slug>.md
│   ├── marian/reference/ ← fork-side guides: repository map, credentials, hosted setup
│   └── agents/          ← this directory
└── src/
```

## Use the glossary's vocabulary

When your output names a domain concept (in a task title, a refactor proposal, a
hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Do not drift
to synonyms the glossary explicitly avoids.

Terms this repo already treats as distinct, and must not be collapsed:

- **host** vs **provider**: a host is the agent the user runs (Claude Code,
  Codex CLI, DSH, OpenCode); a provider is the LLM that produces observations.
  Recommended providers are `claude` and `openai-compatible`. `openrouter` and
  `codex` exist for upstream compatibility and existing installs but are not
  recommended. Never call a provider a host.
- **observation** vs **session**: an observation is one compressed record of
  agent activity; a session is the surrounding run that observations belong to.
- **capture** vs **recall**: capture writes activity into memory; recall reads
  memory back into a prompt.
- **source checkout** vs **installed plugin**: the repository you are editing is
  not the copy the running worker serves. See `CLAUDE.md`.
- **upstream** vs **Marian**: `upstream` is `thedotmack/claude-mem`; Marian is
  this fork's patch series, named `Maria-N`.

If the concept you need is not here yet, that is a signal: either you are
inventing language the project does not use (reconsider) or there is a real gap
(note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than
silently overriding:

> _Contradicts ADR 2026-10-12-postgres-canonical-property-identity, but worth
> reopening because…_

## Licensing constraint

Any domain doc you write here is a Marian-owned file. Follow the Apache-2.0
rules in `CLAUDE.md`: never remove upstream attribution and mark modified
upstream files as modified.
