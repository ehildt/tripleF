import { describe, expect, it, vi } from 'vitest';

import type { DatabaseConfig } from '../../database/configs/database-config.adapter.js';

import { ConversationRepository } from './conversation.repository.js';

describe('ConversationRepository', () => {
  it('prunes every session-scoped snapshot and upserts current state atomically', async () => {
    const historicalUpdatedAt = new Date('2026-01-01T00:00:00.000Z');
    const harnessConversation = {
      findMany: vi.fn().mockResolvedValue([
        {
          requestId: 'request-1',
          updatedAt: historicalUpdatedAt,
          content: {
            exchanges: [
              { id: 'keep', requestId: 'request-1' },
              { id: 'remove', requestId: 'request-2' },
            ],
          },
        },
        {
          requestId: 'request-2',
          updatedAt: new Date('2026-01-02T00:00:00.000Z'),
          content: {
            exchanges: [{ id: 'remove', requestId: 'request-2' }],
          },
        },
      ]),
      update: vi.fn().mockResolvedValue(undefined),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      upsert: vi.fn().mockResolvedValue(undefined),
    };
    const transaction = { harnessConversation };
    const prisma = {
      $transaction: vi.fn(
        async (operation: (tx: typeof transaction) => Promise<unknown>) =>
          operation(transaction),
      ),
    };
    const repository = new ConversationRepository({
      url: 'postgresql://unused',
    } as DatabaseConfig);
    Object.assign(repository, { _prisma: prisma });

    await repository.prunePair({
      sessionId: 'session-a',
      conversationId: 'conversation-a',
      requestId: 'request-2',
      latestRequestId: 'request-1',
      exchangeIds: ['remove'],
      title: 'Current title',
      content: {
        title: 'Current title',
        exchanges: [
          { id: 'keep', requestId: 'request-1' },
          { id: 'remove', requestId: 'request-2' },
        ],
      },
    });

    expect(harnessConversation.findMany).toHaveBeenCalledWith({
      where: { sessionId: 'session-a', conversationId: 'conversation-a' },
    });
    expect(harnessConversation.update).toHaveBeenCalledTimes(1);
    expect(harnessConversation.update).toHaveBeenCalledWith({
      where: {
        sessionId_conversationId_requestId: {
          sessionId: 'session-a',
          conversationId: 'conversation-a',
          requestId: 'request-1',
        },
      },
      data: {
        content: {
          exchanges: [{ id: 'keep', requestId: 'request-1' }],
        },
        updatedAt: historicalUpdatedAt,
      },
    });
    expect(harnessConversation.deleteMany).toHaveBeenCalledWith({
      where: {
        sessionId: 'session-a',
        conversationId: 'conversation-a',
        requestId: 'request-2',
      },
    });
    expect(harnessConversation.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          sessionId_conversationId_requestId: {
            sessionId: 'session-a',
            conversationId: 'conversation-a',
            requestId: 'request-1',
          },
        },
        update: {
          title: 'Current title',
          content: {
            title: 'Current title',
            exchanges: [{ id: 'keep', requestId: 'request-1' }],
          },
        },
      }),
    );
  });

  it('prunes legacy pairs by exchange ID without deleting a turn key', async () => {
    const harnessConversation = {
      findMany: vi.fn().mockResolvedValue([
        {
          requestId: 'conversation-legacy',
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          content: {
            exchanges: [{ id: 'legacy-user' }, { id: 'legacy-assistant' }],
          },
        },
      ]),
      update: vi.fn().mockResolvedValue(undefined),
      deleteMany: vi.fn(),
      upsert: vi.fn().mockResolvedValue(undefined),
    };
    const transaction = { harnessConversation };
    const prisma = {
      $transaction: vi.fn(
        async (operation: (tx: typeof transaction) => Promise<unknown>) =>
          operation(transaction),
      ),
    };
    const repository = new ConversationRepository({
      url: 'postgresql://unused',
    } as DatabaseConfig);
    Object.assign(repository, { _prisma: prisma });

    await repository.prunePair({
      sessionId: 'session-legacy',
      conversationId: 'conversation-legacy',
      latestRequestId: 'conversation-legacy',
      exchangeIds: ['legacy-user', 'legacy-assistant'],
      content: { exchanges: [] },
    });

    expect(harnessConversation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ content: { exchanges: [] } }),
      }),
    );
    expect(harnessConversation.deleteMany).not.toHaveBeenCalled();
    expect(harnessConversation.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ content: { exchanges: [] } }),
      }),
    );
  });

  it('restores by mutation recency with deterministic tie-breaking', async () => {
    const harnessConversation = { findMany: vi.fn().mockResolvedValue([]) };
    const repository = new ConversationRepository({
      url: 'postgresql://unused',
    } as DatabaseConfig);
    Object.assign(repository, { _prisma: { harnessConversation } });

    await repository.findManyByConversation('session-b', 'conversation-b');

    expect(harnessConversation.findMany).toHaveBeenCalledWith({
      where: { sessionId: 'session-b', conversationId: 'conversation-b' },
      orderBy: [
        { updatedAt: 'asc' },
        { createdAt: 'asc' },
        { requestId: 'asc' },
      ],
    });
  });
});
