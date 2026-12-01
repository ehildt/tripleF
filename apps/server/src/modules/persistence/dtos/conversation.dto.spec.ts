import { VALIDATION_PIPE } from '@triplef/helpers/bootstrap';
import { describe, expect, it } from 'vitest';

import { UpsertConversationDto } from './conversation.dto.js';

describe('UpsertConversationDto', () => {
  it('accepts the document and merge fields persisted by the dashboard', async () => {
    const payload = {
      content: {
        id: 'conversation-store-id',
        conversationId: 'conversation-id',
        title: 'Persistent conversation',
        type: 'persistent',
        exchanges: [
          {
            id: 'exchange-id',
            role: 'user',
            content: 'Merged prompt',
            status: 'done',
            timestamp: 1,
            activity: { key: 'activity.assembling' },
            mergeOrigin: ['origin-request-id'],
            mergedInto: 'merged-request-id',
            documents: [{ name: 'notes.txt', hash: 'document-hash' }],
          },
        ],
        uploadedDocuments: [
          { name: 'notes.txt', hash: 'document-hash', type: 'text/plain' },
        ],
      },
    };

    const transformed = await VALIDATION_PIPE.transform(payload, {
      type: 'body',
      metatype: UpsertConversationDto,
    });

    expect(transformed.content).toMatchObject(payload.content);
  });
});
