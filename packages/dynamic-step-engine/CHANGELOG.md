# @triplef/dynamic-step-engine

## 2.0.0

Remove all library-owned logging and logger/options APIs. Failures rethrow their original values without logging, and a request with no runnable step becomes terminal and throws. `DynamicStepEngineModule.register` is now optionless and memoized. Applications own all logging and user-facing error translation. The engine depends on the structural `StepRegistryReader`/`StepRegistrySnapshot` contracts, allowing application adapters to use composition instead of inheriting concrete library classes.

## 1.0.1

Fix NestJS subclass integration by removing inherited constructor-injection metadata from the engine and constructing the module provider through an explicit factory. Add the structured index signature required by context-first logger implementations such as `@triplef/core-logger`.

## 1.0.0

Initial NestJS dynamic step-engine package extracted from the tripleF harness. Provides generic core/domain step registries, isolated request snapshots, dependency-aware sequential execution, activation predicates, structured logging ports, cancellation, and original failure propagation. Implements the library extraction portion of #173.
