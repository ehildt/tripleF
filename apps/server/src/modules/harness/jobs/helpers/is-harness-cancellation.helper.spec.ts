import { describe, expect, it } from 'vitest';

import { isHarnessCancellation } from './is-harness-cancellation.helper.js';

describe('isHarnessCancellation', () => {
  it.each(['user-cancelled', 'Canceled by worker', 'CANCELLED: user'])(
    'recognizes cancellation reason %s',
    (reason) => {
      expect(isHarnessCancellation(reason)).toBe(true);
    },
  );

  it.each([
    undefined,
    '',
    'provider unavailable',
    'request cancellation failed',
  ])(
    'does not classify ordinary failure %s as a terminal cancel signal',
    (reason) => {
      expect(isHarnessCancellation(reason)).toBe(false);
    },
  );
});
