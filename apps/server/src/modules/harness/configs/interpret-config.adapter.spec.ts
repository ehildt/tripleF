import { InterpretConfigAdapter } from './interpret-config.adapter.js';
import { DEFAULT_INTERPRET_MAX_ATTEMPTS } from './interpret-config.constant.js';

describe('InterpretConfigAdapter', () => {
  it('uses three total attempts by default', () => {
    expect(InterpretConfigAdapter({})).toEqual({
      maxAttempts: DEFAULT_INTERPRET_MAX_ATTEMPTS,
    });
  });

  it('reads the environment-backed attempt limit', () => {
    expect(
      InterpretConfigAdapter({ HARNESS_INTERPRET_MAX_ATTEMPTS: '5' }),
    ).toEqual({ maxAttempts: 5 });
  });

  it('falls back to the default for a non-numeric value', () => {
    expect(
      InterpretConfigAdapter({ HARNESS_INTERPRET_MAX_ATTEMPTS: 'invalid' }),
    ).toEqual({ maxAttempts: DEFAULT_INTERPRET_MAX_ATTEMPTS });
  });
});
