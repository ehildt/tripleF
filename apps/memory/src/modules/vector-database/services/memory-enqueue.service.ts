import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { Queue } from 'bullmq';

import { VECTORIZE_QUEUE } from '../../queue/constants/queue.constants.js';
import {
  ENCYCLOPEDIA_CLASSIFY_JOB,
  ENCYCLOPEDIA_CONSOLIDATE_JOB,
  ENCYCLOPEDIA_RESEARCH_JOB,
  MEMORY_CLUSTER_JOB,
  MEMORY_CONSOLIDATE_JOB,
  MEMORY_CONVICTION_JOB,
  MEMORY_PROFILE_JOB,
  MEMORY_REFLECT_JOB,
  MEMORY_RELINK_JOB,
  MEMORY_TAXONOMY_RECONCILE_JOB,
  VECTOR_DATABASE_CONFIG,
} from '../constants/vector-database.constants.js';
import type {
  EncyclopediaClassifyJobData,
  EncyclopediaResearchJobData,
  EncyclopediaSweepJobData,
  MemoryClusterJobData,
  MemoryConsolidateJobData,
  MemoryConvictionJobData,
  MemoryProfileJobData,
  MemoryReflectJobData,
  MemoryRelinkJobData,
  MemoryTaxonomyReconcileJobData,
} from '../models/memory.model.js';
import type { VectorDatabaseConfig } from '../models/vector-database-config.model.js';

/**
 * Fire-and-forget producer for the vectorize queue's local jobs: cognition
 * (profile), maintenance (consolidate/relink/reflect/conviction/cluster),
 * taxonomy reconcile, and encyclopedia sweeps. Turn writes arrive on the
 * queue from the server app's own producer — this service never produces
 * them. Errors are swallowed — memory is a background concern and must
 * never break the request path.
 */
@Injectable()
export class MemoryEnqueueService {
  constructor(
    private readonly logger: CoreLoggerService,
    @InjectQueue(VECTORIZE_QUEUE) private readonly queue: Queue,
    @Inject(VECTOR_DATABASE_CONFIG)
    private readonly config: VectorDatabaseConfig,
  ) {}

