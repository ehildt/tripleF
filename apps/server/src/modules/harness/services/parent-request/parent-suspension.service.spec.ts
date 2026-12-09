import type { Job } from 'bullmq';
import { WaitingChildrenError } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { HarnessContext } from '../context/harness-context.types.js';
import type { HarnessStepEngineService } from '../engine/harness-step-engine.service.js';

import { ParentSuspensionService } from './parent-suspension.service.js';

function createContext(): HarnessContext {
  return {
    done: false,
    steps: new Map([
      ['interpret', { status: 'completed' }],
      ['execute', { status: 'completed' }],
    ]),
    outputs: {},
  } as unknown as HarnessContext;
}

function createJob(overrides: Record<string, unknown> = {}): Job<unknown> {
  return {
    token: 'worker-token',
    getChildrenValues: vi.fn().mockResolvedValue({}),
    getIgnoredChildrenFailures: vi.fn().mockResolvedValue({}),
    moveToWaitingChildren: vi.fn().mockResolvedValue(true),
    ...overrides,
  } as unknown as Job<unknown>;
}

describe('ParentSuspensionService', () => {
  it('reads child values only as compact restoration hints', async () => {
    const service = new ParentSuspensionService();
    const first = { unitId: 'research-1' };
    const second = { unitId: 'vision-1' };
    const job = createJob({
      getChildrenValues: vi
        .fn()
        .mockResolvedValue({ child1: first, child2: second }),
    });

    await expect(service.readReceipts(job)).resolves.toEqual([first, second]);
  });

  it('maps an ignored required-child failure into parent-owned error completion', async () => {
    const service = new ParentSuspensionService();
    const job = createJob({
      getIgnoredChildrenFailures: vi
        .fn()
        .mockResolvedValue({ child1: 'provider unavailable' }),
    });
    const ctx = createContext();

    await expect(service.applyChildFailure(job, ctx)).resolves.toBe(true);
    expect(ctx.done).toBe(true);
    expect(ctx.doneReason).toBe('error');
    expect(ctx.error).toContain('provider unavailable');
  });

  it('runs a non-suspending engine once', async () => {
    const service = new ParentSuspensionService();
    const job = createJob();
    const ctx = createContext();
    const engine = { run: vi.fn().mockResolvedValue(undefined) };

    await service.run(job, ctx, engine as unknown as HarnessStepEngineService);

    expect(engine.run).toHaveBeenCalledWith(ctx);
    expect(job.moveToWaitingChildren).not.toHaveBeenCalled();
  });

  it('releases the active worker with WaitingChildrenError', async () => {
    const service = new ParentSuspensionService();
    const job = createJob();
    const ctx = createContext();
    const engine = {
      run: vi.fn(async (current: HarnessContext) => {
        current.suspension = 'domain-children';
        current.done = true;
      }),
    };

    await expect(
      service.run(job, ctx, engine as unknown as HarnessStepEngineService),
    ).rejects.toBeInstanceOf(WaitingChildrenError);
    expect(job.moveToWaitingChildren).toHaveBeenCalledWith('worker-token');
    expect(engine.run).toHaveBeenCalledTimes(1);
  });

  it('resets only execute and reruns once when children already settled', async () => {
    const service = new ParentSuspensionService();
    const job = createJob({
      moveToWaitingChildren: vi.fn().mockResolvedValue(false),
    });
    const ctx = createContext();
    const engine = {
      run: vi
        .fn()
        .mockImplementationOnce(async (current: HarnessContext) => {
          current.suspension = 'domain-children';
          current.done = true;
        })
        .mockImplementationOnce(async (current: HarnessContext) => {
          current.suspension = undefined;
          current.done = false;
        }),
    };

    await service.run(job, ctx, engine as unknown as HarnessStepEngineService);

    expect(engine.run).toHaveBeenCalledTimes(2);
    expect(ctx.suspension).toBeUndefined();
    expect(ctx.steps.get('execute')).toEqual({ status: 'idle' });
    expect(ctx.doneReason).not.toBe('error');
  });

  it('fails clearly when two settled passes still cannot activate required work', async () => {
    const service = new ParentSuspensionService();
    const job = createJob({
      moveToWaitingChildren: vi.fn().mockResolvedValue(false),
    });
    const ctx = createContext();
    const engine = {
      run: vi.fn(async (current: HarnessContext) => {
        current.suspension = 'domain-children';
        current.done = true;
      }),
    };

    await service.run(job, ctx, engine as unknown as HarnessStepEngineService);

    expect(engine.run).toHaveBeenCalledTimes(2);
    expect(ctx.doneReason).toBe('error');
    expect(ctx.error).toBe(
      'Required domain units have no remaining activation path',
    );
  });
});
