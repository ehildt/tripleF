import { describe, expect, it } from 'vitest';

import { buildKnowledgeWorkerPrompt } from './knowledge-worker.prompt.js';

describe('buildKnowledgeWorkerPrompt', () => {
  it('requires exact references and explicit shared-memory inheritance', () => {
    const prompt = buildKnowledgeWorkerPrompt({
      task: 'Read the indexed document',
      toolNames: ['encyclopedia-search', 'encyclopedia-read'],
      language: 'en',
    });

    expect(prompt).toContain('You are KnowledgeAssistant');
    expect(prompt).toContain('exact source URLs and continuation coordinates');
    expect(prompt).toContain('Keep passages verbatim');
    expect(prompt).toContain('explicitly inherited');
  });
});
