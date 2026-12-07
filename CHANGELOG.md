# Changelog

## 1.9.3

### Patch Changes

- f1cec1a: Use GitHub's reserved `Home.md` as the wiki landing page instead of the ordinary `index.md` page, update internal references, and document the landing-page convention. Implements #168.

## 1.9.2

### Patch Changes

- 118d0da: Use GitHub's reserved `Home.md` as the wiki landing page instead of the ordinary `index.md` page, update internal references, and document the landing-page convention. Implements #168.

## 1.9.1

### Patch Changes

- e8b9795: Restructure the wiki into progressive user and professional tracks with ZIP-first onboarding, optional Git cloning, task-oriented dashboard guides, and model-neutral local/Ollama Cloud setup. Document Memory requirements and scopes, official integration credential sources, minimal and detailed system variables, current API contracts, and verified runtime configuration while correcting stale technical and licensing claims. Implements #168.

## 1.9.0

### Minor Changes

- 88975c5: Preserve pinned conversations and validate persisted fields. Add dedicated Obsidian API and conversation workflows, normalize application environment and infrastructure configuration, and improve asynchronous Ollama and socket handling. Unify 16:9 video surfaces with sanitized titles, accessible controls, and reliable popout minimize/restore behavior.

## 1.8.1

### Patch Changes

- 5a7ab35: Switch all first-party code to the PolyForm Strict License 1.0.0. Noncommercial use remains permitted for individuals, companies, and other organizations, but modification, redistribution, and commercial use require separate permission from the copyright holder.

  Update package license metadata, license badges, project descriptions, and contribution guidance to match. Third-party dependencies remain subject to their original licenses. Versions previously released under MIT or AGPL terms remain available under those terms.

## 1.8.0

### Minor Changes

- d9c05b2: - Added judged-only memory writes, a strict five-tier memory taxonomy with matching dashboard navigation and constellation updates, and known-tag reuse during enrichment. Existing taxonomy data must be dropped and rebuilt.
  - Reworked dashboard chat, conversation history, toolbar, preprocessing, and settings surfaces into focused stores, composables, components, and helpers.
  - Migrated object storage to RustFS through the AWS S3 SDK, split monolithic app boundaries into focused services and helpers, and removed Playwright and browser automation.
  - Moved the detailed Kickoff instructions into the wiki Quick Start and linked the guide from the README.

## 1.6.0

### Minor Changes

- 36adb77: - CI/CD: consolidated the release workflow — removed the standalone `release.ci.yml` and deduplicated `ci.yml` / `non-release.ci.yml` (single root install + per-workspace verification).
  - `@triplef/config-factory`: exposed a root export so consumers can `import { ConfigFactoryModule } from '@triplef/config-factory'` instead of the repetitive `@triplef/config-factory/config-factory` subpath (existing subpaths kept for backward compatibility).

## 1.5.0

### Minor Changes

- 3368f54: - Onboarded the publishable packages at `packages/*`: `@triplef/helpers` (ex-`@ehildt/ckir-helpers`) and `@triplef/config-factory` (ex-`@ehildt/nestjs-config-factory`), both rebranded to the `@triplef` scope and released from this repo via `publish-helpers` / `publish-config-factory` pipelines using npm trusted publishing (OIDC + provenance, no long-lived npm tokens)
  - Converted to a single pnpm workspace: root `pnpm-workspace.yaml` declares `.` + `packages/*` + `apps/*`, one consolidated root lockfile replaces the per-app/package lockfiles, and the root package `@triplef/triplef` remains a changeset-versioned member
  - CI reworked for the workspace: `ci.yml` does one root `pnpm install --frozen-lockfile` and verifies each workspace with `pnpm --filter <pkg>` (lint, depcruise, lint:unused, build, test:cov), uploading per-package dist artifacts for the release jobs
  - Added `ncu-update.ci.yml` for scheduled dependency-update PRs covering `@triplef/helpers` and `@triplef/config-factory`
  - Package docs migrated into the root `.wiki/`: helpers in sections `5.*`, config-factory in `6.*`; the `RELEASE_CI` wiki sync now covers them
  - Apps (`@triplef/server`, `@triplef/memory`, `@triplef/dashboard`) renamed from the old `@triplef.io/*` scheme and updated to depend on / import the published `@triplef/helpers` and `@triplef/config-factory`
  - Root changeset flow aligned with the workspace: `baseBranch` moved to `main`, stale `server/`/`dashboard/` changelog links fixed
