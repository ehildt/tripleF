import { resolveFinalContentError } from './resolve-final-content-error.helper.js';

describe('resolveFinalContentError', () => {
  it('distinguishes missing and empty responses', () => {
    expect(resolveFinalContentError(undefined)).toBe(
      'No response content produced',
    );
    expect(resolveFinalContentError('')).toBe(
      'The model returned an empty response',
    );
  });

  it('accepts non-empty terminal content', () => {
    expect(resolveFinalContentError('response')).toBeUndefined();
  });
});
