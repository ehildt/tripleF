import { describe, expect, it } from 'vitest';

import { TEMPORARY_WARNING_WINDOW_MS } from '../temporary-conversation-retention.constant';
import { getTemporaryRetentionState } from './get-temporary-retention-state.helper';

const now = 10_000_000_000;
const retentionMinutes = 60;
const updatedAt = now - 2 * 60 * 60 * 1000;

describe('getTemporaryRetentionState', () => {
  it('marks only temporary conversations in their final 24 hours as warning', () => {
    const expiry = updatedAt + retentionMinutes * 60 * 1000;
    const conversation = { type: 'temporary' as const, updatedAt };

    expect(
      getTemporaryRetentionState(
        conversation,
        retentionMinutes,
        expiry - TEMPORARY_WARNING_WINDOW_MS - 1,
      ),
    ).toBe('active');
    expect(
      getTemporaryRetentionState(
        conversation,
        retentionMinutes,
        expiry - TEMPORARY_WARNING_WINDOW_MS,
      ),
    ).toBe('warning');
    expect(
      getTemporaryRetentionState(
        { ...conversation, type: 'persistent' },
        retentionMinutes,
        expiry,
      ),
    ).toBe('active');
  });

  it('locks expired rows and honors a stored grace deadline', () => {
    const expired = {
      type: 'temporary' as const,
      updatedAt: 0,
      expiresAt: now - 1,
    };

    expect(getTemporaryRetentionState(expired, retentionMinutes, now)).toBe(
      'locked',
    );
    expect(
      getTemporaryRetentionState(
        { ...expired, graceExpiresAt: now + 1 },
        retentionMinutes,
        now,
      ),
    ).toBe('locked');
    expect(
      getTemporaryRetentionState(
        { ...expired, graceExpiresAt: now },
        retentionMinutes,
        now,
      ),
    ).toBe('prunable');
  });

  it('gives zero-retention and legacy rows a locked grace state', () => {
    expect(
      getTemporaryRetentionState({ type: 'temporary', updatedAt: now }, 0, now),
    ).toBe('locked');
    expect(
      getTemporaryRetentionState(
        { type: undefined, updatedAt: 0 } as never,
        retentionMinutes,
        now,
      ),
    ).toBe('locked');
  });
});
