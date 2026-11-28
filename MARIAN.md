# Marian patch history

This file records changes made by the **claude-mem-marian** fork. `Maria-N` names identify fork patches and releases. Upstream version numbers identify the source baseline; they are not Marian release numbers.

## Distribution policy

This fork is not published to npm or any public plugin marketplace. Install from a repository clone or GitHub source release: build the source, then register its local directory as a marketplace in Claude Code or Codex. Marketplace manifests remain for local integration; they do not publish or list the fork publicly.

```text
commit → push main → verify remote commit → create and push Maria-N tag → GitHub Release → stop
```

Use `Maria-N` tags for fork releases. Do not create upstream-style `v*` tags. After the GitHub Release, do not publish to npm, submit to a public marketplace or sync a public listing. Local marketplace registration and GitHub Releases are allowed.

The repository keeps `package.json` author credit as Alex Newman. 8818x maintains the fork and its modifications.

## Unreleased

- Keep the My Work event stream alive when a snapshot is several megabytes: coalesce superseded snapshots for backlogged clients, send the newest snapshot after drain, and reconnect a client that stays behind for 30 seconds. Isolated regression coverage lives in `tests/worker/http/routes/work-view-sse-backlog.test.ts`.
- Stop duplicating the full progress-review map in the My Work story payload; each request already carries its own review. Regression coverage lives in `tests/work-view/hosted-intent.test.ts`.
- Fix the automatic refresh dying when a review cannot be brought under its text budgets: reviews still oversized after the retry stay due for the next refresh instead of failing the whole run, and the review ask now states the summary (280) and narrative (1200) budgets. Regression test reproduces the stuck-review path (`tests/work-view/auto-refresh.test.ts`).
- Fix the shared Catppuccin stylesheet losing every non-Mocha switch: the later bare `:root` Mocha rule out-ranked the equal-specificity per-theme selectors. Light themes now carry `:root[data-theme=…]`; regression test guards the ordering (`tests/viewer/theme-tokens.test.ts`). Verified live in a headless browser: all four flavors change and persist across reloads.
- Brand My Work and Classic Viewer as "claude-mem" with a small "Maria-n edition" subtitle; the brand links to this fork's GitHub repository. Verified live on both served pages.

## Maria-3 — 2026-11-14

