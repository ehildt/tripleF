import { matchesIfNoneMatch } from './matches-if-none-match.helper.js';

describe('matchesIfNoneMatch', () => {
  it('matches a strong entity tag', () => {
    expect(matchesIfNoneMatch('"abc123"', '"abc123"')).toBe(true);
  });

  it('uses weak comparison', () => {
    expect(matchesIfNoneMatch('W/"abc123"', '"abc123"')).toBe(true);
  });

  it('matches any member of an entity-tag list', () => {
    expect(matchesIfNoneMatch('"old", W/"abc123"', '"abc123"')).toBe(true);
  });

  it('matches the wildcard', () => {
    expect(matchesIfNoneMatch('*', '"abc123"')).toBe(true);
  });

  it('does not match missing or different validators', () => {
    expect(matchesIfNoneMatch(undefined, '"abc123"')).toBe(false);
    expect(matchesIfNoneMatch('"other"', '"abc123"')).toBe(false);
  });
});
