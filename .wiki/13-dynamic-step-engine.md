# 13. Dynamic Step Engine: @triplef/dynamic-step-engine

`@triplef/dynamic-step-engine` is the published NestJS library for generic, request-local, dependency-aware step execution. Current major: **2.0.0**. It was extracted from the harness during #173 without transferring application-specific assistants, domains, roles, context, logging, or error messages into the library.

## Ownership boundary

The engine owns:

- A core registry plus separately activated domain registries.
- Isolated request snapshots with cloned maps, registration records, ownership routes, and dependency arrays.
- Sequential selection of the first idle step whose dependencies are done or skipped.
- Predicate-based activation through registration-level `when(ctx)` rules.
- Request-local lifecycle state and terminal cancellation/error propagation.

The engine deliberately does **not** own:

- Domain definitions, model routing, worker prompts, or tool selection.
- BullMQ jobs, durable state, scheduling, polling, Promise pools, or dependency joins across jobs.
- Harness context, provider-aware messages, user-facing errors, or application logging.
- Serialization of mutable application contexts.

Those responsibilities stay with the consuming application or the future Phase 2 infrastructure.

## Public contracts

| API                                           | Purpose                                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `StepExecutionContract`                       | Bind an application's step IDs, domain IDs, worker roles, custom terminal reasons, and context once at its boundary.           |
| `StepRegistryService`                         | Register handlers, dependencies, domain/role metadata, and activation predicates; materialize isolated request snapshots.      |
| `StepRegistryReader` / `StepRegistrySnapshot` | Structural contracts consumed by the engine. Applications can compose adapters instead of inheriting concrete library classes. |
| `StepEngineService`                           | Run the request loop, inspect terminal state, select the next runnable step, or execute one selected step.                     |
| `DynamicStepEngineModule.register()`          | Optionless, memoized Nest registration for applications that use the library providers directly.                               |

Registration input contains an ID, handler, optional dependencies, optional domain/role metadata, and an optional activation predicate. Ambiguous cross-registry IDs and unknown domain activation fail explicitly.

## State and terminal behavior

Each tracked step has one lifecycle state: `idle`, `running`, `done`, `skipped`, `cancelled`, or `error`.

- `skipped` is terminal and permits dependent steps without executing the skipped handler.
- `cancelled` is terminal and distinct from successful completion.
- `error` preserves the exact thrown value as `unknown` and rethrows that same value unchanged.
- A request with no runnable step becomes terminal and throws instead of silently stalling.
- Cancellation records terminal state without converting normal cancellation into an error.

The library contains **no logger port and emits no logs**. The application catches failures at its own boundary, records original diagnostics, and performs any provider-aware or user-facing translation.

## Harness composition

The server binds `HarnessStepContract` once, then owns its adapters:

- `HarnessStepRegistryService` delegates registration and snapshot creation to a composed generic registry.
- `HarnessStepEngineService` delegates execution to a composed generic engine and retains harness-owned logging/error translation.

Neither adapter extends a library class. Application domain IDs such as `assistant` or future `mcp-<slug>` values remain outside the reusable package.

## Relationship to #173 phases

Milestone 0 uses the engine for the accepted Assistant-only request plan. Phase 1 adds application-owned domain contracts, compilation, and workers without turning the library into a domain registry. Phase 2 adds durable, event-driven BullMQ execution around these contracts; the request-local engine itself does not become a distributed scheduler.

Related: [Harness](1.2-harness), [Agent schemas](12.1-schemas), and [BullMQ](1.3-bullmq).
