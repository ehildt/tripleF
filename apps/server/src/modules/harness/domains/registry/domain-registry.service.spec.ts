import { describe, expect, it, vi } from 'vitest';

import { ASSISTANT_DOMAIN_DEFINITION } from '../assistant/assistant.definition.js';
import { OBSIDIAN_DOMAIN_DEFINITION } from '../obsidian/obsidian.definition.js';
import { RESEARCH_DOMAIN_DEFINITION } from '../research/research.definition.js';
import { VISION_DOMAIN_DEFINITION } from '../vision/vision.definition.js';

import { DomainRegistryService } from './domain-registry.service.js';
import type { DomainRegistration } from './domain-worker.model.js';

const enabledResearch: DomainRegistration = {
  definition: RESEARCH_DOMAIN_DEFINITION,
  resolveAvailability: vi.fn(() => ({
    enabled: true,
    toolNames: ['serperWebSearch', 'webFetch'] as const,
  })),
};

describe('DomainRegistryService', () => {
  it('rejects duplicate domain IDs during construction', () => {
    expect(
      () => new DomainRegistryService([enabledResearch, enabledResearch]),
    ).toThrow('Duplicate domain registration: research');
  });

  it('materializes enabled capabilities and a deduplicated tool union once', () => {
    const assistant: DomainRegistration = {
      definition: ASSISTANT_DOMAIN_DEFINITION,
      resolveAvailability: () => ({ enabled: true, toolNames: [] }),
    };
    const vision: DomainRegistration = {
      definition: VISION_DOMAIN_DEFINITION,
      resolveAvailability: () => ({
        enabled: false,
        toolNames: [],
        reason: 'pending-migration',
      }),
    };
    const registry = new DomainRegistryService([
      assistant,
      vision,
      enabledResearch,
    ]);
    const request = { filters: { conversationId: 'conversation-1' } };

    const snapshot = registry.getSnapshot(request);

    expect(enabledResearch.resolveAvailability).toHaveBeenCalledWith(request);
    expect(snapshot.capabilities.map(({ domain }) => domain)).toEqual([
      'research',
    ]);
    expect(snapshot.enabledToolNames).toEqual(['serperWebSearch', 'webFetch']);
    expect(snapshot.registrations).toHaveLength(3);
    expect(Object.isFrozen(snapshot.capabilities)).toBe(true);
  });

  it('downgrades a both-domain to classifier-only when subscriptions are disabled', () => {
    const registry = new DomainRegistryService([
      {
        definition: OBSIDIAN_DOMAIN_DEFINITION,
        resolveAvailability: () => ({
          enabled: true,
          subscriptionEnabled: false,
          toolNames: OBSIDIAN_DOMAIN_DEFINITION.tools,
        }),
      },
    ]);

    expect(
      registry.getSnapshot().capabilities.map(({ activation }) => activation),
    ).toEqual(['classifier']);
  });

  it('rejects a subscription disabled by request policy before execution', () => {
    const registry = new DomainRegistryService([
      {
        definition: OBSIDIAN_DOMAIN_DEFINITION,
        resolveAvailability: () => ({
          enabled: true,
          subscriptionEnabled: false,
          toolNames: OBSIDIAN_DOMAIN_DEFINITION.tools,
        }),
        execute: vi.fn(),
      },
    ]);

    expect(() =>
      registry.resolveWorker({
        domain: 'obsidian',
        activation: 'subscription',
      }),
    ).toThrow('Domain obsidian subscriptions are disabled by request policy');
  });

  it('rejects unknown domains before execution', () => {
    const registry = new DomainRegistryService([enabledResearch]);

    expect(() =>
      registry.resolveWorker({
        domain: 'mcp-missing',
        activation: 'classifier',
      }),
    ).toThrow('Unknown domain: mcp-missing');
  });

  it('rejects disabled domains and preserves their diagnostic reason', () => {
    const disabled: DomainRegistration = {
      definition: RESEARCH_DOMAIN_DEFINITION,
      resolveAvailability: () => ({
        enabled: false,
        toolNames: [],
        reason: 'missing-credentials',
      }),
    };
    const registry = new DomainRegistryService([disabled]);

    expect(() =>
      registry.resolveWorker({ domain: 'research', activation: 'classifier' }),
    ).toThrow('Domain research is disabled: missing-credentials');
  });

  it('rejects activation through an undeclared channel', () => {
    const registry = new DomainRegistryService([enabledResearch]);

    expect(() =>
      registry.resolveWorker({ domain: 'research', activation: 'parent' }),
    ).toThrow('Domain research cannot be activated by parent');
  });

  it('distinguishes an enabled definition from a missing executable worker', () => {
    const registry = new DomainRegistryService([
      {
        definition: OBSIDIAN_DOMAIN_DEFINITION,
        resolveAvailability: () => ({
          enabled: true,
          toolNames: OBSIDIAN_DOMAIN_DEFINITION.tools,
        }),
      },
    ]);

    expect(() =>
      registry.resolveWorker({
        domain: 'obsidian',
        activation: 'subscription',
      }),
    ).toThrow(
      'Domain obsidian has no executable worker; typed migration is pending',
    );
  });

  it('resolves an enabled executable worker after all activation checks', () => {
    const execute = vi.fn();
    const worker: DomainRegistration = {
      ...enabledResearch,
      execute,
    };
    const registry = new DomainRegistryService([worker]);

    expect(
      registry.resolveWorker({ domain: 'research', activation: 'classifier' }),
    ).toBe(worker);
  });
});
