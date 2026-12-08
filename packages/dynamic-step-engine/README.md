# @triplef/dynamic-step-engine

A generic NestJS dynamic step engine with isolated core/domain registries and request-local, dependency-aware execution.

## Features

- Caller-defined step, domain, role, and execution-context types.
- Separate core and domain registration maps with explicit step ownership.
- Isolated request snapshots for registration records, maps, routes, and dependency arrays.
- Sequential execution of idle steps whose dependencies are done or skipped.
- Registration-level activation predicates and terminal skipped states.
- Cooperative cancellation through an `AbortSignal` without failure reporting.
- Original failure propagation without library-owned logging.
- A NestJS dynamic module for applications that use the provided services directly.

## Installation

```sh
pnpm add @triplef/dynamic-step-engine @nestjs/common
```

## NestJS integration

`DynamicStepEngineModule.register` provides `StepRegistryService` and `StepEngineService` through one shared optionless registration. Applications bind their IDs, roles, terminal reasons, and context once through `StepExecutionContract`; the registry and every registration derive their public types from that contract. The engine accepts any `StepRegistryReader` and infers the same contract without repeating its type arguments. Application adapters can compose the registry and engine instead of extending concrete library classes.

Register core and domain steps with `StepRegistryService.addStep`. Each registration contains a caller-defined ID, asynchronous handler, optional dependencies, domain, role, and activation predicate. The application catalog is populated during Nest lifecycle initialization; each execution receives an isolated snapshot containing core plus only the activated domains.

`StepEngineService.run` synchronizes the supplied `StepExecutionContext`, executes runnable steps sequentially, and updates every step's `StepState`. Skipped dependencies permit dependent work to proceed. A failed step stores the original thrown value, marks the context done with the `error` reason, and rethrows that exact value without library logging. A request with no runnable step likewise becomes terminal and throws. The consuming application owns logging, user-facing error translation, and terminal transport behavior. An aborted handler marks the step cancelled and sets the `cancelled` reason without recording or throwing an error.

Both the package root and `@triplef/dynamic-step-engine/dynamic-step-engine` expose the same public API.

## Scope

The package is a request-local execution primitive. It does not provide a queue, scheduler, concurrency pool, persistence, durable joins, or distributed coordination.
