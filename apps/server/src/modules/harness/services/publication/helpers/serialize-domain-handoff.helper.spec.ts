import { describe, expect, it } from 'vitest';

import { HARNESS_HANDOFF_MAX_BYTES } from '../publication.constant.js';

import { serializeDomainHandoff } from './serialize-domain-handoff.helper.js';

describe('serializeDomainHandoff', () => {
  it('accepts a JSON payload at the exact UTF-8 byte limit', () => {
    const output = 'x'.repeat(HARNESS_HANDOFF_MAX_BYTES - 2);

    expect(Buffer.byteLength(serializeDomainHandoff(output), 'utf8')).toBe(
      HARNESS_HANDOFF_MAX_BYTES,
    );
  });

  it('rejects a payload above the byte limit', () => {
    expect(() =>
      serializeDomainHandoff('x'.repeat(HARNESS_HANDOFF_MAX_BYTES - 1)),
    ).toThrow(`exceeds ${HARNESS_HANDOFF_MAX_BYTES} bytes`);
  });

  it('measures multibyte content as UTF-8 rather than string length', () => {
    const output = 'é'.repeat(HARNESS_HANDOFF_MAX_BYTES / 2);

    expect(output.length + 2).toBeLessThan(HARNESS_HANDOFF_MAX_BYTES);
    expect(() => serializeDomainHandoff(output)).toThrow('exceeds');
  });

  it('rejects a value that JSON cannot represent', () => {
    expect(() => serializeDomainHandoff(undefined)).toThrow(
      'must be JSON serializable',
    );
  });
});
