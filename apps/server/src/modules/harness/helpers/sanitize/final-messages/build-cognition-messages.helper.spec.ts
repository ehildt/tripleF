import { describe, expect, it } from 'vitest';

import { buildCognitionMessages } from './build-cognition-messages.helper.js';

describe('buildCognitionMessages', () => {
  it('returns no messages for empty cognition', () => {
    expect(
      buildCognitionMessages({
        insights: [],
        convictions: [],
        episodes: [],
        clusters: [],
      }),
    ).toEqual([]);
  });

  it('trims populated persona/profile fields and preserves lane order', () => {
    const messages = buildCognitionMessages({
      persona: '  You are F.  ',
      corrections: '  Avoid emojis.  ',
      profile: '  {"likes":["cars"]}  ',
      insights: ['insight'],
      convictions: ['conviction'],
      episodes: ['episode'],
      clusters: ['cluster'],
    });

    expect(
      messages.map((message) => String(message.content).split('\n')[0]),
    ).toEqual([
      '[YOUR IDENTITY — WHO YOU ARE TO THIS USER]',
      '[YOUR LEARNED RULES — CORRECTIONS THE USER TAUGHT YOU]',
      '[YOUR PROFILE OF THIS USER — YOUR DERIVED UNDERSTANDING; INFORMS, NEVER QUOTES]',
      '[RELEVANT PRIVATE COGNITION — DERIVED, NEVER VERBATIM]',
      '[YOUR CONVICTIONS — SYNTHESIZED, HOLD LOOSELY]',
      '[RECENT CONVERSATIONS — YOUR SHORT-TERM MEMORY OF PAST TURNS]',
      "[TOPIC CONTEXT — CLUSTERS OF THIS USER'S MEMORY]",
    ]);
    expect(String(messages[0].content)).toContain('You are F.');
    expect(String(messages[2].content)).toContain('{"likes":["cars"]}');
  });
});
