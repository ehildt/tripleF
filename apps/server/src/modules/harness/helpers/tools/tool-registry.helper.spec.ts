import { categorizeTools } from '@triplef/agent/schemas';
import { TOOL_NAMES } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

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
});
