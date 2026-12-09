import type { HarnessContext } from '../../../context/harness-context.types.js';

/** Creates the request-local state needed by engine-step specs. */
export function createHarnessContext(
  overrides: Partial<HarnessContext> = {},
): HarnessContext {
  return {
    requestId: 'req-1',
    rootJobId: 'root-1',
    runAttempt: 1,
    inputHash: 'a'.repeat(64),
    filters: {},
    model: 'model',
    request: { messages: [], options: {}, model: 'model', keep_alive: '5m' },
    processedMeta: [],
    buffers: [],
    documentOriginals: [],
    visionTasks: [],
    stream: false,
    steps: new Map(),
    outputs: {
      toolResults: [],
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
      domainEvents: [],
    },
    done: false,
    ...overrides,
  } as HarnessContext;
}
