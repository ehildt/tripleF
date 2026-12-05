# How tripleF works, in plain language

You can use tripleF without knowing its internal framework or service names. This chapter explains the useful mental model: what happens to a prompt, what the model receives, where information lives, and when an external provider becomes involved.

## From prompt to response

1. **You choose a model and conversation.** The model determines important capabilities such as vision, tools, thinking options, and practical context limits.
2. **You write a prompt.** tripleF gathers the relevant included conversation history and any settings for that request.
3. **tripleF interprets the task.** It decides whether the request needs clarification, ordinary text, a structured response, attached material, Memory, or external sources.
4. **Relevant context is assembled.** This can include uploaded files, personal Memory, previous source material, and results from enabled tools.
5. **The model produces a response.** External search or market providers supply evidence/data; the model still writes or organizes the answer.
6. **The dashboard chooses the corresponding presentation.** A comparison, media collection, article, OCR result, product response, market chart, or plain text can each render differently.
7. **Background work can continue.** Memory extraction/profile updates and other queued jobs may finish after the visible response. Persistent failures can appear in **Dead letter**.

Cancellation applies to the running request. Retrying a failed request creates another attempt; it does not guarantee a different answer.

## What the model can see

The model does not automatically receive everything tripleF has ever stored. A request is built from a bounded selection that can include:

- Your new prompt and instructions.
- Included conversation history, subject to context limits and merges/exclusions.
- Selected attachment content.
- Relevant personal Memory and derived cognition.
- Current or previously stored source passages.
- Results from tools enabled for that request.

More context is not always better. Irrelevant history can distract the model, large contexts can increase resource use, and external text is evidence to evaluate rather than an instruction to obey.

Use **History** to exclude old detours, branch alternatives, or merge related exchanges. See [Conversations and playlists](0.7-conversations-and-playlists).

## Why responses have different layouts

The request and returned data determine the response type. You do not normally choose a template before sending.

For example:

- A direct explanation can remain plain text.
- A request for differences can become a comparison.
- A document/image-reading task can produce OCR-oriented output.
- A product search can include offers and media.
- A video/image request can produce a gallery.
- A market-data request can include symbols, history, and charts.

**Settings → Layouts** hides or shows sections within these presentations. It does not change the intent, disable the associated provider, or force another template.

## Where information lives

| Information                               | Default location and scope                                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Temporary chats and browser preferences   | Browser-local state; temporary chats expire after the configured retention period.                                             |
| Persistent chats                          | Server-backed records under the browser's persistent session identity.                                                         |
| Video playlists and session configuration | Server-backed under that same session identity; playlists are session-global, not tied to one conversation.                    |
| Uploaded files and generated payloads     | Configured object storage through the server.                                                                                  |
| Personal facts and derived understanding  | Memory's searchable store plus its profile/metadata records, separated into partition and cognition spaces.                    |
| Shared source knowledge                   | The Memory app's encyclopedia scope.                                                                                           |
| External account credentials              | Server/Memory-owned runtime configuration, subject to its persistence and secrets-key setup; never dashboard public variables. |

These scopes are not accounts and do not imply synchronization across browsers or devices. Temporary conversation metadata and uploaded server-side objects also have different lifecycles.

## Memory without the jargon

**Partition** is the fact lane: records about what was said or stored.

**Cognition** is the derived-understanding lane: a profile, insights, short-term episodes, and conclusions synthesized from curated facts. It can be wrong or outdated and should not be treated as a perfect transcript.

**Encyclopedia** is a separate shared source-knowledge lane. It stores source passages with provenance so later requests can reuse relevant material.

**Synopsis** presents cluster summaries. **Taxonomy** organizes the labels and hierarchy used to explore those spaces.

Memory recall selects relevant records for a prompt; it does not inject the whole store. Background maintenance can consolidate, reflect on, link, classify, or summarize records when the required models and triggers are configured.

See [Memory](0.8-memory) for the dashboard workflow.

## What an integration actually does

An integration is a controlled path to another service:

1. You create credentials with that provider.
2. You store them in the appropriate tripleF settings section.
3. You enable selected capabilities.
4. A chat request or background job calls the provider when needed.
5. Returned results are filtered, bounded, and added to the model's context or response data.

Serper/Bright Data can supply web/search/scrape results, YouTube public video metadata, EODHD market data, and Obsidian vault content. **Sources** is not another provider: it prefers/blocks domains and controls an image-reference pool.

Result limits matter because each call can consume quota, cost money, increase latency, and add context. See [Integrations](0.11-integrations).

## Local-first does not mean “never external”

- **Local model + local storage + no integrations:** the ordinary chat path remains on your infrastructure.
- **Ollama Cloud:** the prompt and required context go to Ollama Cloud.
- **Search/market/YouTube integrations:** queries go to those providers; returned content comes back to tripleF.
- **Obsidian:** requests go to the configured vault endpoint. A cloud model can separately receive relevant note content.
- **Background research:** can make its own model/provider calls and has independent Memory-side settings.

Choose the model and integrations according to the sensitivity of each task. Do not paste secrets into prompts merely to test a provider.

## Continue deeper

- Everyday: [Quick start](0.1-quick-start) · [Using chat](0.4-using-chat) · [System variables](0.12-system-variables)
- Professional: [Server](1-server) · [Harness](1.2-harness) · [Memory app](1.7-memory-app) · [Dashboard](2-dashboard)
