import { describe, expect, it } from 'vitest';

import { buildMemoryWorkerPrompt } from './memory-worker.prompt.js';

describe('buildMemoryWorkerPrompt', () => {
  it('requires exact explicit deletion targets and scoped recall', () => {
    const prompt = buildMemoryWorkerPrompt({
      task: 'Recall the requested fact',
      toolNames: ['memory-partition-recall'],
      language: 'en',
    });

    expect(prompt).toContain('You are MemoryAssistant');
    expect(prompt).toContain('server-supplied memory scope');
    expect(prompt).toContain('Delete only an exact recalled record');
    expect(prompt).toContain('never mutate memory during read-only tasks');
  });
});
