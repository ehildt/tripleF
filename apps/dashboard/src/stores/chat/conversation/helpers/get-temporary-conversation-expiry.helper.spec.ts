import { describe, expect, it } from 'vitest';

import { getTemporaryConversationExpiry } from './get-temporary-conversation-expiry.helper';

describe('getTemporaryConversationExpiry', () => {
  it('derives expiry from activity and clamps negative retention to zero', () => {
    expect(getTemporaryConversationExpiry({ updatedAt: 1_000 }, 60)).toBe(
      1_000 + 60 * 60 * 1000,
    );
    expect(getTemporaryConversationExpiry({ updatedAt: 1_000 }, -1)).toBe(
      1_000,
    );
  });

  it('prefers an explicit extended expiry, including a zero timestamp', () => {
    expect(
      getTemporaryConversationExpiry(
        { updatedAt: 1_000, expiresAt: 5_000 },
        60,
      ),
    ).toBe(5_000);
    expect(
      getTemporaryConversationExpiry({ updatedAt: 1_000, expiresAt: 0 }, 60),
    ).toBe(0);
  });
});
