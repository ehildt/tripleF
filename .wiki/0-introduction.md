# Welcome to tripleF

tripleF is a local-first AI workbench for chatting with Ollama models, working with files, searching the web, managing conversations, and building a memory of useful context. You can run models on your own computer, use Ollama Cloud, or combine the two.

The application is source-available under **PolyForm Strict 1.0.0**, not MIT-licensed. See [LICENSE](../LICENSE) for the permitted uses and separate-permission requirements.

## Start here

You do not need to understand the server, databases, queues, or internal APIs to use tripleF.

1. **[Install and open tripleF](0.1-quick-start)** — the shortest local setup, including the model needed by Memory.
2. **[Send your first messages](0.4-using-chat)** — choose a model, create a chat, and understand the response.
3. **[Add optional integrations](0.11-integrations)** — only when you want web search, YouTube, market data, or Obsidian.

Local chat does not require a tripleF account. Ollama Cloud and other optional providers have their own accounts, credentials, and possible charges.

## Everyday guides

| Guide                                                          | Use it when you want to…                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [Quick start](0.1-quick-start)                                 | Install tripleF and reach the first response.                                   |
| [Using chat](0.4-using-chat)                                   | Write prompts, control sources, and work with responses.                        |
| [Files and attachments](0.5-files-and-attachments)             | Add images, PDFs, and documents to a conversation.                              |
| [Models](0.6-models)                                           | Choose local or cloud models and understand their capabilities.                 |
| [Conversations and playlists](0.7-conversations-and-playlists) | Manage chats, history, branches, and video playlists.                           |
| [Memory](0.8-memory)                                           | Understand what tripleF remembers and inspect or clear it.                      |
| [Customize the dashboard](0.9-customize-dashboard)             | Change appearance, navigation, response sections, and widgets.                  |
| [Troubleshooting](0.10-troubleshooting)                        | Fix common setup, model, attachment, search, and memory problems.               |
| [Integrations](0.11-integrations)                              | Understand and configure optional external services.                            |
| [System variables](0.12-system-variables)                      | Learn the small set of settings worth knowing before opening advanced controls. |

## Optional background

[How tripleF works, in plain language](4-business-logic) explains a request from prompt to response, where information is stored, and when an external provider is involved. It is useful, but not required reading.

For a technical tour instead, start with [Professional documentation](index#professional-documentation).

## Privacy in one paragraph

“Local-first” describes where tripleF runs, not a promise that nothing ever leaves your computer. Local models and local storage keep their processing local. A cloud model receives the prompt and context needed for that request. Search, market-data, YouTube, and Obsidian integrations contact their respective services when used. Choose models and integrations according to the sensitivity of the material.
