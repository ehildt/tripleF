import { describe, expect, it } from 'vitest';

import { buildImageExecutePrompt } from './image-execute.prompt.js';

describe('buildImageExecutePrompt', () => {
  it('teaches per-endpoint query crafting from visible signals', () => {
    const prompt = buildImageExecutePrompt([], 'en');

    expect(prompt).toContain('QUERY CRAFTING (image task)');
    expect(prompt).toContain('*WebSearch: short factual identification queries');
    expect(prompt).toContain('*ImageSearch: a short standalone visual description of the subject');
    expect(prompt).toContain("never with the user's verbatim message");
    expect(prompt).toContain('Filenames are hints, never verbatim queries');
  });

  it('requires every selected tool as parallel calls in one response', () => {
    const prompt = buildImageExecutePrompt([], 'en');

    expect(prompt).toContain('Emit EVERY selected tool call in ONE response as parallel tool calls');
  });

  it('lists the available variants and language instruction', () => {
    const prompt = buildImageExecutePrompt(['grayscale'], 'de');

    expect(prompt).toContain('grayscale');
    expect(prompt).toContain('Detected user language: de');
  });
});
