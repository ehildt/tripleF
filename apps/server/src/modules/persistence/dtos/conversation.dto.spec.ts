import { VALIDATION_PIPE } from '@triplef/helpers/bootstrap';
import { describe, expect, it } from 'vitest';

import { PruneConversationDto } from './prune-conversation.dto.js';
import { UpsertConversationDto } from './upsert-conversation.dto.js';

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

  it('accepts the current snapshot and remaining request id for pair pruning', async () => {
    const payload = {
      requestId: 'request-2',
      latestRequestId: 'request-1',
      exchangeIds: ['removed-user', 'removed-assistant'],
      content: {
        id: 'conversation-store-id',
        conversationId: 'conversation-id',
        type: 'persistent',
        exchanges: [
          {
            id: 'remaining-exchange',
            role: 'user',
            content: 'Keep this prompt',
            requestId: 'request-1',
          },
        ],
      },
    };

    const transformed = await VALIDATION_PIPE.transform(payload, {
      type: 'body',
      metatype: PruneConversationDto,
    });

    expect(transformed).toMatchObject(payload);
  });

  it('allows request-less legacy pruning but requires exchange IDs', async () => {
    const content = {
      id: 'conversation-store-id',
      conversationId: 'conversation-id',
      exchanges: [],
    };
    const legacyPayload = {
      latestRequestId: 'conversation-id',
      exchangeIds: ['legacy-user', 'legacy-assistant'],
      content,
    };

    await expect(
      VALIDATION_PIPE.transform(legacyPayload, {
        type: 'body',
        metatype: PruneConversationDto,
      }),
    ).resolves.toMatchObject(legacyPayload);
    await expect(
      VALIDATION_PIPE.transform(
        { ...legacyPayload, exchangeIds: [] },
        { type: 'body', metatype: PruneConversationDto },
      ),
    ).rejects.toThrow();
  });

  it('rejects browser-only retention fields in persistent content', async () => {
    await expect(
      VALIDATION_PIPE.transform(
        {
          content: {
            id: 'conversation-store-id',
            conversationId: 'conversation-id',
            exchanges: [],
            expiresAt: 123,
            graceExpiresAt: 456,
          },
        },
        { type: 'body', metatype: UpsertConversationDto },
      ),
    ).rejects.toThrow();
  });
});
