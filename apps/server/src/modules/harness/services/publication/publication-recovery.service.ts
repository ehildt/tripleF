import { InjectQueue } from '@nestjs/bullmq';
import {
  Injectable,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { Queue } from 'bullmq';

import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import { HarnessQueueService } from '../queue/harness-queue.service.js';
import { RunRetentionRepository } from '../runs/retention/run-retention.repository.js';

import { OutboxRelayService } from './outbox-relay.service.js';
import type { HarnessPublicationRecoverySource } from './publication-recovery.service.types.js';

/** Reconciles durable publication at startup and event-based reconnects. */
@Injectable()
export class PublicationRecoveryService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private backend?: ReturnType<Queue['getBackend']>;
  private inFlight?: Promise<void>;
  private queuedSource?: HarnessPublicationRecoverySource;
  private queuedCancellationRecovery = false;

  constructor(
    @InjectQueue(HARNESS_QUEUE) private readonly queue: Queue,
    private readonly relay: OutboxRelayService,
    private readonly retention: RunRetentionRepository,
    private readonly queueService: HarnessQueueService,
    private readonly logger: CoreLoggerService,
  ) {}

  private readonly handleReady = (): void => {
    void this.reconcile('reconnect').catch(() => undefined);
  };

  async onApplicationBootstrap(): Promise<void> {
    this.backend = this.queue.getBackend();
    this.backend.on('ready', this.handleReady);
    await this.reconcile('startup').catch(() => undefined);
  }

  async onModuleDestroy(): Promise<void> {
    this.backend?.off('ready', this.handleReady);
    this.backend = undefined;
    await this.inFlight;
  }

  /** Share one recovery pass; a later ready/startup signal can reconcile again. */
  reconcile(source: HarnessPublicationRecoverySource): Promise<void> {
    if (this.inFlight) {
      if (source !== 'commit') this.queuedCancellationRecovery = true;
      if (this.queuedSource === 'commit' || source === 'commit')
        this.queuedSource = 'commit';
      else this.queuedSource = source;
      return this.inFlight;
    }

    const operation = this.run(source).finally(() => {
      if (this.inFlight !== operation) return;
      this.inFlight = undefined;
      const queued = this.queuedSource;
      this.queuedSource = undefined;
      if (queued) return this.reconcile(queued);
    });

    this.inFlight = operation;
    return operation;
  }

  private async run(source: HarnessPublicationRecoverySource): Promise<void> {
    let current: HarnessPublicationRecoverySource | undefined = source;
    while (current) {
      this.queuedSource = undefined;
      const recoverCancellation =
        current !== 'commit' || this.queuedCancellationRecovery;
      this.queuedCancellationRecovery = false;
      if (recoverCancellation) await this.recoverCancellation();
      await this.reconcileRetention();
      try {
        await this.relay.relayPending();
      } catch (error: unknown) {
        this.logger.error(PublicationRecoveryService.name, {
          msg: 'Harness outbox reconciliation failed',
          source: current,
          error: error instanceof Error ? error : new Error(String(error)),
        });
        if (current === 'commit') throw error;
      }
      current = this.queuedSource;
    }
  }

  private async recoverCancellation(): Promise<void> {
    try {
      await this.queueService.recoverCancellation();
    } catch (error) {
      this.logger.error(PublicationRecoveryService.name, {
        msg: 'Harness cancellation recovery failed',
        error: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  private async reconcileRetention(): Promise<void> {
    try {
      await this.retention.deleteExpiredFinished();
    } catch (error) {
      this.logger.error(PublicationRecoveryService.name, {
        msg: 'Harness run retention failed',
        error: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }
}
