import { describe, expect, it } from 'vitest';

import { buildDomainDecompositionPrompt } from './domain-decomposition.prompt.js';

describe('buildDomainDecompositionPrompt', () => {
  it('keeps the plan empty when no additional domain is enabled', () => {
    const prompt = buildDomainDecompositionPrompt([]);

    expect(prompt).toContain('No additional domain pipeline is enabled');
    expect(prompt).toContain('keep it empty for ordinary Assistant-only work');
  });

  it('advertises only public capabilities and server-owned execution boundaries', () => {
    const prompt = buildDomainDecompositionPrompt([
      {
        domain: 'research',
        description: 'Investigate current external facts and sources.',
      },
      {
        domain: 'media',
        description: 'Discover requested images and videos.',
      },
    ]);

    expect(prompt).toContain('- research: Investigate current external facts and sources.');
    expect(prompt).toContain('- media: Discover requested images and videos.');
    expect(prompt).toContain('at most 8 units');
    expect(prompt).toContain('no more than 7 dependencies');
    expect(prompt).toContain('Never create an execution unit for the primary Assistant');
    expect(prompt).toContain('The server validates and compiles every proposal');
    expect(prompt).toContain('Compatible reactive consumers are derived by the server');
    expect(prompt).toContain('optional exact-version task-data envelope');
    expect(prompt).toContain('Never invent a descriptor');
    expect(prompt).toContain('leave executionPlan empty');
    expect(prompt).toContain('Do not output a tools field');
    expect(prompt).not.toContain('ResearchStepRegistrationService');
  });
});
