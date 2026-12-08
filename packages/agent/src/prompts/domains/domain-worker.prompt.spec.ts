import { describe, expect, it } from 'vitest';

import { buildDomainWorkerPrompt } from './domain-worker.prompt.js';

describe('buildDomainWorkerPrompt', () => {
  it('scopes the role, task, tools, and language without legacy intent fields', () => {
    const prompt = buildDomainWorkerPrompt({
      role: 'ResearchAssistant',
      task: 'Research the subject',
      toolNames: ['serperWebSearch'],
      language: 'en',
      instructions: 'Use standalone queries.',
    });

    expect(prompt).toContain('You are ResearchAssistant');
    expect(prompt).toContain('Research the subject');
    expect(prompt).toContain('serperWebSearch');
    expect(prompt).toContain('language code "en"');
    expect(prompt).toContain('Use standalone queries.');
    expect(prompt).not.toContain('responseTemplate');
    expect(prompt).not.toContain('intent.tools');
  });

  it('does not claim work is possible when no tools are enabled', () => {
    expect(
      buildDomainWorkerPrompt({
        role: 'KnowledgeAssistant',
        task: 'Read a document',
        toolNames: [],
        instructions: 'Use exact references.',
      }),
    ).toContain('No tools are enabled for this unit');
  });
});
