import { categorizeTools } from '@triplef/agent/schemas';
import { TOOL_NAMES } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import { expandToolAliases } from './expand-tool-aliases.helper.js';

describe('tool-registry.helper', () => {
  describe('categorizeTools', () => {
    it('groups tools by functional category', () => {
      const groups = categorizeTools(TOOL_NAMES);

      // Web search tools have no dedicated category — they land in
      // `specialized` alongside the other uncategorized concrete tools.
      expect(groups.specialized).toContain('serperWebSearch');
      expect(groups.specialized).toContain('brightDataWebSearch');
      expect(groups.imageSearch).toContain('serperImageSearch');
      expect(groups.newsSearch).toContain('serperNewsSearch');
      expect(groups.videoSearch).toContain('serperVideoSearch');
      expect(groups.pageFetch).toContain('webFetch');
      expect(groups.imageVariants).toContain('requestGrayscale');
    });
  });

  describe('expandToolAliases', () => {
    it('keeps concrete enabled tool names unchanged', () => {
      const expanded = expandToolAliases(
        ['serperWebSearch', 'serperImageSearch'],
        ['serperWebSearch', 'serperImageSearch'],
      );

      expect(expanded).toEqual(['serperWebSearch', 'serperImageSearch']);
    });

    it('expands category aliases to enabled concrete tools', () => {
      const expanded = expandToolAliases(
        ['imageSearch', 'newsSearch'],
        ['serperImageSearch', 'serperNewsSearch'],
      );

      expect(expanded).toContain('serperImageSearch');
      expect(expanded).toContain('serperNewsSearch');
      expect(expanded).not.toContain('imageSearch');
      expect(expanded).not.toContain('newsSearch');
    });

    it('does not include disabled tools when expanding aliases', () => {
      const expanded = expandToolAliases(['imageSearch'], ['serperNewsSearch']);

      expect(expanded).not.toContain('serperImageSearch');
    });

    it('drops unknown tool names', () => {
      const expanded = expandToolAliases(
        ['unknownTool', 'imageSearch'],
        ['serperImageSearch'],
      );

      expect(expanded).not.toContain('unknownTool');
      expect(expanded).toContain('serperImageSearch');
    });

    it('deduplicates tools expanded from multiple aliases', () => {
      const expanded = expandToolAliases(
        ['webSearch', 'webSearch', 'imageSearch'],
        ['serperWebSearch', 'serperImageSearch'],
      );

      const unique = [...new Set(expanded)];
      expect(expanded.length).toBe(unique.length);
    });
  });
});
