import type { StepEngineService } from '../../src/dynamic-step-engine/step-engine.service.ts';
import type {
  StepExecutionContext,
  StepExecutionContract,
} from '../../src/dynamic-step-engine/step-execution.model.ts';
import type { StepRegistryService } from '../../src/dynamic-step-engine/step-registry.service.ts';

/** Step identifiers available to the shared NestJS test model. */
export type TestStepId = 'prepare' | 'transform' | 'respond' | 'optional' | 'unreachable';

/** Independent domain registries used to verify request-local activation. */
export type TestDomain = 'primary' | 'secondary';

/** Explicit worker roles used to verify metadata propagation into logs. */
export type TestRole = 'PrimaryWorker' | 'SecondaryWorker';

/** Application-specific terminal outcome retained alongside engine-owned reasons. */
export type TestDoneReason = 'clarification';

/** Complete execution context consumed by the shared engine and registry suites. */
export interface TestStepContext extends StepExecutionContext<TestStepId, TestDomain, TestDoneReason> {
  /** Ordered record of handlers that actually executed. */
  events: TestStepId[];
}

/** Complete type-level contract shared by all package test fixtures. */
export type TestStepContract = StepExecutionContract<TestStepId, TestDomain, TestRole, TestDoneReason, TestStepContext>;

/** Strongly typed Nest registry used by the package tests. */
export type TestStepRegistry = StepRegistryService<TestStepContract>;

/** Engine bound to the complete test registry and execution context. */
export type TestStepEngine = StepEngineService<TestStepRegistry>;
