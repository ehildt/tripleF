import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { HarnessDomainRun } from '../../../../generated/prisma/client.js';
import type { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';
import type { CompiledDomainPlan } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import { createHarnessContext } from '../engine/steps/test-fixtures/create-harness-context.fixture.js';
import { createIntentResult } from '../engine/steps/test-fixtures/create-intent-result.fixture.js';
import { createHarnessParentInputHash } from '../runs/helpers/create-harness-parent-input-hash.helper.js';
import { DomainPlanRepository } from '../runs/plan/domain-plan.repository.js';
import { HarnessInterpretationCheckpointSchema } from '../runs/plan/harness-run-checkpoint.schema.js';
import { createDomainPlanHash } from '../runs/plan/helpers/create-domain-plan-hash.helper.js';

import { ParentCheckpointService } from './parent-checkpoint.service.js';

const INPUT_HASH = createHarnessParentInputHash({
  kind: 'parent-request',
  requestId: 'req-1',
  meta: [],
  filters: {},
});

function createContext() {
  const ctx = createHarnessContext();
  ctx.inputHash = INPUT_HASH;
  ctx.activeDomains = ['assistant'];
  ctx.steps.set('interpret', { status: 'idle' });
  return ctx;
}

function createPlan(): CompiledDomainPlan {
  return {
    units: [
      {
        id: 'research-1',
        domain: 'research',
        task: 'Research the topic',
        dependsOn: [],
        required: true,
        activation: 'classifier',
      },
    ],
    dependencies: [],
    subscriptions: [],
  };
}

function createRun(plan = createPlan()): HarnessDomainRun {
  const now = new Date('2026-12-09T10:00:00.000Z');
  return {
    requestId: 'req-1',
    rootJobId: 'root-1',
    attempt: 1,
    status: 'running',
    planVersion: 1,
    planHash: createDomainPlanHash(plan),
    parentPayload: null,
    cancelRequestedAt: null,
    cancelReason: null,
    interpretation: HarnessInterpretationCheckpointSchema.parse({
      inputHash: INPUT_HASH,
      intent: createIntentResult({ template: 'summary' }),
      inputTokens: 10,
      outputTokens: 5,
    }),
    createdAt: now,
    updatedAt: now,
    startedAt: now,
    finishedAt: null,
  };
}

describe('ParentCheckpointService', () => {
  const runs = {
    listUnits: vi.fn(),
    listDependencies: vi.fn(),
    listSubscriptions: vi.fn(),
  };
  const domains = { resolveWorker: vi.fn() };
  const service = new ParentCheckpointService(
    runs as unknown as DomainPlanRepository,
    domains as unknown as DomainRegistryService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    runs.listUnits.mockResolvedValue([]);
    runs.listDependencies.mockResolvedValue([]);
    runs.listSubscriptions.mockResolvedValue([]);
    domains.resolveWorker.mockReturnValue({
      definition: { domain: 'research' },
    });
  });

  it('leaves a fresh parent unchanged', async () => {
    const ctx = createContext();
    const run = { ...createRun(), interpretation: null };

    await expect(service.restore(ctx, run)).resolves.toBe(false);

    expect(ctx.steps.get('interpret')?.status).toBe('idle');
    expect(runs.listUnits).not.toHaveBeenCalled();
  });

  it('rejects a fresh run belonging to another request before returning', async () => {
    const ctx = createContext();
    const run = {
      ...createRun(),
      requestId: 'other-request',
      parentPayload: null,
      interpretation: null,
    };

    await expect(service.restore(ctx, run)).rejects.toThrow(
      'Harness checkpoint request identity mismatch',
    );
    expect(runs.listUnits).not.toHaveBeenCalled();
  });

  it('restores intent, plan, usage, active domains, and interpret completion', async () => {
    const plan = createPlan();
    const run = createRun(plan);
    runs.listUnits.mockResolvedValue([
      {
        unitId: 'research-1',
        domain: 'research',
        task: 'Research the topic',
        input: null,
        position: 0,
        required: true,
        activation: 'classifier',
      },
    ]);
    const ctx = createContext();

    await expect(service.restore(ctx, run)).resolves.toBe(true);

    expect(ctx.outputs.intent?.template).toBe('summary');
    expect(ctx.outputs.selectedPlan).toEqual(plan.units);
    expect(ctx.outputs.inputTokens).toBe(10);
    expect(ctx.outputs.outputTokens).toBe(5);
    expect(ctx.activeDomains).toEqual(['assistant']);
    expect(ctx.steps.get('interpret')).toEqual({ status: 'done' });
    expect(domains.resolveWorker).toHaveBeenCalledOnce();
  });

  it('restores a persisted clarification without continuing execution', async () => {
    const run = createRun({ units: [], dependencies: [], subscriptions: [] });
    run.interpretation = HarnessInterpretationCheckpointSchema.parse({
      inputHash: INPUT_HASH,
      intent: createIntentResult({
        needsClarification: true,
        clarificationQuestion: 'Which result should I use?',
      }),
    });
    const ctx = createContext();

    await expect(service.restore(ctx, run)).resolves.toBe(true);

    expect(ctx.done).toBe(true);
    expect(ctx.doneReason).toBe('clarification');
    expect(ctx.outputs.intent?.clarificationQuestion).toBe(
      'Which result should I use?',
    );
  });

  it('rejects a checkpoint bound to a different parent payload', async () => {
    const ctx = createContext();

    await expect(
      service.restore(ctx, createRun(), 'f'.repeat(64)),
    ).rejects.toThrow('Harness checkpoint input hash mismatch');
    expect(ctx.steps.get('interpret')?.status).toBe('idle');
  });

  it('rejects a plan hash mismatch before resuming execution', async () => {
    const ctx = createContext();
    const run = { ...createRun(), planHash: 'different' };

    await expect(service.restore(ctx, run)).rejects.toThrow(
      'Harness checkpoint plan hash mismatch',
    );
    expect(ctx.steps.get('interpret')?.status).toBe('idle');
  });

  it('rejects checkpoint state without a versioned plan', async () => {
    const ctx = createContext();
    const run = { ...createRun(), planVersion: null };

    await expect(service.restore(ctx, run)).rejects.toThrow(
      'Harness checkpoint requires a persisted domain plan',
    );
    expect(runs.listUnits).not.toHaveBeenCalled();
  });

  it('rejects a checkpoint belonging to another request', async () => {
    const ctx = createContext();
    const run = { ...createRun(), requestId: 'other-request' };

    await expect(service.restore(ctx, run)).rejects.toThrow(
      'Harness checkpoint request identity mismatch',
    );
  });
});
