# tripleF documentation

Choose the track that matches what you want to do. Regular users do not need to read the professional architecture pages.

## Start here

1. [Welcome to tripleF](0-introduction) — what the workbench does and what “local-first” means.
2. [Quick start](0.1-quick-start) — install the full default stack and reach the first response.
3. [Using chat](0.4-using-chat) — the everyday prompt/response workflow.
4. [Troubleshooting](0.10-troubleshooting) — practical checks when something does not work.

[Docker Compose](0.2-docker) is the next page when you need development/production topology, image targets, or operational commands.

## Using tripleF

- [Files and attachments](0.5-files-and-attachments)
- [Models: local, cloud, capabilities, and Memory roles](0.6-models)
- [Conversations, history, branches, merges, and video playlists](0.7-conversations-and-playlists)
- [Memory: partition, cognition, encyclopedia, synopsis, and taxonomy](0.8-memory)
- [Customize the dashboard](0.9-customize-dashboard)

## Optional integrations

Start with [How integrations work](0.11-integrations), then open only the provider you need:

- [Serper](1.10-serper)
- [Bright Data](1.11-bright-data)
- [YouTube](1.12-youtube)
- [EODHD](1.13-eodhd)
- [Obsidian](1.9-obsidian)
- [Sources policy](1.14-sources)

Ollama Cloud credentials and connection setup are covered in [Models](0.6-models#create-an-ollama-cloud-api-key).

## Settings and concepts

- [System variables: the useful small set](0.12-system-variables)
- [Memory system variables: detailed reference](1.15-memory-system-variables)
- [How tripleF works, in plain language](4-business-logic)

## Professional documentation

### Applications and runtime

| Area      | Pages                                                                                                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server    | [Overview](1-server) · [REST API](1.1-rest) · [Harness](1.2-harness) · [BullMQ](1.3-bullmq) · [Socket.IO](1.4-socketio) · [Data & storage](1.5-data)                                                                |
| Memory    | [Memory & cognition](1.6-memory-cognition) · [Memory app and current API registry](1.7-memory-app) · [Runtime configuration](1.8-runtime-configuration) · [System-variable reference](1.15-memory-system-variables) |
| Dashboard | [Overview](2-dashboard) · [Architecture](2.1-architecture) · [Chat internals](2.2-chat) · [Theming](2.3-theming) · [Networking & remote access](2.4-networking)                                                     |

The integration guides above contain the regular-user setup flow. Server/provider environment ownership remains in [Runtime configuration](1.8-runtime-configuration).

### Published libraries

| Package                        | Pages                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@triplef/helpers`             | [Overview](5-helpers) · [Bootstrap](5.1-bootstrap) · [Environment variables](5.2-environment-variables) · [Find up](5.3-find-up) · [Hash payload](5.4-hash-payload) · [Buffer detection](5.5-is-buffer-or-serialized) · [Object I/O](5.6-object-io) · [Text to lines](5.7-text-to-lines) · [Quick start](5.8-quick-start) · [Retry with backoff](5.9-retry-with-backoff) · [Parse LLM JSON](5.10-parse-llm-json) · [Limit text](5.11-limit-text) · [Mask API key](5.12-mask-api-key) · [Encrypt secret](5.13-encrypt-secret) · [Key fingerprint](5.14-key-fingerprint) |
| `@triplef/config-factory`      | [Overview](6-config-factory) · [Config factory](6.1-config-factory) · [Cache return value](6.2-cache-return-value) · [Validate return value](6.3-validate-return-value) · [Quick start](6.4-quick-start)                                                                                                                                                                                                                                                                                                                                                               |
| `@triplef/core-logger`         | [Overview](7-core-logger) · [Service](7.1-core-logger-service) · [Module](7.2-core-logger-module) · [Schema](7.3-core-logger-schema) · [Quick start](7.4-quick-start)                                                                                                                                                                                                                                                                                                                                                                                                  |
| `@triplef/bullmq`              | [Overview](8-bullmq) · [Module](8.1-bullmq-module) · [Config schema](8.2-bullmq-config-schema) · [Quick start](8.3-quick-start)                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `@triplef/bullmq-logger`       | [Overview](9-bullmq-logger) · [Service](9.1-bullmq-logger-service) · [Module](9.2-bullmq-logger-module) · [Schema](9.3-bullmq-logger-schema) · [Quick start](9.4-quick-start)                                                                                                                                                                                                                                                                                                                                                                                          |
| `@triplef/socketio`            | [Overview](10-socketio) · [Module](10.1-socket-io-module) · [Service](10.2-socket-io-service) · [Schema](10.3-socket-io-schema) · [Quick start](10.4-quick-start)                                                                                                                                                                                                                                                                                                                                                                                                      |
| `@triplef/ai-sdk`              | [Overview](11-ai-sdk) · [Module](11.1-ai-sdk-module) · [Service](11.2-ai-sdk-service) · [Schema](11.3-ai-sdk-schema) · [Quick start](11.4-quick-start)                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `@triplef/agent`               | [Overview](12-agent) · [Schemas](12.1-schemas) · [Prompts](12.2-prompts) · [Tools](12.3-tools) · [Quick start](12.4-quick-start)                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `@triplef/dynamic-step-engine` | [Overview](13-dynamic-step-engine) — generic request-local registries and sequential step execution, with application-owned domains, logging, and failure translation                                                                                                                                                                                                                                                                                                                                                                                                  |

### Project practices

- [AI-assisted development](3-ai-assisted-development)
- [Market positioning](3.1-market-positioning)
- [Documentation conventions and dependency badges](0.3-documentation)
