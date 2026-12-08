import { describe, expect, it } from 'vitest';

import { buildImageContextMessages } from './build-image-context-messages.helper.js';

describe('buildImageContextMessages', () => {
  it('retains the image turn, tool context, and verified available images', () => {
    const result = buildImageContextMessages(
      [
        { role: 'system', content: 'Base' },
        { role: 'system', content: '[TOOL CONTEXT]\nresults' },
        {
          role: 'user',
          content: 'Describe this',
          images: [Buffer.from('image')],
        },
      ],
      [{ url: 'https://example.com/image.png' }],
    );

    expect(result.map(({ role }) => role)).toEqual([
      'user',
      'system',
      'system',
    ]);
    expect(result[0].content).toBe('Describe this');
    expect(result[1].content).toContain('[TOOL CONTEXT]');
    expect(result[2].content).toContain('example.com/image.png');
  });

  it('falls back to the latest user text and omits empty media context', () => {
    expect(
      buildImageContextMessages([
        { role: 'user', content: 'Earlier' },
        { role: 'user', content: 'Latest' },
      ]),
    ).toEqual([{ role: 'user', content: 'Latest' }]);
  });
});
