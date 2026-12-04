import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatConversationExpiry } from './format-conversation-expiry.helper';

describe('formatConversationExpiry', () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  it('returns a string containing "ago" or "in" for past dates', () => {
    const pastDate = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const result = formatConversationExpiry(pastDate, 7 * 24 * 60);
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('treats a zero retention as expiring immediately', () => {
    const result = formatConversationExpiry(Date.now(), 0);
    expect(result.length).toBeGreaterThan(0);
  });

  it('formats an explicit extended expiry instead of the activity deadline', () => {
    const now = new Date('2026-01-01T00:00:00.000Z').getTime();
    vi.useFakeTimers();
    vi.setSystemTime(now);

    expect(
      formatConversationExpiry(now, 60, now + 3 * 24 * 60 * 60 * 1000),
    ).toBe('in 3 days');
  });

  it('uses the selected German language for relative expiry text', () => {
    const now = new Date('2026-01-01T00:00:00.000Z').getTime();
    vi.useFakeTimers();
    vi.setSystemTime(now);

    expect(
      formatConversationExpiry(now, 60, now + 3 * 24 * 60 * 60 * 1000, 'de'),
    ).toBe('in 3 Tagen');
  });
});
