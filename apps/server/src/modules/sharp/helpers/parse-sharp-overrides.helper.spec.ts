import { parseSharpOverrides } from './parse-sharp-overrides.helper.js';

describe('parseSharpOverrides', () => {
  it('accepts a valid partial persisted patch', () => {
    expect(
      parseSharpOverrides({
        enabled: false,
        resize: { maxWidth: 512, maxHeight: null },
        parameters: { blurSigma: 2 },
      }),
    ).toEqual({
      enabled: false,
      resize: { maxWidth: 512, maxHeight: null },
      parameters: { blurSigma: 2 },
    });
  });

  it('rejects values outside the preprocessing bounds', () => {
    expect(parseSharpOverrides({ parameters: { blurSigma: 11 } })).toBeNull();
  });

  it('rejects unknown persisted fields', () => {
    expect(parseSharpOverrides({ unexpected: true })).toBeNull();
  });

  it('rejects non-object persisted values', () => {
    expect(parseSharpOverrides(null)).toBeNull();
    expect(parseSharpOverrides([])).toBeNull();
  });
});
