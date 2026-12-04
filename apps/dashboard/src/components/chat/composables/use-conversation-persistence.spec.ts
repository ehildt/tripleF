import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  fetchConversations,
  pruneConversationPair,
  saveConversation,
} from '@/api/conversations.api';
import { createConversation } from '@/stores/chat/conversation/factories/create-conversation.factory';
import { toPersistedConversation } from '@/stores/chat/conversation/helpers/to-persisted-conversation.helper';

import { useConversationPersistence } from './use-conversation-persistence';

vi.mock('@/api/conversations.api', () => ({
  fetchConversations: vi.fn(),
  saveConversation: vi.fn(),
  pruneConversationPair: vi.fn(),
  deleteConversation: vi.fn(),
}));

const temporaryConversationsMock = vi.hoisted(() => {
  const rows = new Map<string, string>();
  const read = (id: string) =>
    rows.has(id) ? JSON.parse(rows.get(id)!) : undefined;
  const write = async (row: { conversationId: string }) => {
    rows.set(row.conversationId, JSON.stringify(row));
    return row.conversationId;
  };
  const remove = async (id: string) => {
    rows.delete(id);
  };
  const removeMany = async (ids: string[]) => {
    ids.forEach((id) => rows.delete(id));
  };
  const table = {
    toArray: vi.fn(async () =>
      [...rows.values()].map((raw) => JSON.parse(raw)),
    ),
    get: vi.fn(async (id: string) => read(id)),
    put: vi.fn(write),
    delete: vi.fn(remove),
    bulkDelete: vi.fn(removeMany),
    clear: () => rows.clear(),
    snapshot: () =>
      Object.fromEntries([...rows].map(([id, raw]) => [id, JSON.parse(raw)])),
  };
  return {
    table,
    reset: () => {
      table.put.mockImplementation(write);
      table.delete.mockImplementation(remove);
      table.bulkDelete.mockImplementation(removeMany);
    },
  };
});

vi.mock(
  '@/components/chat/composables/persistence/temporary-conversations.db',
  () => ({
    temporaryConversationsDb: {
      temporaryConversations: temporaryConversationsMock.table,
    },
  }),
);

const mockedFetchConversations = vi.mocked(fetchConversations);
const mockedSaveConversation = vi.mocked(saveConversation);
const mockedPruneConversationPair = vi.mocked(pruneConversationPair);