Third Marian patch set. No new upstream merge; the source baseline is still upstream [claude-mem v15.5.0](https://github.com/thedotmack/claude-mem/tree/v15.5.0).

- Add a DeepSeek Harness host plugin bundle (`dsh-plugin/`) and an OpenCode plugin (`opencode-plugin/`). Both read project memory once per session, send committed user and assistant text to the local worker, accept loopback worker URLs only, time out after two seconds and fail open when the worker is offline. The OpenCode plugin summarizes a session after 60 seconds of quiet because OpenCode 2.2.5 exposes `session.execution.*` per turn and has no session-end event.
- Point the DSH bridge at the worker's default port `37777`, so the documented install needs no extra port configuration.
- Show the DeepSeek Harness and OpenCode agent marks in the My Work agent icon, so every recorded host renders its own logo instead of the neutral fallback mark.
- Document the supported host bridges and recommend the `claude` or `openai-compatible` observation provider over the `codex` subprocess route in the README.
- Keep local task reports out of the repository: `tasks/` is ignored and no longer tracked.
- Verification: both plugin suites passed (5 DSH bridge tests, 6 OpenCode tests); the My Work typecheck and its 121 tests passed with the new agent marks; the root and viewer typechecks passed. The full `npm test` fast lane did not complete on this machine and is not claimed.

## Maria-2 — 2026-11-03

Second Marian patch set, based on upstream [claude-mem v15.5.0](https://github.com/thedotmack/claude-mem/tree/v15.5.0), merged at `d7c2da3e5f9397b394dbc6b6966f4b261b489f7b`.

- Declare source/GitHub Release distribution, prohibit public marketplace and npm publication, and retain local marketplace manifests.
- Default both web apps to Mocha before JavaScript mounts and when no valid theme is saved. Keep explicit flavor choices and legacy system preferences.
- Document the fork's tested local-marketplace install path for Claude Code and Codex, including source builds, same-version cache updates and worker verification.
- Request structured progress reviews with explicit per-field budgets. Keep the existing validator and retry only refused groups; regression coverage reproduces a 228-character change and preserves accepted reviews and evidence.
- Retain restricted Windows filesystem/network permissions and classify unsupported elevated/MXC backends alongside the split-read refusal. Local CLI probes confirm none of the available native backends can enforce this refresh profile on this executor; no sandbox bypass is used.
- Use `main` as the fork's working/default branch, preserving the complete Marian history.
- Add Latte, Frappé, Macchiato and Mocha to My Work and Classic Viewer, using the official Catppuccin 1.8.0 palette and retained MIT notice. Both apps share persistent preferences and migrate old light/dark choices.
- Add `REPOSITORY-GUIDE.md` and a full per-file inventory in `docs/repository-files.md`.
- Theme verification: root/viewer typechecks, full build and both repository lint checks passed; 121 viewer/UI tests and 121 My Work tests passed. The existing Chrome helper skipped 65 browser tests on Windows. Playwright independently checked all four built themes in both apps, persisted reloads, legacy preferences, preview URLs and mobile presentation. My Work used sample fixtures; Classic Viewer API responses were stubbed. No installed-worker deployment was performed.
- Maintain only Claude Code and Codex installation choices and distribution targets; retire other standalone client packages, their builders and dedicated setup assets/tests.
- Retain original third-party license, NOTICE and provenance files in `docs/upstream-notices`, with upstream authorship preserved.
- Document OpenRouter through the OpenAI-compatible route and its separate `CLAUDE_MEM_OPENAI_COMPAT_OBSERVATION_BATCH_SIZE` setting. LLM providers and shared memory/history handling are retained.
- Add shared Claude/Codex instructions in `CLAUDE.md`, referenced by `AGENTS.md`, including the owner's Apache-2.0 compliance requirements.
- Remove the fork's `SECURITY.md` at the owner's request.
- Merge upstream `main` at `d7c2da3e5f9397b394dbc6b6966f4b261b489f7b` (v15.5.0), preserving the Marian batching, session identity, rejected-rule Undo and structured-refresh fixes.
- Keep request-progress review outcome text within validator limits and select Codex's elevated Windows sandbox for the existing split read profile.
- Combine upstream's new focus/routing behavior with Marian's historical-session identities and structured story schema.
- Rename the fork changelog to `MARIAN.md` and update the README links.
- Add the edited claude-mem banner with the exact subtitle `Maria(n)-edition` to the README header.
- Verification after client retirement: **961 tests passed across 67 files**, **121 UI tests passed**, root/viewer typechecks, both lint checks and the full build passed. A real npm packaging dry run contains no retired client files; Claude/Codex assets and retained notices are included. Seven original license/NOTICE/provenance files are preserved byte-for-byte, and root LICENSE/NOTICE are unchanged.

## Maria-1 — 2026-10-29

First Marian patch set, based on upstream [claude-mem v15.3.0](https://github.com/thedotmack/claude-mem/tree/v15.3.0), commit `ae65368ae13b02effd68a77228c0f2e3497e05fe`.

### Added

- OpenRouter observation batching through the existing session buffer and batching metadata helpers.
- `CLAUDE_MEM_OPENROUTER_OBSERVATION_BATCH_SIZE`: default **8**, valid integer range **1–32**, with normal settings-file and environment loading. Size **1** retains the previous one-observation-per-request behavior.
- Stable queue IDs for independently parsed batch results. Shared context appears once per request; input ordering and per-item session/tool provenance are preserved.

### Fixed

- Observation reads now use the actual database schema, so recorded Codex and Claude work is available to My Work.
- Historical requests load identities from their associated sessions without increasing the observation limit or inferring an agent from the request title.
- Persisted rejected suggestions stay in the rules decision queue, where Undo uses the existing restore action.
- Claude refresh requests honor the answer schema and consume structured output rather than parsing free-form story prose.
- Official Windows npm Claude shims resolve to their adjacent native executable so JSON schema arguments reach Claude correctly.
- Scheduled and manual refresh checks retry a failed final stage even when earlier stages have already cleared the ordinary due-work counters.
- Codex reports an explicit Windows sandbox compatibility error when the restricted refresh read profile cannot be enforced.

### Memory and retry behavior

- A batch of 14 ordinary pending observations at size 8 uses two generation requests, **8 + 6**.
- Every observation remains independent. Summaries and session boundaries are not mixed into observation batches; existing context budgets and compression can require smaller batches.
- Persistence precedes queue acknowledgement. Malformed batch output preserves work for retry; retries resume with unresolved items rather than duplicating persisted memories.
- Existing memory formats, databases and settings remain compatible. Other providers retain their observation behavior.

### Verification

Verified together on Windows with Bun 1.4.3:

- **667 passed, 0 failed** across **47 files**, including request counts, ordering, attribution, malformed output, request/storage failures, duplicate prevention, settings, other providers, session identity and refresh.
- **92 My Work UI state tests passed**.
- `npm run typecheck` passed for root and viewer.
- `npm run lint:hook-io`, `npm run lint:spawn-env`, `npm run build` and `git diff --check` passed.
- The refresh and identity/rules fixes were also verified in the local running worker. A real story completed the existing validation and persistence path with `state=ok`, `result="story updated."` and no error.

### Verification limits

- OpenRouter batching was tested with mocked generation requests and real SQLite persistence, rather than a paid OpenRouter request.
- Codex refresh remains blocked when the available Windows sandbox cannot enforce the job's restricted read profile. No broader filesystem access or sandbox bypass was introduced; Claude completed the live refresh.
- This fork publishes source changes and tests, rather than a prebuilt release. Generated distribution files come from the repository's build workflow.

Upstream attribution, Apache-2.0 licensing and notices are retained.
