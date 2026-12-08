import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TestStepContract, TestStepRegistry } from '../../test/fixtures/test-step-engine.model.ts';

import { StepRegistryService } from './step-registry.service.ts';
import type { RegisteredStepHandler } from './step-registry.service.types.ts';

describe('StepRegistryService', () => {
  let registry: TestStepRegistry;
  let handler: RegisteredStepHandler<TestStepContract>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [StepRegistryService],
    }).compile();

    registry = module.get<TestStepRegistry>(StepRegistryService);
    handler = { execute: vi.fn(async () => undefined) };
  });

  it('is provided through NestJS', () => {
    expect(registry).toBeInstanceOf(StepRegistryService);
    expect(registry.size).toBe(0);
    expect(registry.getRegistryIds()).toEqual(['core']);
  });

  it('adds a core step without dependencies', () => {
    registry.addStep({ id: 'prepare', handler });

    const snapshot = registry.createRequestRegistry();
    expect(snapshot.get('prepare')).toEqual({ handler, deps: [] });
    expect(snapshot.getRegistryId('prepare')).toBe('core');
  });

  it('adds dependencies and role metadata without losing their types', () => {
    registry.addStep({
      id: 'respond',
      handler,
      dependsOn: ['prepare'],
      domain: 'primary',
      role: 'PrimaryWorker',
    });

    const snapshot = registry.createRequestRegistry({
      domains: ['primary'],
    });
    expect(snapshot.get('respond')).toMatchObject({
      deps: ['prepare'],
      domain: 'primary',
      role: 'PrimaryWorker',
    });
  });

  it('supports fluent registration and replacement within the same registry', () => {
    const replacement: RegisteredStepHandler<TestStepContract> = {
      execute: vi.fn(async () => undefined),
    };

    expect(registry.addStep({ id: 'prepare', handler }).addStep({ id: 'prepare', handler: replacement })).toBe(
      registry,
    );

    const snapshot = registry.createRequestRegistry();
    expect(snapshot.size).toBe(1);
    expect(snapshot.get('prepare')?.handler).toBe(replacement);
  });

  it('removes a step and its ownership route', () => {
    registry.addStep({ id: 'prepare', handler });

    expect(registry.removeStep('prepare')).toBe(registry);

    const snapshot = registry.createRequestRegistry();
    expect(snapshot.has('prepare')).toBe(false);
    expect(snapshot.getRegistryId('prepare')).toBeUndefined();
  });

  it('clears all steps and domains while retaining the core registry', () => {
    registry.addStep({ id: 'prepare', handler }).addStep({ id: 'transform', handler, domain: 'primary' });

    expect(registry.clear()).toBe(registry);

    const snapshot = registry.createRequestRegistry();
    expect(snapshot.size).toBe(0);
    expect(snapshot.getRegistryIds()).toEqual(['core']);
  });

  it('keeps domain registries separate and activates only requested domains', () => {
    registry
      .addStep({ id: 'prepare', handler })
      .addStep({ id: 'transform', handler, domain: 'primary' })
      .addStep({ id: 'respond', handler, domain: 'secondary' });

    const snapshot = registry.createRequestRegistry({ domains: ['primary'] });

    expect(snapshot.getRegistryIds()).toEqual(['core', 'primary']);
    expect(snapshot.getRegistryId('transform')).toBe('primary');
    expect(snapshot.has('transform')).toBe(true);
    expect(snapshot.has('respond')).toBe(false);
    expect(snapshot.size).toBe(2);
  });

  it('rejects an ambiguous step ID owned by another registry', () => {
    registry.addStep({ id: 'prepare', handler });

    expect(() =>
      registry.addStep({
        id: 'prepare',
        handler,
        domain: 'primary',
      }),
    ).toThrow('Step "prepare" is already registered in registry "core"');
  });

  it('rejects activation of an unknown domain registry', () => {
    expect(() => registry.createRequestRegistry({ domains: ['secondary'] })).toThrow(
      'Unknown step registry: secondary',
    );
  });

  it('isolates registration records and dependency arrays between snapshots', () => {
    registry.addStep({ id: 'prepare', handler, dependsOn: ['transform'] });

    const first = registry.createRequestRegistry();
    const firstRegistration = first.get('prepare');
    if (!firstRegistration) throw new Error('Expected first registration');
    firstRegistration.deps.push('respond');
    firstRegistration.role = 'PrimaryWorker';

    const second = registry.createRequestRegistry();
    expect(second.get('prepare')).toEqual({
      handler,
      deps: ['transform'],
    });
    expect(second.get('prepare')?.handler).toBe(handler);
  });

  it('isolates snapshot maps and ownership routes from the application catalog', () => {
    registry.addStep({ id: 'prepare', handler });
    const first = registry.createRequestRegistry();

    first.removeStep('prepare');
    first.addStep({ id: 'transform', handler });

    const second = registry.createRequestRegistry();
    expect(first.has('prepare')).toBe(false);
    expect(second.has('prepare')).toBe(true);
    expect(second.has('transform')).toBe(false);
    expect(registry.has('prepare')).toBe(true);
  });

  it('iterates registrations in deterministic registration order', () => {
    registry.addStep({ id: 'prepare', handler }).addStep({ id: 'transform', handler, domain: 'primary' });

    const snapshot = registry.createRequestRegistry({ domains: ['primary'] });
    expect([...snapshot].map(([id]) => id)).toEqual(['prepare', 'transform']);
    expect([...snapshot.keys()]).toEqual(['prepare', 'transform']);
  });
});
