import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { Relay, type RelaySubscription, type Worker } from 'bullmq';

import { QueueConfigService } from '../../../queue/configs/queue-config.service.js';

import {
  type HarnessCancellationMessage,
  HarnessCancellationMessageSchema,
} from './harness-cancellation-relay.service.types.js';

const CANCELLATION_TOPIC = 'jobs.harness.cancel';
const CANCELLATION_NAMESPACE = 'triplef-harness-cancellation';

/** Routes cooperative active-job cancellation through BullMQ's official Relay. */
@Injectable()
export class HarnessCancellationRelayService implements OnModuleDestroy {
  private readonly relay: Relay;
  private subscription?: RelaySubscription;

  constructor(
    queueConfig: QueueConfigService,
    private readonly logger: CoreLoggerService,
  ) {
    this.relay = new Relay({
      connection: queueConfig.config.connection,
      namespace: CANCELLATION_NAMESPACE,
      name: 'harness-cancellation',
    });

    this.relay.on('error', this.handleError);
  }

  /** Subscribe the current Nest worker once to technical-job cancellation. */
  async subscribe(worker: Worker): Promise<void> {
    if (this.subscription) return;

    this.subscription = await this.relay.subscribe(
      CANCELLATION_TOPIC,
      (message) => {
        const parsed = HarnessCancellationMessageSchema.safeParse(message.data);
        if (!parsed.success) {
          this.logger.error(HarnessCancellationRelayService.name, {
            msg: 'Rejected invalid harness cancellation message',
            step: 'cancellation',
          });
          return;
        }

        this.cancelLocally(worker, parsed.data);
      },
    );
  }

  /** Publish one idempotent cancellation command to every subscribed worker. */
  async cancel(message: HarnessCancellationMessage): Promise<void> {
    const payload = HarnessCancellationMessageSchema.parse(message);
    await this.relay.publish(CANCELLATION_TOPIC, payload);
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.subscription?.unsubscribe();
    } catch (error) {
      this.logger.error(HarnessCancellationRelayService.name, {
        msg: 'Harness cancellation Relay unsubscription failed',
        step: 'cancellation',
        err: error instanceof Error ? error : new Error(String(error)),
      });
      throw error;
    } finally {
      this.subscription = undefined;
      this.relay.off('error', this.handleError);
      await this.relay.close();
    }
  }

  private cancelLocally(
    worker: Worker,
    message: HarnessCancellationMessage,
  ): void {
    worker.cancelJob(message.jobId, message.reason);
  }

  private readonly handleError = (error: Error): void => {
    this.logger.error(HarnessCancellationRelayService.name, {
      msg: 'Harness cancellation Relay failed',
      step: 'cancellation',
      err: error,
    });
  };
}
