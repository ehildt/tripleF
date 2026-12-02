import type { ToolResult } from '@triplef/ai-sdk';
import { describe, expect, it } from 'vitest';

import { buildObsidianResearchContext } from './build-obsidian-research-context.helper.js';

function toolResult(result: unknown, toolName = 'webFetch'): ToolResult {
  return { toolName, result } as ToolResult;
}

describe('buildObsidianResearchContext', () => {
  it('serializes ordinary results in order', () => {
    expect(buildObsidianResearchContext([])).toBe('');

    const first = toolResult({ content: 'First' });
    const second = toolResult({ content: 'Second' });
    expect(buildObsidianResearchContext([first, second])).toBe(
      `${JSON.stringify(first)}\n${JSON.stringify(second)}`,
    );
  });

  it('replaces an oversized result with bounded-reading guidance', () => {
    const result = buildObsidianResearchContext([
      toolResult({ content: 'x'.repeat(40_001) }),
    ]);

    expect(result).toContain('Result too large');
    expect(result).toContain('bounded search');
    expect(result).not.toContain('x'.repeat(100));
  });

  it('stops adding results at the total context cap', () => {
    const results = Array.from({ length: 4 }, (_, index) =>
      toolResult({ marker: `result-${index}`, content: 'x'.repeat(39_000) }),
    );

    const result = buildObsidianResearchContext(results);

    expect(result).toContain('result-2');
    expect(result).not.toContain('result-3');
    expect(result).toContain(
      'Further results exceeded the research context budget',
    );
  });
});
