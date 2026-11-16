> [!NOTE]
> Marian is maintained by [8818x](https://github.com/8818x).
> Read [MARIAN.md](MARIAN.md) for this fork's patch history. The latest patch is **Maria-3**.
> This fork modifies [claude-mem](https://github.com/thedotmack/claude-mem) while retaining upstream authorship, licensing and attribution.

Read the [repository guide](docs/marian/reference/repository-guide.md) for folder responsibilities. My Work and Classic Viewer include the four [Catppuccin](https://github.com/catppuccin/catppuccin) themes: Latte, Frappé, Macchiato and Mocha.

<p align="center">
  <a href="https://github.com/8818x/claude-mem-marian">
    <img src="docs/public/marian-edition-logo-transparent.png" width="900" alt="claude-mem — Maria(n)-edition" style="background-color:#101010;border-radius:12px;padding:12px">
  </a>
</p>

# Marian

**Persistent agent memory with fewer provider requests and more reliable work tracking.**

Marian is maintained by [8818x](https://github.com/8818x) and is a fork of [claude-mem](https://github.com/thedotmack/claude-mem), based on upstream **v15.5.0**. The current patch is **Maria-3** (2026-11-14); the patch series is recorded in [MARIAN.md](MARIAN.md).

## What Marian changes

**Maria-1 — batching and correctness**

- **Batch observations:** up to eight pending tool observations share one generation request by default. Each input keeps its own result, ordering and provenance.
- **Keep memories independent:** queue items are acknowledged after persistence. Malformed output and retries preserve unresolved work without duplicating saved observations.
- **Record the right agent:** requests load agent identity from their associated sessions, including historical sessions, without increasing the observation limit or guessing from task names.
- **Restore rejected rules:** rejected suggestions remain available for the existing Undo action.
- **Complete refreshes:** Claude returns structured story output, Windows npm shims resolve to the official native executable, and failed final stages remain eligible for retry.

**Maria-2 — distribution and theming**

- **Declare the distribution contract:** source and GitHub Releases only; npm publication and public marketplace listing are prohibited and enforced.
- **Theme both web apps:** Latte, Frappé, Macchiato and Mocha from the official Catppuccin 1.8.0 palette, shared between My Work and Classic Viewer, with Mocha as the default and legacy `light`/`dark` values migrated.
- **Retire unsupported clients:** standalone packages and builders for non-maintained hosts are gone; their license and NOTICE files are retained.
- **Bounded refresh reviews:** progress reviews carry explicit per-field budgets and only refused groups retry.

**Maria-3 — host bridges**

- **Add DeepSeek Harness and OpenCode bridges:** optional plugins give those hosts the same capture-and-recall loop through the local worker.
- **Show each host's mark:** the My Work agent icon renders the DSH and OpenCode logos instead of the neutral fallback.
- **Fix the stuck refresh:** a review that stays oversized after retry waits for the next refresh instead of failing the whole run.
- **Fix the Catppuccin switch:** non-Mocha flavors now apply correctly over the Mocha fallback.

## Supported agents

The maintained installation targets are **Claude Code** and **Codex CLI**; both use claude-mem's own hooks. Two optional bridge plugins give other hosts the same capture-and-recall loop through the local worker:

| Host | How memory reaches it | Entry point |
| --- | --- | --- |
| Claude Code | Built-in hooks | This repository's local marketplace |
| Codex CLI | Built-in hooks | This repository's local marketplace |
| DeepSeek Harness | Host plugin bundle | [dsh-plugin](dsh-plugin/README.md) |
| OpenCode | Plugin file in the OpenCode config directory | [opencode-plugin](opencode-plugin/README.md) |

The bridges send committed user and assistant text to the local worker, read project memory once per session, and fail open when the worker is offline. They accept loopback worker URLs only, so turns cannot be sent off the machine.

Standalone packages, builders and dedicated setup tests for retired clients are no longer shipped. Shared memory code, historical record readers and LLM providers remain available. Original license, NOTICE and provenance files from retired integrations are retained in [docs/upstream-notices](docs/upstream-notices).

## Choose the observation provider

Agent installation and the observation provider are separate choices. Marian recommends these two, because both run the observer as plain API requests with claude-mem's own batching and result handling:

- `claude` — the Anthropic Messages API, directly or through a compatible gateway. This is the default and the reference path.
- `openai-compatible` — any OpenAI-compatible chat-completions endpoint, including a preset or a self-hosted base URL.

The `codex` provider drives the Codex CLI as a subprocess instead. It is worth using only on a host where no other provider credential exists, because it needs a logged-in Codex install and inherits that CLI's context handling.

Marian does **not** recommend OpenRouter, including its free models. The dedicated OpenRouter provider and the `CLAUDE_MEM_OPENROUTER_*` settings still exist and still work, because upstream code and existing installations depend on them, but new setups should use one of the two routes above. Free-tier endpoints in particular are rate limited, are retired without notice, and send your observation text to a third party.

Reasoning effort is provider-specific. `CLAUDE_MEM_CODEX_REASONING_EFFORT` accepts `low`. The `claude` route has no effort setting; `CLAUDE_MEM_OBSERVER_THINKING` controls thinking on it instead, and the shipped `disabled` value is the cheapest.

## Distribution policy

This fork is not published to npm or any public plugin marketplace.

Install the plugin from a clone or source archive of this repository. Build it, then register that local directory as a marketplace in Claude Code or Codex. The `.claude-plugin/`, `.codex-plugin/` and `plugin/` manifests support this local installation; their presence does not publish or list the fork publicly.

```text
GitHub repository or Maria-N source release
    ↓
clone / download and build source
    ↓
local marketplace add
    ↓
local plugin install
```

GitHub Releases are allowed. Publish source under a `Maria-N` tag, such as `Maria-3`; do not use upstream `v*` tags. After creating the GitHub Release, stop. Do not submit the fork to a public marketplace, sync a public listing or publish to npm. `prepublishOnly` fails on purpose.

## Install this fork

You need Git, Node.js **20.19.x or later in the 20.x line, or 22.12+**, and Bun **1.1.31+**. For Claude Code, use **2.1.139+** so hooks receive their arguments. See [package.json](package.json) for build dependencies.

### 1. Clone and build Marian

```sh
git clone --branch main https://github.com/8818x/claude-mem-marian.git marian
cd marian
npm install
npm run build
```

### 2. Register it with Claude Code

From the built `marian` directory, run:

```sh
claude plugin marketplace add .
claude plugin install claude-mem@thedotmack
```

The marketplace keeps its upstream identifier, `thedotmack`; registering the **local directory** makes Claude load your built Marian fork. This also changes an existing upstream marketplace registration to the local source. Keep the checkout at that path.

> [!IMPORTANT]
> Build before installing. `npx claude-mem install` downloads the upstream npm package and is not the installation command for this fork. Installing directly from a remote Git source without building can load stale generated files; use the local marketplace commands above.

### 3. Apply changes to an existing installation

Back up `~/.claude/plugins/marketplaces/thedotmack/`, the installed `claude-mem` cache, and `~/.claude-mem/` before replacing an existing install. The database and provider settings live separately in `~/.claude-mem/`.

```sh
npm run build-and-sync
```

This builds, mirrors the checkout into the existing marketplace/cache and restarts the worker. Mirroring replaces matching files and removes stale distribution files. Review the backup first. `claude plugin update` can skip local changes when the version number is unchanged; use build-and-sync for this source workflow.

In an existing Claude Code conversation, run `/reload-plugins`, or start a new session. Open [My Work](http://127.0.0.1:37777/) or [Classic Viewer](http://127.0.0.1:37777/viewer.html). The default port is **37777**; use your configured worker port if different.

Verify the installation:

```sh
claude plugin list
claude plugin marketplace list
curl http://127.0.0.1:37777/api/health
```

The plugin should be enabled, the marketplace should point at your local Marian checkout, and health should report `status: "ok"`. Both web apps offer **Latte, Frappé, Macchiato and Mocha**, with **Mocha as the default**. An explicit saved theme is preserved.

### Codex CLI host

After the same clone/build step, register the local marketplace with a Codex CLI version that supports plugins:

```sh
codex plugin marketplace add .
codex plugin add claude-mem@claude-mem-local
```

Start a new Codex session to load it. The Codex marketplace name is `claude-mem-local`; Claude Code uses `thedotmack`. Agent integration and the model provider are separate choices. See the [Codex provider guide](docs/codex-provider.md) and [development guide](docs/public/development.mdx) for further configuration.

## Configure batching

Agent installations and LLM providers are independent. The example below configures the **OpenAI-compatible** provider against a self-hosted endpoint:

```json
{
  "CLAUDE_MEM_PROVIDER": "openai-compatible",
  "CLAUDE_MEM_OPENAI_COMPAT_PRESET": "custom",
  "CLAUDE_MEM_OPENAI_COMPAT_BASE_URL": "https://your-endpoint.example/v1",
  "CLAUDE_MEM_OPENAI_COMPAT_MODEL": "<your-model>",
  "CLAUDE_MEM_OPENAI_COMPAT_OBSERVATION_BATCH_SIZE": "8"
}
```

Enter the key that endpoint expects in the local OpenAI-compatible settings. Keep credentials out of Git.

| Route | Batch setting | Default | Valid values |
| --- | --- | --- | --- |
| OpenAI-compatible | `CLAUDE_MEM_OPENAI_COMPAT_OBSERVATION_BATCH_SIZE` | `1` | Integers `1–32` |
| Dedicated OpenRouter provider (not recommended) | `CLAUDE_MEM_OPENROUTER_OBSERVATION_BATCH_SIZE` | `8` | Integers `1–32` |

Size `8` permits 14 ordinary pending observations to use **two requests: 8 + 6**. Size `1` preserves one event per request. Context budgets, compression and session boundaries can produce smaller batches. OpenAI-compatible uses upstream's batching; the dedicated OpenRouter route uses Marian's independently mapped result envelope.

See the [OpenAI-compatible guide](docs/public/usage/openai-compatible-provider.mdx) and [configuration reference](docs/public/configuration.mdx) for details. The [OpenRouter guide](docs/public/usage/openrouter-provider.mdx) is retained for existing installations only.

## Verification

Maria-3 passed the DSH bridge suite (5 tests), the OpenCode suite (6 tests), the My Work typecheck and its **121 tests**, and the root and viewer typechecks. The full `npm test` fast lane did not complete on the build machine and is not claimed.

Maria-2 passed **961 tests across 67 files**, **121 My Work UI tests**, root/viewer typechecks, both repository lint checks and the full build.

Maria-1 passed **667 relevant tests across 47 files**, **92 My Work UI tests**, root/viewer typechecks, both repository lint checks and the full build.

See [the patch record](MARIAN.md) for per-release scope and verification limits. Retroactive verification of Maria-2 and Maria-3 is tracked as [Task 46](tasks/46-final-integration-release-readiness.md).

## Compatibility

Marian preserves existing databases and settings files. Anthropic/Claude, Codex, Gemini and other providers keep their upstream observation behavior.

> [!IMPORTANT]
> On affected native Windows installations, Codex cannot start this refresh task's split read profile: unelevated rejects split reads, elevated requires root read access, and MXC may be unavailable. Marian keeps the restrictions and reports the limitation; use a logged-in Claude Code agent for Refresh on those hosts. This does not change the configured observation provider.

For setup problems, consult [troubleshooting](docs/public/troubleshooting.mdx). Upstream authorship, Apache-2.0 terms and notices remain in [LICENSE](LICENSE) and [NOTICE](NOTICE).

## Working on this repository

Folder responsibilities are in the [repository guide](docs/marian/reference/repository-guide.md). Build, install, hosting and licensing rules are in [CLAUDE.md](CLAUDE.md), reached from [AGENTS.md](AGENTS.md). Local task tracking is described in [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).
