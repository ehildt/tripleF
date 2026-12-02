import { describe, expect, it } from 'vitest';

import { TOOL_DESCRIPTIONS, TOOL_NAMES } from '../../../schemas/helpers/tools/tool-registry.constant.js';

import { formatToolAvailabilityCatalog } from './tool-catalog.helper.js';

describe('formatToolAvailabilityCatalog', () => {
  it('marks all known tools and flags enabled ones', () => {
    const catalog = formatToolAvailabilityCatalog(['webSearch', 'serperImageSearch']);

    expect(catalog.some((line) => line.includes('serperImageSearch: enabled=true'))).toBe(true);
    expect(catalog.some((line) => line.includes('serperNewsSearch: enabled=false'))).toBe(true);
    expect(
      catalog.some((line) => line.includes('serperImageSearch') && line.includes(TOOL_DESCRIPTIONS.serperImageSearch)),
    ).toBe(true);
  });

  it('omits Obsidian entirely until enabled, then includes its descriptions', () => {
    expect(formatToolAvailabilityCatalog([]).join('\n')).not.toContain('obsidianCreateNote');
    expect(formatToolAvailabilityCatalog(['obsidianCreateNote']).join('\n')).toContain(
      TOOL_DESCRIPTIONS.obsidianCreateNote,
    );
  });

  it('marks every tool in TOOL_NAMES', () => {
    const catalog = formatToolAvailabilityCatalog([]);
    expect(catalog.length).toBeGreaterThan(TOOL_NAMES.length);
  });
});