  /**
   * Cognition profile job: enqueued after every answered turn (subconscious
   * formation). The worker maintains the structured profile + insight records.
   */
  async enqueueProfileJob(data: MemoryProfileJobData): Promise<void> {
    if (!this.config.enabled) return;
    try {
      await this.queue.add(MEMORY_PROFILE_JOB, data);
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: `Memory-profile enqueue failed — update skipped for ${data.requestId}`,
        err: error instanceof Error ? error : new Error(String(error)),
        requestId: data.requestId,
      });
    }
  }

  /**
   * Consolidation sweep trigger: webhook or pending-threshold enqueue. The
   * fixed jobId lets BullMQ dedupe concurrent triggers for one partition
   * while a sweep is already queued or running.
   */
  async enqueueConsolidateJob(data: MemoryConsolidateJobData): Promise<void> {
    if (!this.config.enabled) return;
    if (!data.model) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Consolidate enqueue skipped: no model (set MEMORY_CONSOLIDATE_MODEL or pass one)',
      });
      return;
    }
    try {
      await this.queue.add(MEMORY_CONSOLIDATE_JOB, data, {
        jobId: `consolidate-${data.memoryPartition}-${data.dryRun ? 'dry' : 'apply'}`,
      });
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: `Consolidate enqueue failed for ${data.memoryPartition}`,
        err: error instanceof Error ? error : new Error(String(error)),
        memoryPartition: data.memoryPartition,
      });
    }
  }

  /**
   * Relink sweep trigger: endpoint-only (manual ops job — LLM cost is
   * O(points × passes), so it is never auto-triggered). The fixed jobId lets
   * BullMQ dedupe concurrent triggers for one partition.
   */
  async enqueueRelinkJob(data: MemoryRelinkJobData): Promise<void> {
    if (!this.config.enabled) return;
    if (!data.model) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Relink enqueue skipped: no model (set MEMORY_CONSOLIDATE_MODEL or pass one)',
      });
      return;
    }
    try {
      await this.queue.add(MEMORY_RELINK_JOB, data, {
        jobId: `relink-${data.memoryPartition}-${data.dryRun ? 'dry' : 'apply'}`,
      });
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: `Relink enqueue failed for ${data.memoryPartition}`,
        err: error instanceof Error ? error : new Error(String(error)),
        memoryPartition: data.memoryPartition,
      });
    }
  }

  /**
   * Taxonomy reconciliation trigger: endpoint-only (manual ops job — the
   * ambiguous-band verdicts are O(pairs) LLM calls, so it is never
   * auto-triggered). The fixed jobId lets BullMQ dedupe concurrent triggers
   * for one lane+scope while a sweep is already queued or running.
   */
  async enqueueTaxonomyReconcileJob(
    data: MemoryTaxonomyReconcileJobData,
  ): Promise<void> {
    if (!this.config.enabled) return;
    if (!data.model) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Taxonomy-reconcile enqueue skipped: no model (set MEMORY_CONSOLIDATE_MODEL or pass one)',
      });
      return;
    }
    try {
      await this.queue.add(MEMORY_TAXONOMY_RECONCILE_JOB, data, {
        jobId: `taxonomy-reconcile-${data.lane}-${data.scopeKey}-${data.dryRun ? 'dry' : 'apply'}`,
      });
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: `Taxonomy-reconcile enqueue failed for ${data.lane}/${data.scopeKey}`,
        err: error instanceof Error ? error : new Error(String(error)),
        lane: data.lane,
        scopeKey: data.scopeKey,
      });
    }
  }

  /**
   * Encyclopedia supersede sweep trigger: threshold auto-trigger or webhook. The
   * encyclopedia is global, so the jobId is a singleton (no partition suffix).
   */
  async enqueueEncyclopediaSweep(
    data: EncyclopediaSweepJobData,
  ): Promise<void> {
    if (!this.config.enabled) return;
    try {
      await this.queue.add(ENCYCLOPEDIA_CONSOLIDATE_JOB, data, {
        jobId: `encyclopedia-consolidate-${data.dryRun ? 'dry' : 'apply'}`,
      });
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Encyclopedia sweep enqueue failed',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  /**
   * Encyclopedia classification trigger: threshold auto-trigger or webhook. The
   * encyclopedia is global, so the jobId is a singleton (no partition suffix).
   */
  async enqueueEncyclopediaClassify(
    data: EncyclopediaClassifyJobData,
  ): Promise<void> {
    if (!this.config.enabled) return;
    if (!data.model) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Encyclopedia classify enqueue skipped: no model (set MEMORY_ENCYCLOPEDIA_CLASSIFY_MODEL or pass one)',
      });
      return;
    }
    try {
      await this.queue.add(ENCYCLOPEDIA_CLASSIFY_JOB, data, {
        jobId: `encyclopedia-classify-${data.dryRun ? 'dry' : 'apply'}`,
      });
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Encyclopedia classify enqueue failed',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  /**
   * Reflection trigger: auto-trigger after a lane's upstream job completes,
   * or the manual endpoint. The fixed jobId dedupes concurrent triggers for
   * one lane+scope while a sweep is already queued or running.
   */
  async enqueueReflectJob(data: MemoryReflectJobData): Promise<void> {
    if (!this.config.enabled) return;
    if (!data.model) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Reflect enqueue skipped: no model (set MEMORY_REFLECT_MODEL or pass one)',
      });
      return;
    }
    try {
      await this.queue.add(MEMORY_REFLECT_JOB, data, {
        jobId: `reflect-${data.lane}-${data.scopeKey}-${data.dryRun ? 'dry' : 'apply'}`,
      });
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: `Reflect enqueue failed for ${data.lane}/${data.scopeKey}`,
        err: error instanceof Error ? error : new Error(String(error)),
        lane: data.lane,
        scopeKey: data.scopeKey,
      });
    }
  }

  /**
   * Conviction-synthesis trigger: auto-trigger after a partition's
   * reflection sweep, or the manual endpoint. The fixed jobId dedupes
   * concurrent triggers for one partition while a run is already queued or
   * running.
   */
  async enqueueConvictionJob(data: MemoryConvictionJobData): Promise<void> {
    if (!this.config.enabled) return;
    if (!data.model) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Conviction enqueue skipped: no model (set MEMORY_CONVICTION_MODEL or pass one)',
      });
      return;
    }
    try {
      await this.queue.add(MEMORY_CONVICTION_JOB, data, {
        jobId: `conviction-${data.memoryPartition}-${data.dryRun ? 'dry' : 'apply'}`,
      });
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: `Conviction enqueue failed for ${data.memoryPartition}`,
        err: error instanceof Error ? error : new Error(String(error)),
        memoryPartition: data.memoryPartition,
      });
    }
  }

  /**
   * Cluster-detection trigger: auto-trigger after a lane's graph-mutating
   * job completes (consolidate/relink/conviction for partition, classify for
   * encyclopedia), or the manual endpoint. The fixed jobId dedupes concurrent
   * triggers for one lane+scope while a run is already queued or running.
   */
  async enqueueClusterJob(data: MemoryClusterJobData): Promise<void> {
    if (!this.config.enabled) return;
    if (!data.model) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Cluster enqueue skipped: no model (set MEMORY_CLUSTER_MODEL or pass one)',
      });
      return;
    }
    try {
      await this.queue.add(MEMORY_CLUSTER_JOB, data, {
        jobId: `cluster-${data.lane}-${data.scopeKey}-${data.dryRun ? 'dry' : 'apply'}`,
      });
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: `Cluster enqueue failed for ${data.lane}/${data.scopeKey}`,
        err: error instanceof Error ? error : new Error(String(error)),
        lane: data.lane,
        scopeKey: data.scopeKey,
      });
    }
  }

  /**
   * Gap-filling research trigger: manual endpoint (root sweep) or a chain's
   * own follow-up enqueue (depth+1). The root jobId is a singleton; follow-up
   * jobs dedupe per chain+depth so a re-triggered chain never double-runs.
   */
  async enqueueResearchJob(data: EncyclopediaResearchJobData): Promise<void> {
    if (!this.config.enabled) return;
    if (!data.model) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Research enqueue skipped: no model (set RESEARCH_MODEL or pass one)',
      });
      return;
    }
    try {
      const jobId = data.chainId
        ? `research-${data.chainId}-${data.depth ?? 0}`
        : `research-root-${data.dryRun ? 'dry' : 'apply'}`;
      await this.queue.add(ENCYCLOPEDIA_RESEARCH_JOB, data, { jobId });
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Research enqueue failed',
        err: error instanceof Error ? error : new Error(String(error)),
        chainId: data.chainId,
        depth: data.depth,
      });
    }
  }
}