- fc782ce: - Server: new `stock-data` module — provider-agnostic end-of-day market history cached in Postgres (`StockMarketBar` + `StockMarketHistoryRange` coverage ledger), gap backfill from the configured provider (EODHD), locally computed technical indicators (SMA, EMA, RSI, MACD, ATR, ADX, Bollinger Bands, Stochastic), and REST endpoints `GET /api/v1/stock-data/history` + `GET /api/v1/stock-data/coverage`
  - Server: EODHD tool family added to the AI SDK tool set — `quote`, `search`, `history`, `intraday`, `news`, `fundamentals`, `technical` — with a fallback input builder and chart-streaming wrappers in the execute step; stock-market intents get a dedicated note in the execute prompt
  - Server: harness templates rebuilt as snippet-composed presets — `news`, `article`, and `evaluation` are now composed from reusable snippets (`snippets/`) with per-preset schemas and validators (`create-snippet-validator.helper`), replacing the rigid per-template instructions/schemas
  - Server: harness media pipeline extended — article/places/reviews/shop-offers extraction from tool results, image fingerprinting + dedupe, download-and-ingest helpers, shown-media recording, and URL-trust helpers (canonical video id, embeddable video, trusted image/URL, domain matching)
  - Server: provider overrides gain a `layouts` config surface; API-key override handling, secrets encryption/decryption, and retry-with-backoff extracted into tested helpers
  - Server: model warm-up service (`model-warmup.service`) exposed via `POST /api/v1/harness/warm`; tool-selection refinements; persistence services (conversation, config, playlist, shown-media) refactored with typed helper surfaces
  - Dashboard: **custom scroll experience** — the exchange list now supports two scroll modes, switchable per conversation from Settings (chat-navigation section) and persisted in localStorage: `carousel` (a vertical carousel of full-height sections that snap and crossfade via `useVerticalCarousel`/`useCarouselBlend`) and `native` (continuous scroll via `useNativeScroll`). New `ScrollableExchangeList`, `CarouselSection`, `ChatMainColumn`, `ExchangeEmptyState`, and `NoConversationPanel` components; auto-scroll/pin behavior releases once the first response content arrives
  - Dashboard: media priority setting (images vs videos) with per-conversation scroll-mode overrides; temporary-conversation retention configurable in Settings (default 7 days)
  - Dashboard: stock-market responses now render with a new D3 chart suite — `D3UnifiedStockChart` (OHLC/heatmap/HLC-area with tooltips, zoom, range controls) and `D3StackedAreaChart` — replacing `lightweight-charts`/`fancy-canvas` (deps removed, `d3-*` added)
  - Dashboard: gallery carousel — scroll-snap track with prev/next controls, active-index tracking, and header; `AssistantCarousel` + `CarouselContent`/`CarouselHeader` components
  - Dashboard: conversation store reworked — temporary conversations persisted to localStorage with retention expiry, last-active conversation restored across reloads, helpers reorganized under `stores/helpers/conversation|socket`
  - Dashboard: i18n locale files now validated against a shared Zod schema (`locale-schema.ts`) with auto-discovery registry; locale bundles regenerated
  - Dashboard: Settings search-engines section split into per-provider sections (Serper, Bright Data, EODHD) with capability rows; layouts, interface, system, and chat-navigation sections added; provider section composables extracted
  - Dashboard: assistant-response media helpers reorganized into `media/`, `sources/`, `state/`, `text/`, `ui/` subfolders; conversation header consolidated (context-usage indicator, header actions, and title editor folded into `ChatConversationHeader`)
  - Dashboard: prompt action bar logic extracted into `use-chat-prompt-action-bar`; debug filters and header-menu composables extracted; new toolbar menus (new-conversation, stream-settings, subscribed-events, capabilities row) and shared `MediaImageCard`; Storybook stories pruned for removed components
  - Dependency upgrades: NestJS 11.2.1, AI SDK 7.0.66, `@ai-sdk/mcp` 2.0.32, Storybook 10.5.8, typescript-eslint 8.67, vue-tsc 3.3.10, and related tooling; lockfiles regenerated

tripleF is a pnpm monorepo. Releases are managed with [Changesets](https://github.com/changesets/changesets).

- **Server** — see [`apps/server/CHANGELOG.md`](apps/server/CHANGELOG.md)
- **Memory** — see [`apps/memory/CHANGELOG.md`](apps/memory/CHANGELOG.md)
- **Dashboard** — see [`apps/dashboard/CHANGELOG.md`](apps/dashboard/CHANGELOG.md)
- **Helpers** — see [`packages/helpers/CHANGELOG.md`](packages/helpers/CHANGELOG.md)

## Unreleased

See the pending changesets in [`.changeset/`](.changeset/).