describe('useConversationPersistence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    temporaryConversationsMock.table.clear();
    localStorage.removeItem('socket-conversation-id');
    temporaryConversationsMock.reset();
    mockedFetchConversations.mockResolvedValue([]);
    mockedSaveConversation.mockResolvedValue(undefined);
    mockedPruneConversationPair.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('coalesces adjacent queued local saves and persists the latest plain snapshot', async () => {
    const persistence = useConversationPersistence();
    const conversation = createConversation('New chat', {
      conversationId: 'local-coalesce',
    });

    void persistence.persistConversation(conversation);
    conversation.title = 'Intermediate';
    void persistence.persistConversation(conversation);
    conversation.title = 'Latest';
    void persistence.persistConversation(conversation);
    await persistence.whenConversationPersistenceSettled(
      conversation.conversationId,
    );

    expect(temporaryConversationsMock.table.put).toHaveBeenCalledTimes(2);
    expect(
      temporaryConversationsMock.table.snapshot()[conversation.conversationId]
        .title,
    ).toBe('Latest');
  });

  it('serializes persistent writes and sends the latest queued state', async () => {
    const persistence = useConversationPersistence();
    const conversation = createConversation('New chat', {
      conversationId: 'server-ordered',
      type: 'persistent',
      expiresAt: 123,
      graceExpiresAt: 456,
    });
    let finishFirst!: () => void;
    mockedSaveConversation
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishFirst = resolve;
          }),
      )
      .mockResolvedValue(undefined);

    void persistence.persistConversation(conversation);
    conversation.title = 'Latest server title';
    void persistence.persistConversation(conversation);
    expect(mockedSaveConversation).toHaveBeenCalledTimes(1);

    finishFirst();
    await persistence.whenConversationPersistenceSettled(
      conversation.conversationId,
    );

    expect(mockedSaveConversation).toHaveBeenCalledTimes(2);
    expect(mockedSaveConversation.mock.calls[1][3].title).toBe(
      'Latest server title',
    );
    expect(mockedSaveConversation.mock.calls[1][3]).not.toHaveProperty(
      'expiresAt',
    );
    expect(mockedSaveConversation.mock.calls[1][3]).not.toHaveProperty(
      'graceExpiresAt',
    );
  });

  it('does not coalesce saves across a local deletion barrier', async () => {
    const persistence = useConversationPersistence();
    const conversation = createConversation('Before', {
      conversationId: 'local-barrier',
    });
    const operations: string[] = [];
    temporaryConversationsMock.table.put.mockImplementation(async (row) => {
      operations.push(`put:${row.conversationId}`);
      return row.conversationId;
    });
    temporaryConversationsMock.table.delete.mockImplementation(async (id) => {
      operations.push(`delete:${id}`);
    });

    void persistence.persistConversation(conversation);
    void persistence.removeConversationLocally(conversation.conversationId);
    conversation.title = 'After';
    void persistence.persistConversation(conversation);
    await persistence.whenConversationPersistenceSettled(
      conversation.conversationId,
    );

    expect(operations).toEqual([
      'put:local-barrier',
      'delete:local-barrier',
      'put:local-barrier',
    ]);
    expect(temporaryConversationsMock.table.put).toHaveBeenCalledTimes(2);
  });

  it('does not coalesce across storage types and rejects strict failed saves', async () => {
    const persistence = useConversationPersistence();
    const conversation = createConversation('Local snapshot', {
      conversationId: 'conversion-order',
    });
    let finishLocalWrite!: () => void;
    temporaryConversationsMock.table.put.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          finishLocalWrite = () => resolve(conversation.conversationId);
        }),
    );
    mockedSaveConversation.mockRejectedValueOnce(new Error('save failed'));

    const localWrite = persistence.persistConversation(conversation, true);
    conversation.type = 'persistent';
    const serverWrite = persistence.persistConversation(conversation, true);
    conversation.type = 'temporary';
    conversation.title = 'Surviving local snapshot';
    const survivingWrite = persistence.persistConversation(conversation, true);

    finishLocalWrite();
    await localWrite;
    await expect(serverWrite).rejects.toThrow('save failed');
    await survivingWrite;

    expect(mockedSaveConversation).toHaveBeenCalledTimes(1);
    expect(temporaryConversationsMock.table.put).toHaveBeenCalledTimes(2);
    expect(
      temporaryConversationsMock.table.snapshot()[conversation.conversationId]
        .title,
    ).toBe('Surviving local snapshot');
  });

  it('loads expired temporary conversations and initializes their grace period', async () => {
    const persistence = useConversationPersistence();
    const now = 10_000_000;
    vi.useFakeTimers();
    vi.setSystemTime(now);
    mockedFetchConversations.mockResolvedValue([
      {
        id: 'persistent-stub',
        conversationId: 'persistent-stub',
        type: 'persistent',
      } as never,
      {
        id: 'ignored-temporary',
        conversationId: 'ignored-temporary',
        type: 'temporary',
      } as never,
    ]);
    const fresh = toPersistedConversation(
      createConversation('Fresh', {
        conversationId: 'temporary-fresh',
        updatedAt: now,
      }),
    );
    fresh.updatedAt = now;
    const expired = toPersistedConversation(
      createConversation('Expired', {
        conversationId: 'temporary-expired',
      }),
    );
    expired.updatedAt = 0;
    await temporaryConversationsMock.table.put(fresh);
    await temporaryConversationsMock.table.put(expired);
    vi.clearAllMocks();
    mockedFetchConversations.mockResolvedValue([
      {
        id: 'persistent-stub',
        conversationId: 'persistent-stub',
        type: 'persistent',
      } as never,
      {
        id: 'ignored-temporary',
        conversationId: 'ignored-temporary',
        type: 'temporary',
      } as never,
    ]);

    const loaded = await persistence.loadConversations(60);

    expect(loaded.map((conversation) => conversation.conversationId)).toEqual([
      'temporary-fresh',
      'temporary-expired',
      'persistent-stub',
    ]);
    expect(loaded[2].loaded).toBe(false);
    expect(loaded[1].graceExpiresAt).toBe(now + 24 * 60 * 60 * 1000);
    expect(
      temporaryConversationsMock.table.snapshot()['temporary-expired']
        .graceExpiresAt,
    ).toBe(now + 24 * 60 * 60 * 1000);
    expect(temporaryConversationsMock.table.bulkDelete).not.toHaveBeenCalled();
  });

  it('prunes a temporary row only after its stored grace deadline', async () => {
    const persistence = useConversationPersistence();
    const now = 20_000_000;
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const expired = toPersistedConversation(
      createConversation('Expired', {
        conversationId: 'temporary-grace',
        expiresAt: now - 2_000,
        graceExpiresAt: now + 1_000,
      }),
    );
    await temporaryConversationsMock.table.put(expired);

    const duringGrace = await persistence.loadConversations(60);
    expect(
      duringGrace.map((conversation) => conversation.conversationId),
    ).toEqual(['temporary-grace']);
    expect(temporaryConversationsMock.table.bulkDelete).not.toHaveBeenCalled();

    vi.setSystemTime(now + 1_000);
    const afterGrace = await persistence.loadConversations(60);
    expect(afterGrace).toEqual([]);
    expect(temporaryConversationsMock.table.bulkDelete).toHaveBeenCalledWith([
      'temporary-grace',
    ]);
  });

  it('captures the session for each queued persistent write', async () => {
    const persistence = useConversationPersistence();
    const conversation = createConversation('Session scoped', {
      conversationId: 'session-write-capture',
      type: 'persistent',
    });
    localStorage.setItem('socket-conversation-id', 'session-a');
    let finishFirst!: () => void;
    mockedSaveConversation.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishFirst = resolve;
        }),
    );

    void persistence.persistConversation(conversation);
    localStorage.setItem('socket-conversation-id', 'session-b');
    conversation.title = 'Second session';
    void persistence.persistConversation(conversation);
    finishFirst();
    await persistence.whenConversationPersistenceSettled(
      conversation.conversationId,
    );

    expect(mockedSaveConversation).toHaveBeenCalledTimes(2);
    expect(mockedSaveConversation.mock.calls[0][0]).toBe('session-a');
    expect(mockedSaveConversation.mock.calls[1][0]).toBe('session-b');
  });

  it('sends a strict pruned snapshot to the persistent pair endpoint', async () => {
    const persistence = useConversationPersistence();
    const conversation = createConversation('Pruned', {
      conversationId: 'persistent-prune',
      type: 'persistent',
      exchanges: [
        {
          id: 'remaining',
          role: 'user',
          content: 'Keep',
          requestId: 'request-1',
          status: 'done',
          timestamp: 1,
        },
      ],
    });
    conversation.updatedAt = 100;

    await persistence.prunePersistentConversationPair(
      conversation,
      'request-2',
      ['removed-user', 'removed-assistant'],
    );

    expect(mockedPruneConversationPair).toHaveBeenCalledWith({
      sessionId: expect.any(String),
      conversationId: 'persistent-prune',
      requestId: 'request-2',
      latestRequestId: 'request-1',
      exchangeIds: ['removed-user', 'removed-assistant'],
      content: expect.objectContaining({
        exchanges: [expect.objectContaining({ id: 'remaining' })],
      }),
    });

    mockedPruneConversationPair.mockRejectedValueOnce(new Error('offline'));
    await expect(
      persistence.prunePersistentConversationPair(conversation, 'request-2', [
        'removed-user',
        'removed-assistant',
      ]),
    ).rejects.toThrow('offline');
  });

  it('prefers a persistent server copy over its stale local copy', async () => {
    const persistence = useConversationPersistence();
    const local = toPersistedConversation(
      createConversation('Stale local', { conversationId: 'shared-id' }),
    );
    await temporaryConversationsMock.table.put(local);
    mockedFetchConversations.mockResolvedValue([
      {
        id: 'shared-id',
        conversationId: 'shared-id',
        type: 'persistent',
      } as never,
    ]);

    const loaded = await persistence.loadConversations(60);

    expect(loaded).toHaveLength(1);
    expect(loaded[0]).toMatchObject({
      conversationId: 'shared-id',
      type: 'persistent',
      loaded: false,
    });
    expect(temporaryConversationsMock.table.bulkDelete).toHaveBeenCalledWith([
      'shared-id',
    ]);
  });

  it('reads a saved temporary conversation for restore detection', async () => {
    const persistence = useConversationPersistence();
    const persisted = toPersistedConversation(
      createConversation('Saved', { conversationId: 'saved-local' }),
    );
    await temporaryConversationsMock.table.put(persisted);

    await expect(
      persistence.loadTemporaryConversation('saved-local'),
    ).resolves.toMatchObject({ conversationId: 'saved-local' });
    await expect(
      persistence.loadTemporaryConversation('missing-local'),
    ).resolves.toBeUndefined();
  });
});
