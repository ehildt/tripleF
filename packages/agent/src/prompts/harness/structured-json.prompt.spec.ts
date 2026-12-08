import { describe, expect, it } from 'vitest';

import { buildStructuredJsonPrompt } from './structured-json.prompt.js';

describe('buildStructuredJsonPrompt', () => {
  it('renders the intent schema and domain execution rules', () => {
    const prompt = buildStructuredJsonPrompt();

    expect(prompt).toContain('OUTPUT FORMAT');
    expect(prompt).toContain('executionPlan');
    expect(prompt).toContain('only advertised domain IDs');
    expect(prompt).toContain('Keep it empty when no additional domain work is needed');
  });
});
