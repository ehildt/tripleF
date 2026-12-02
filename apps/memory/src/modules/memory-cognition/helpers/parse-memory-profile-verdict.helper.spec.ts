import { describe, expect, it } from 'vitest';

import { parseMemoryProfileVerdict } from './parse-memory-profile-verdict.helper.js';

describe('parseMemoryProfileVerdict', () => {
  it('returns undefined for empty text', () => {
    expect(parseMemoryProfileVerdict(undefined)).toBeUndefined();
    expect(parseMemoryProfileVerdict('  ')).toBeUndefined();
  });

  it('returns undefined for malformed JSON', () => {
    expect(parseMemoryProfileVerdict('not json')).toBeUndefined();
  });

  it('returns undefined for a schema violation', () => {
    expect(
      parseMemoryProfileVerdict(
        JSON.stringify({ profile: null, insights: [{ text: 42 }] }),
      ),
    ).toBeUndefined();
  });

  it('returns the validated and normalized profile verdict', () => {
    expect(
      parseMemoryProfileVerdict(
        JSON.stringify({
          profile: null,
          insights: ['The user prefers concise answers'],
          episode: 'The user stated their response-style preference.',
        }),
      ),
    ).toEqual({
      profile: null,
      insights: [{ text: 'The user prefers concise answers' }],
      episode: 'The user stated their response-style preference.',
    });
  });
});
