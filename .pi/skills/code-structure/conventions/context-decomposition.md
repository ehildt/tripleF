# Context-Specific Decomposition Convention

**Required.** Use this document when a service, other class, or function combines independently meaningful contexts or capabilities, or when deciding whether an entry point should remain after decomposition. Apply it together with [file placement](file-placement.md) and [coupling and indirection](../anti-patterns/coupling-and-indirection.md).

## Split by responsibility, not size

Decompose a unit when it owns several independently meaningful projections, workflows, persistence phases, external capabilities, or domain objects whose policies can change independently. Sharing one request, context object, or input payload is not a reason to keep those responsibilities in one implementation.

Each extracted unit needs a bounded capability, an intentional name, and a clear consumer. Name it after the specific context it owns rather than a generic noun that continues to hide mixed behavior. A distinct branch or private method alone does not prove a new responsibility, and line count alone never justifies decomposition.

Keep cohesive behavior together. Do not turn a service into one class per method, split a predicate from the decision and effect it controls, or fragment one atomic operation into callers that must recreate its invariant.

## Choose the leaf role from its behavior

Services own application behavior that requires injected dependencies, external calls, persistence, lifecycle coordination, or coordinated domain state. Split mixed services into context-specific services whose public methods operate on that context rather than acting as unrelated domain commands.

Pure transformations, normalization, ordering, key building, and similar computations belong in single-purpose helpers. Helpers receive all input explicitly and remain free of injected dependencies, external state, and side effects. Each named exported helper follows the one-function-per-file and consumer-scoped placement rules.

Other classes are appropriate when a bounded domain object owns cohesive rules, state, invariants, or protocol behavior that benefits from object encapsulation. Do not create a class merely to collect unrelated functions, disguise a helper as stateful behavior, or duplicate an existing service's responsibility.

Simple guards, self-documenting operations, and private helpers used by one cohesive owner remain inline or private. Extraction must improve ownership, purity, or comprehension rather than merely add files.

## A retained parent must orchestrate

Retain a parent class or entry function only when cross-context coordination remains. Its legitimate work includes aggregate input validation, sequencing, dependency ordering, shared request construction, failure-policy coordination, and final assembly of the leaf results.

The parent composes context-specific services, domain classes, and pure helpers without reimplementing their specialized decisions or effects. It exposes the aggregate operation and its assembled result, not a republished copy of every collaborator's methods. Delegation inside that orchestration is substantive; a parent that only renames or forwards calls is prohibited wrapper indirection.

If no validation, ordering, coordination, policy, or assembly remains, remove the parent and let consumers use the actual owners directly. Do not preserve it for import stability, symmetry, or a future hypothetical caller.

The same rule applies to functions. A pure parent function may compose pure helpers into one meaningful result. An effectful entry workflow belongs to an explicitly effect-owning class or module and may coordinate effect-owning collaborators; it must not turn those effects into helper-named purity.

## Preserve contracts and shared boundaries

Before moving behavior, inspect every consumer and record the observed input, output, failure, cancellation, ordering, and lifecycle contracts. Preserve those contracts unless a change is explicitly approved. Move public types with their producer and update direct imports to the actual owners without compatibility forwarders.

Decomposition must not weaken an atomic workflow. Participants in an existing transaction or execution scope receive that scope explicitly from its established owner rather than opening hidden independent boundaries. Keep shared clients, connections, and lifecycle resources under their single existing owner instead of creating one resource owner per extracted class.

Move behavioral coverage with the owning unit and keep parent coverage focused on coordination and assembly. Test creation and updates remain subject to explicit user consent.

## Prose examples

- An entry service that assembles document, image, and memory projections delegates each projection to its context-specific service, then retains only cross-projection ordering and final assembly.
- A pure response builder delegates substantive normalization and ordering to pure helpers while retaining the composition of the final response.
- A repository that combines acquisition, retry interpretation, and terminal settlement is divided when those phases have distinct policies and callers, while each transaction remains intact under its established owner.
- A parent whose only remaining method returns one child's result unchanged is removed, and its consumer calls that child directly.

## Completion checklist

- Every extracted unit owns one named context or capability grounded in actual behavior and consumers.
- Services and domain classes own their appropriate effects, state, and invariants; pure computation lives in pure helpers.
- No cohesive method, predicate, decision, effect, or transaction was fragmented merely to reduce size.
- Every retained parent performs genuine orchestration or final assembly and does not republish collaborator APIs.
- Consumers reference actual owners directly, and producer-owned types and approved coverage moved with their behavior.
- Existing consumer contracts, atomic boundaries, shared resources, and lifecycle ownership remain intact.
