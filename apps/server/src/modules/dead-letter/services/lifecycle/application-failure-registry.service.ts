import { Injectable } from '@nestjs/common';

import type { ApplicationFailureState } from './application-failure-registry.service.types.js';

/** Tracks completed-with-error markers by queue and technical job generation. */
@Injectable()
export class ApplicationFailureRegistryService {
  private readonly applicationFailures = new Map<
    string,
    ApplicationFailureState
  >();

  mark(
    queueName: string,
    jobId: string,
    failedReason: string,
    recorded = false,
  ): void {
    this.applicationFailures.set(this.getJobKey(queueName, jobId), {
      failedReason,
      recorded,
    });
  }

  /** Consume one marker so a completed hook cannot record it twice. */
  take(queueName: string, jobId: string): ApplicationFailureState | undefined {
    const key = this.getJobKey(queueName, jobId);
    const state = this.applicationFailures.get(key);
    if (state !== undefined) this.applicationFailures.delete(key);
    return state;
  }

  clear(queueName: string, jobId: string): void {
    this.applicationFailures.delete(this.getJobKey(queueName, jobId));
  }

  private getJobKey(queueName: string, jobId: string): string {
    return `${queueName}:${jobId}`;
  }
}
