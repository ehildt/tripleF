<div align="center">

# @triplef/agent

The tripleF (3F) agent domain — structured-output schemas, prompt builders, and model tools shared across the apps.

`This library is **ESM-only** and does not support CommonJS.`  
`Your project must use ES modules.`

</div>

<br>

<!-- DEPBADGE:START -->
<div align="center">



# StatusBadges

![github](https://img.shields.io/github/release/ehildt/tripleF?labelColor=333&style=for-the-badge&cacheSeconds=3600&color=b16425&logo=github&logoColor=b16425&logoWidth=40&branch=main)
![github](https://img.shields.io/github/stars/ehildt/tripleF?labelColor=333&style=for-the-badge&cacheSeconds=3600&color=b16425&logo=github&logoColor=b16425&logoWidth=40&branch=main)
![github](https://img.shields.io/github/license/ehildt/tripleF?labelColor=333&style=for-the-badge&cacheSeconds=3600&color=b16425&logo=github&logoColor=b16425&logoWidth=40&branch=main)

</div>

<br>

<div align="center">



# Dependencies

[![@mozilla/readability](https://img.shields.io/badge/_mozilla_readability-v0.6.0-bd28bb.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=bd28bb&logoWidth=40&style=for-the-badge)](https://github.com/mozilla/readability)
[![@triplef/helpers](https://img.shields.io/badge/_triplef_helpers-v1.6.4-1bda2e.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=1bda2e&logoWidth=40&style=for-the-badge)](https://github.com/ehildt/tripleF)
[![linkedom](https://img.shields.io/badge/linkedom-v0.18.15-9c23be.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=9c23be&logoWidth=40&style=for-the-badge)](https://github.com/WebReflection/linkedom)
[![turndown](https://img.shields.io/badge/turndown-v7.2.5-ad7b1f.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=ad7b1f&logoWidth=40&style=for-the-badge)](https://github.com/mixmark-io/turndown)

</div>

<br>

<div align="center">



# DevDependencies

![@changesets/cli](https://img.shields.io/badge/_changesets_cli-v3.1.0-82ba21.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=82ba21&logoWidth=40&style=flat-square)
![@eslint/js](https://img.shields.io/badge/_eslint_js-v10.0.1-7a23a9.svg?labelColor=333&cacheSeconds=3600&logo=eslint&logoColor=7a23a9&logoWidth=40&style=flat-square)
![@types/eslint](https://img.shields.io/badge/_types_eslint-v9.6.1-d936d0.svg?labelColor=333&cacheSeconds=3600&logo=eslint&logoColor=d936d0&logoWidth=40&style=flat-square)
![@types/node](https://img.shields.io/badge/_types_node-v26.6.12-d51a33.svg?labelColor=333&cacheSeconds=3600&logo=node&logoColor=d51a33&logoWidth=40&style=flat-square)
![@types/turndown](https://img.shields.io/badge/_types_turndown-v5.0.6-1ac76d.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=1ac76d&logoWidth=40&style=flat-square)
![@vitest/coverage-v8](https://img.shields.io/badge/_vitest_coverage_v8-5.1.2-92d435.svg?labelColor=333&cacheSeconds=3600&logo=vitest&logoColor=92d435&logoWidth=40&style=flat-square)
![depcheck](https://img.shields.io/badge/depcheck-v1.4.7-28a95e.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=28a95e&logoWidth=40&style=flat-square)
![dependency-cruiser](https://img.shields.io/badge/dependency_cruiser-v18.9.1-c22431.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=c22431&logoWidth=40&style=flat-square)
![eslint](https://img.shields.io/badge/eslint-v10.16.0-3f2ab7.svg?labelColor=333&cacheSeconds=3600&logo=eslint&logoColor=3f2ab7&logoWidth=40&style=flat-square)
![eslint-config-prettier](https://img.shields.io/badge/eslint_config_prettier-v10.2.0-c4921c.svg?labelColor=333&cacheSeconds=3600&logo=prettier&logoColor=c4921c&logoWidth=40&style=flat-square)
![eslint-plugin-prettier](https://img.shields.io/badge/eslint_plugin_prettier-v5.5.7-d19d2e.svg?labelColor=333&cacheSeconds=3600&logo=prettier&logoColor=d19d2e&logoWidth=40&style=flat-square)
![eslint-plugin-simple-import-sort](https://img.shields.io/badge/eslint_plugin_simple_import_sort-v14.0.0-39d025.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=39d025&logoWidth=40&style=flat-square)
![eslint-plugin-sonarjs](https://img.shields.io/badge/eslint_plugin_sonarjs-v4.2.3-ca216a.svg?labelColor=333&cacheSeconds=3600&logo=sonar&logoColor=ca216a&logoWidth=40&style=flat-square)
![globals](https://img.shields.io/badge/globals-v17.15.0-2570b1.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=2570b1&logoWidth=40&style=flat-square)
![husky](https://img.shields.io/badge/husky-v9.1.7-2e81b8.svg?labelColor=333&cacheSeconds=3600&logo=husky&logoColor=2e81b8&logoWidth=40&style=flat-square)
![jiti](https://img.shields.io/badge/jiti-v2.7.0-2ab746.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=2ab746&logoWidth=40&style=flat-square)
![lint-staged](https://img.shields.io/badge/lint_staged-v17.7.0-dfba26.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=dfba26&logoWidth=40&style=flat-square)
![npm-check-updates](https://img.shields.io/badge/npm_check_updates-v23.1.1-1ec23c.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=1ec23c&logoWidth=40&style=flat-square)
![prettier](https://img.shields.io/badge/prettier-v3.10.2-48bd28.svg?labelColor=333&cacheSeconds=3600&logo=prettier&logoColor=48bd28&logoWidth=40&style=flat-square)
![rimraf](https://img.shields.io/badge/rimraf-v6.1.4-24a85b.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=24a85b&logoWidth=40&style=flat-square)
![ts-unused-exports](https://img.shields.io/badge/ts_unused_exports-v11.0.1-5e26c0.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=5e26c0&logoWidth=40&style=flat-square)
![tsup](https://img.shields.io/badge/tsup-v9.0.0-472cce.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=472cce&logoWidth=40&style=flat-square)
![typescript](https://img.shields.io/badge/typescript-v6.0.3-4c2eb8.svg?labelColor=333&cacheSeconds=3600&logo=typescript&logoColor=4c2eb8&logoWidth=40&style=flat-square)
![typescript-eslint](https://img.shields.io/badge/typescript_eslint-v8.75.0-dc2e59.svg?labelColor=333&cacheSeconds=3600&logo=eslint&logoColor=dc2e59&logoWidth=40&style=flat-square)
![vitest](https://img.shields.io/badge/vitest-v5.1.2-80c026.svg?labelColor=333&cacheSeconds=3600&logo=vitest&logoColor=80c026&logoWidth=40&style=flat-square)

</div>

<br>

<div align="center">



# PeerDependencies

[![ai](https://img.shields.io/badge/ai-v7.1.4-1d30af.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=1d30af&logoWidth=40&style=flat)](https://github.com/vercel/ai)
[![zod](https://img.shields.io/badge/zod-v4.6.7-1eabb3.svg?labelColor=333&cacheSeconds=3600&logo=npm&logoColor=1eabb3&logoWidth=40&style=flat)](https://github.com/colinhacks/zod)

</div>
<!-- DEPBADGE:END -->

## Subpath exports

- `@triplef/agent/schemas` — Zod schemas and `z.infer` types for intent classification, bounded domain execution plans with optional exact-version task inputs, versioned domain data/output events, typed built-in domain results, Assistant composition, serializable Vision work, response templates, and memory extraction/consolidation/profile, plus URL-trust and Zod-shape helpers (`formatZodShape`, `deriveSchemaKeys`) and the `EncyclopediaSelectInput`/`EncyclopediaSelectResult` retrieval-selection contract. Classifier intents use `executionPlan` as the only representation of additional domain work; internal tool selection belongs to domain workers.
- `@triplef/agent/prompts` — harness and memory prompt builders, domain-scoped worker prompts with explicit tasks/tool lists, classifier-safe domain capability descriptions and decomposition rules, the snippet system, and `buildStructuredPrompt` (renders a schema's JSON shape into a prompt template).
- `@triplef/agent/tools` — search/tool factories (Serper, Bright Data, YouTube, web-fetch, image-variants, memory) with a decoupled `ToolDependencies` contract. Memory recall and encyclopedia tools retain structured raw results for typed domain workers and use `toModelOutput` for model-facing prose.

## Usage

```ts
import { intentSchema } from '@triplef/agent/schemas';
import { buildStructuredPrompt } from '@triplef/agent/prompts';
import { createSerperWebSearch } from '@triplef/agent/tools';
```

`ai` and `zod` are peer dependencies; `ai` is optional (only the `/tools` subpath needs it).

<br>

<div align="center">

[E-MAIL](mailto:eugen.hildt@gmail.com) &nbsp;—&nbsp; [WIKI](https://github.com/ehildt/tripleF/wiki) &nbsp;—&nbsp; [ISSUES](https://github.com/ehildt/tripleF/issues) &nbsp;—&nbsp; [DONATE](https://github.com/sponsors/ehildt)

</div>
<br>
