import { describe, expect, it } from 'vitest';

import { hasEndpointResults } from './has-endpoint-results.helper';

describe('hasEndpointResults', () => {
  it('accepts enabled and disabled endpoints with numeric results', () => {
    expect(hasEndpointResults({ enabled: true, results: 10 })).toBe(true);
    expect(hasEndpointResults({ enabled: false, results: 0 })).toBe(true);
  });

  it('rejects missing or non-numeric result fields', () => {
    expect(hasEndpointResults(null)).toBe(false);
    expect(hasEndpointResults({ enabled: true })).toBe(false);
    expect(hasEndpointResults({ enabled: true, results: '10' })).toBe(false);
  });
});
