# 2. Dashboard Overview

The tripleF dashboard is a **Vue 3** single-page workbench. It owns the browser workspace, steers chat requests, renders structured responses, manages persistent session data, and talks directly to both the server and Memory APIs.

- **Stack:** Vue 3 Composition API, Vite 8, Pinia 4, TanStack Query, Tailwind CSS v4, VueUse, Headless UI, Lucide icons, socket.io-client, vue-router, vue-i18n, markdown-it + DOMPurify, D3 stock charts, and d3-force-3d Memory constellations.
- **Entry:** `apps/dashboard/src/main.ts` → `App.vue`.
- **Development URL:** `http://localhost:5173/dashboard/`.
- **API proxies:** Vite maps `/api` and `/socket.io` to the server and `/memory-api` to Memory. Production nginx owns the equivalent same-origin routes.

## Routes and default visibility

`src/router/router.ts` defines:

| Route                 | Area                                                                     | Default              |
| --------------------- | ------------------------------------------------------------------------ | -------------------- |
| `/chat`               | Main conversation workbench                                              | Visible              |
| `/memory/:drill(.*)*` | Five Memory areas and taxonomy drill-down URLs                           | Visible              |
| `/dlq`                | Failed background-job inspection and recovery                            | Visible              |
| `/debug`              | API/socket diagnostics                                                   | Hidden until enabled |
| `/settings`           | Interface, integrations, Memory, system, layouts, widgets, preprocessing | Visible              |

`/` redirects to `/chat`. Chat and Memory stay mounted through `KeepAlive`; the Memory taxonomy drill uses route path segments without remounting the whole Memory component for each breadcrumb step. Sockets controls are separate from the Debug route and are also opt-in.

## Component areas

| Area              | Path (`src/components/`) | Responsibility                                                                                                                             |
| ----------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Chat**          | `chat/`                  | Model/conversation menus, prompt controls, attachments, exchanges, structured responses, history, files, video playlist, and media player. |
| **Memory**        | `memory/`                | Partition, Cognition, Encyclopedia, Synopsis, and Taxonomy; constellation controls, separate armed wipes, and taxonomy editing.            |
| **DLQ**           | `dlq/`                   | Failed-job list/detail, filtering, read state, payload editing, retry/reinstate, archive, and delete actions.                              |
| **Settings**      | `settings/`              | Provider drawers, system connections, Memory overrides, interface/navigation, layouts, widgets, and preprocessing.                         |
| **Preprocessing** | `pproc/`                 | Image tools/preview panel hosted by Settings → Preprocessing, not a separate router page.                                                  |
| **App shell**     | `app/`                   | Tab menu, footer, active route/navigation, model catalog, theme/language, and global event wiring.                                         |
| **Widgets**       | `widgets/`               | Floating player/playlist, previews, popout, and toast surfaces.                                                                            |

Regular-user navigation for these areas is in [Using chat](0.4-using-chat), [Memory](0.8-memory), and [Customize the dashboard](0.9-customize-dashboard).

## Session and model behavior

- A browser-held persistent session identity scopes persistent conversations, playlists, and configuration. It is not authentication or automatic cross-device synchronization.
- Temporary conversations use browser-local state and retention timestamps; uploaded objects remain server-side storage concerns.
- The server model catalog comes from `GET /api/v1/harness/models`; Memory has its independent `GET /api/v1/ollama-models` catalog on the Memory app.
- Model metadata drives capability controls, thinking choices, and context options. Switching models can clear image selection when vision support disappears.
- Server and Memory persist independent Ollama host/key/warm-up settings. Local warm-up is best-effort; cloud models are skipped.
- Playlists are session-global, not conversation-scoped, and load once at application startup before optimistic server-backed mutations.

## Boot and live events

`App.vue` currently coordinates:

1. Theme initialization and server model-catalog fetch.
2. Conversation bootstrap and persistent playlist loading.
3. Preprocessing-settings synchronization.
4. Socket connection with harness/debug callbacks.
5. Attachment lifecycle and conversation-bookmark watchers.
6. Event-driven DLQ badge updates through `useDlqLiveEvents`.
7. Global toast, preview, floating-player, and floating-playlist surfaces.

DLQ changes are broadcast through socket events; the old “poll the counter every 30 seconds” description no longer applies.

## Internationalisation and theming

- Typed locale catalogs live under `src/i18n/locales/`; English and German are currently registered.
- Locale resources load on demand and selection is applied without a reload.
- The footer owns language and theme controls.
- Dark, Light, and Retro themes use the shared token system documented in [Theming](2.3-theming).

## Environment

| Variable                   | Meaning                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| `VITE_API_URL`             | Browser-visible server REST base; empty/same-origin configurations use the proxy path.      |
| `VITE_SOCKET_URL`          | Browser-visible Socket.IO server origin; empty/unset uses the page origin and `/socket.io`. |
| `VITE_PROXY_TARGET`        | Development-only Vite proxy target for server REST and Socket.IO.                           |
| `VITE_MEMORY_API_URL`      | Browser-visible Memory REST base; same-origin use rewrites to `/memory-api`.                |
| `VITE_MEMORY_PROXY_TARGET` | Development-only Vite proxy target for Memory.                                              |

Vite statically embeds browser-facing `VITE_*` values in production builds. They are public and must never contain provider or Ollama credentials.

See [Networking & remote access](2.4-networking) before exposing the dashboard through LAN/Pinggy, changing proxy targets, or running dashboard, server, and Memory on different machines. It covers same-origin defaults, direct cross-origin CORS, server-to-Memory routing, and production build constraints.

## Related pages

- [Architecture](2.1-architecture)
- [Chat internals](2.2-chat)
- [Theming](2.3-theming)
- [Networking & remote access](2.4-networking)
- [Server REST API](1.1-rest)
- [Memory app](1.7-memory-app)
