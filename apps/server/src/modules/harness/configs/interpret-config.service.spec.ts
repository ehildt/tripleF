import { beforeEach, describe, expect, it, vi } from 'vitest';

import { InterpretConfigService } from './interpret-config.service.js';

describe('InterpretConfigService', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns the validated default', () => {
    expect(new InterpretConfigService().config).toEqual({ maxAttempts: 3 });
  });

  it('returns a validated environment override', () => {
    vi.stubEnv('HARNESS_INTERPRET_MAX_ATTEMPTS', '4');
    expect(new InterpretConfigService().config).toEqual({ maxAttempts: 4 });
  });

  it.each(['0', '11', '1.5'])('rejects invalid limit %s', (value) => {
    vi.stubEnv('HARNESS_INTERPRET_MAX_ATTEMPTS', value);
    expect(() => new InterpretConfigService().config).toThrow(
      /Schema violation/,
    );
  });
});
