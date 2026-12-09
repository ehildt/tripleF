import { mapStructuredReferences } from './map-structured-references.helper.js';

describe('mapStructuredReferences', () => {
  it('returns an encyclopedia document when present', () => {
    const document = { url: 'https://example.com/doc', content: 'Full text' };

    expect(
      mapStructuredReferences({
        toolName: 'encyclopedia-read',
        result: { document },
      }),
    ).toEqual([document]);
  });

  it('returns no reference for an empty encyclopedia read', () => {
    expect(
      mapStructuredReferences({
        toolName: 'encyclopedia-read',
        result: {},
      }),
    ).toEqual([]);
  });

  it('preserves an unmapped fetched payload', () => {
    const fetched = { url: 'https://example.com', content: 'Full article' };
    expect(
      mapStructuredReferences({ toolName: 'webFetch', result: fetched }),
    ).toEqual([fetched]);
  });
});
