import { describe, expect, it } from 'vitest';

import { buildStockmarketNote } from './stockmarket-note.helper.js';

describe('buildStockmarketNote', () => {
  it('requires history-backed charts for stock-market response variants', () => {
    expect(buildStockmarketNote('stockmarketitem')).toContain('eodhdHistory');
    expect(buildStockmarketNote('stockmarketlist')).toContain('WEB SEARCH: issue SEVERAL');
  });

  it('does not add finance policy to unrelated response variants', () => {
    expect(buildStockmarketNote('article')).toBe('');
    expect(buildStockmarketNote(undefined)).toBe('');
  });
});
