import { describe, expect, it } from 'vitest';

import { buildFreshnessRules } from './freshness-rules.prompt.js';

describe('buildFreshnessRules', () => {
  it('uses the supplied timestamp and preserves evergreen query behavior', () => {
    const prompt = buildFreshnessRules('2026-12-08T12:00:00Z');

    expect(prompt).toContain('Current date and time: 2026-12-08T12:00:00Z');
    expect(prompt).toContain("prefer the tool's recency parameter");
    expect(prompt).toContain('do NOT add a year qualifier');
  });
});
