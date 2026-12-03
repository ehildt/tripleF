# @triplef/obsidian-api

A lean Node.js client for the Obsidian Local REST API plugin.

## Features

- Typed server-info, search, read, create, update, delete, and open operations.
- Bounded HTTP(S) transport with request deadlines, cancellation, and response-size limits.
- Per-request custom CA support for the plugin's self-signed certificate.
- Conditional writes using note revisions and non-overwriting creation.
- Vault-relative path validation and Markdown note-content construction.
- Structured, non-sensitive errors suitable for agent tools and health checks.

## Installation

```sh
pnpm add @triplef/obsidian-api
```

## Usage

Create an `ObsidianClient` with the effective connection configuration supplied by the consuming application. The package does not read environment variables or own provider configuration.

The client exposes `getServerInfo`, `search`, `read`, `create`, `update`, `delete`, and `open`. Each operation accepts an optional `AbortSignal`; mutation results include the exact vault path and operation-specific confirmation fields. New-note paths reject a basename that matches any destination folder segment case-insensitively; this creation rule does not prevent reading or updating existing legacy paths.

Both the package root and `@triplef/obsidian-api/obsidian-api` expose the same public API.

## Compatibility

The client targets the Obsidian Local REST API plugin. Consumers remain responsible for checking plugin and Obsidian desktop versions before enabling operations that require a specific API level.
