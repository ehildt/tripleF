import type { DomainUnitContext } from '../../registry/domain-unit-context.model.js';

import { mapVisionProcessedMedia } from './map-vision-processed-media.helper.js';

describe('mapVisionProcessedMedia', () => {
  it('uses the original attachment as source and falls back to the processed URL', () => {
    const ctx = {
      sessionId: 'session-1',
      filters: { conversationId: 'conversation-1' },
      attachments: [
        { name: 'image.png', type: 'image/png', hash: 'original-hash' },
      ],
    } as DomainUnitContext;

    expect(
      mapVisionProcessedMedia({
        ctx,
        entries: [
          {
            name: 'image.png',
            type: 'image/png',
            hash: 'resized-hash',
            variant: 'original',
          },
          {
            name: 'other.png',
            type: 'image/png',
            hash: 'other-hash',
            variant: 'grayscale',
          },
        ],
        buildFileUrl: (_session, _conversation, hash) => `/storage/${hash}`,
      }),
    ).toEqual([
      {
        sourceRef: '/storage/original-hash',
        url: '/storage/resized-hash',
        name: 'image.png',
        hash: 'resized-hash',
        mimeType: 'image/png',
        variant: 'original',
      },
      {
        sourceRef: '/storage/other-hash',
        url: '/storage/other-hash',
        name: 'other.png',
        hash: 'other-hash',
        mimeType: 'image/png',
        variant: 'grayscale',
      },
    ]);
  });
});
