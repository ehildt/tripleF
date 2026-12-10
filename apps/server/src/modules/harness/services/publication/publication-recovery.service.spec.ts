import { EventEmitter } from 'node:events';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HarnessQueueService } from '../queue/harness-queue.service.js';
import { RunRetentionRepository } from '../runs/retention/run-retention.repository.js';

import { OutboxRelayService } from './outbox-relay.service.js';
import { PublicationRecoveryService } from './publication-recovery.service.js';

describe('PublicationRecoveryService', () => {
  const backend = new EventEmitter();
  const queue = { getBackend: vi.fn().mockReturnValue(backend) };
  const relay = { relayPending: vi.fn() };
  const retention = { deleteExpiredFinished: vi.fn() };
  const queueService = { recoverCancellation: vi.fn() };
  const logger = { error: vi.fn() };
  const service = new PublicationRecoveryService(
    queue as never,
    relay as unknown as OutboxRelayService,
    retention as unknown as RunRetentionRepository,
    queueService as unknown as HarnessQueueService,
    logger as never,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    backend.removeAllListeners();
    relay.relayPending.mockResolvedValue(undefined);
    retention.deleteExpiredFinished.mockResolvedValue(0);
    queueService.recoverCancellation.mockResolvedValue(undefined);
  });

  it('reconciles at bootstrap and on the backend ready event', async () => {
    await service.onApplicationBootstrap();
    expect(relay.relayPending).toHaveBeenCalledTimes(1);

    backend.emit('ready');

    await vi.waitFor(() => {
      expect(relay.relayPending).toHaveBeenCalledTimes(2);
    });
    await service.onModuleDestroy();
  });

  it('recovers cancellation on reconnect but not on every commit', async () => {
    await service.reconcile('commit');
    expect(queueService.recoverCancellation).not.toHaveBeenCalled();

    await service.reconcile('reconnect');

    expect(queueService.recoverCancellation).toHaveBeenCalledOnce();
    expect(retention.deleteExpiredFinished).toHaveBeenCalledTimes(2);
  });

  it('does not let cancellation or retention failures block outbox relay', async () => {
    queueService.recoverCancellation.mockRejectedValue(
      new Error('cancel recovery unavailable'),
    );
    retention.deleteExpiredFinished.mockRejectedValue(
      new Error('retention unavailable'),
    );

    await service.reconcile('reconnect');

    expect(relay.relayPending).toHaveBeenCalledOnce();
    expect(logger.error).toHaveBeenCalledWith(
      PublicationRecoveryService.name,
      expect.objectContaining({ msg: 'Harness cancellation recovery failed' }),
    );
    expect(logger.error).toHaveBeenCalledWith(
      PublicationRecoveryService.name,
      expect.objectContaining({ msg: 'Harness run retention failed' }),
    );
  });

  it('preserves reconnect cancellation recovery when a commit takes priority', async () => {
    let finish!: () => void;
    relay.relayPending
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
      )
      .mockResolvedValueOnce(undefined);

    const first = service.reconcile('startup');
    await vi.waitFor(() => expect(relay.relayPending).toHaveBeenCalledOnce());
    void service.reconcile('reconnect');
    void service.reconcile('commit');
    finish();
    await first;

    expect(queueService.recoverCancellation).toHaveBeenCalledTimes(2);
    expect(relay.relayPending).toHaveBeenCalledTimes(2);
  });

  it('shares one active reconciliation across concurrent signals', async () => {
    let finish!: () => void;
    relay.relayPending.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );

    const first = service.reconcile('startup');
    const second = service.reconcile('reconnect');

    expect(second).toBe(first);
    await vi.waitFor(() => {
      expect(relay.relayPending).toHaveBeenCalledTimes(1);
    });
    finish();
    await first;
    expect(relay.relayPending).toHaveBeenCalledTimes(2);
  });

  it('runs a coalesced trailing pass when ready arrives during a failure', async () => {
    const error = new Error('reconnecting relay failed');
    let fail!: (reason: Error) => void;
    relay.relayPending
      .mockReturnValueOnce(
        new Promise<void>((_resolve, reject) => {
          fail = reject;
        }),
      )
      .mockResolvedValueOnce(undefined);

    const first = service.reconcile('startup');
    const trailing = service.reconcile('reconnect');
    expect(trailing).toBe(first);
    fail(error);
    await first;

    expect(relay.relayPending).toHaveBeenCalledTimes(2);
    expect(logger.error).toHaveBeenCalledWith(
      PublicationRecoveryService.name,
      expect.objectContaining({ source: 'startup', error }),
    );
  });

  it('drains and awaits a ready signal received during Promise finalization', async () => {
    let finish!: () => void;
    let finishTrailing!: () => void;
    const pass = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const trailingPass = new Promise<void>((resolve) => {
      finishTrailing = resolve;
    });
    relay.relayPending
      .mockReturnValueOnce(pass)
      .mockReturnValueOnce(trailingPass);

    const first = service.reconcile('startup');
    let firstResolved = false;
    let shutdownResolved = false;
    void first.then(() => {
      firstResolved = true;
    });
    const shutdown = service.onModuleDestroy().then(() => {
      shutdownResolved = true;
    });
    void pass.then(() => service.reconcile('reconnect'));
    finish();

    await vi.waitFor(() => {
      expect(relay.relayPending).toHaveBeenCalledTimes(2);
    });
    expect(firstResolved).toBe(false);
    expect(shutdownResolved).toBe(false);

    finishTrailing();
    await first;
    await shutdown;
  });

  it('logs reconciliation failures and permits a later ready signal', async () => {
    const error = new Error('relay failed');
    relay.relayPending.mockRejectedValueOnce(error);

    await expect(service.reconcile('startup')).resolves.toBeUndefined();

    expect(logger.error).toHaveBeenCalledWith(
      PublicationRecoveryService.name,
      expect.objectContaining({ source: 'startup', error }),
    );
    await service.reconcile('reconnect');
    expect(relay.relayPending).toHaveBeenCalledTimes(2);
  });

  it('propagates commit-scoped relay failure so BullMQ can retry', async () => {
    const error = new Error('transient relay failure');
    relay.relayPending.mockRejectedValueOnce(error);

    await expect(service.reconcile('commit')).rejects.toBe(error);
    expect(logger.error).toHaveBeenCalledWith(
      PublicationRecoveryService.name,
      expect.objectContaining({ source: 'commit', error }),
    );
    await expect(service.reconcile('startup')).resolves.toBeUndefined();
  });

  it('never downgrades a queued commit to reconnect priority', async () => {
    const error = new Error('trailing commit relay failed');
    let finish!: () => void;
    relay.relayPending
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
      )
      .mockRejectedValueOnce(error);
    const first = service.reconcile('startup');
    const commit = service.reconcile('commit');
    const reconnect = service.reconcile('reconnect');
    const rejection = expect(first).rejects.toBe(error);

    finish();

    await rejection;
    expect(commit).toBe(first);
    expect(reconnect).toBe(first);
    expect(relay.relayPending).toHaveBeenCalledTimes(2);
    expect(logger.error).toHaveBeenCalledWith(
      PublicationRecoveryService.name,
      expect.objectContaining({ source: 'commit', error }),
    );
  });

  it('keeps bootstrap non-throwing when a coalesced commit rejects', async () => {
    const error = new Error('coalesced commit relay failed');
    let finish!: () => void;
    relay.relayPending
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
      )
      .mockRejectedValueOnce(error);
    const bootstrap = service.onApplicationBootstrap();
    const commit = service.reconcile('commit');
    const rejection = expect(commit).rejects.toBe(error);

    finish();

    await rejection;
    await expect(bootstrap).resolves.toBeUndefined();
    await service.onModuleDestroy();
  });

  it('removes the ready listener on shutdown', async () => {
    await service.onApplicationBootstrap();
    await service.onModuleDestroy();
    relay.relayPending.mockClear();

    backend.emit('ready');
    await Promise.resolve();

    expect(relay.relayPending).not.toHaveBeenCalled();
  });
});
