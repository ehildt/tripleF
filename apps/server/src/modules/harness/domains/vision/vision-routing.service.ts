import { Injectable } from '@nestjs/common';
import {
  VisionResultDataDescriptor,
  type VisionTask,
  VisionTaskDataDescriptor,
  VisionTaskSchema,
} from '@triplef/agent/schemas';

import { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import type {
  CompiledDomainPlan,
  CompiledDomainUnit,
} from '../../helpers/planning/compile-domain-plan.helper.types.js';
import { createDomainSubscription } from '../../helpers/planning/create-domain-subscription.helper.js';
import { orderDomainExecutionUnits } from '../../helpers/planning/order-domain-execution-units.helper.js';

import { buildVisionTasks } from './helpers/build-vision-tasks.helper.js';
import { excludeVisionUnits } from './helpers/exclude-vision-units.helper.js';
import { findMatchingVisionTask } from './helpers/find-matching-vision-task.helper.js';
import type { RouteVisionUnitsParams } from './vision-routing.service.types.js';

/** Routes all attached visual work through typed Vision execution units. */
@Injectable()
export class VisionRoutingService {
  constructor(private readonly objectStorage: ObjectStorageService) {}

  /** Add missing Vision units and explicit Vision → Research handoffs without executing them here. */
  route(params: RouteVisionUnitsParams): CompiledDomainPlan {
    if (params.ctx.outputs.intent?.needsClarification) return params.plan;
    if (params.ctx.visionExcluded) return excludeVisionUnits(params.plan);

    const tasks = buildVisionTasks({
      ctx: params.ctx,
      buildFileUrl: (sessionId, conversationId, hash) =>
        this.objectStorage.buildFileUrl(sessionId, conversationId, hash),
    });

    if (tasks.length === 0) return params.plan;

    const units = params.plan.units.map((unit) => ({
      ...unit,
      dependsOn: [...unit.dependsOn],
    }));

    const visionUnits = units.filter(
      (unit) => unit.domain === 'vision' && unit.activation === 'classifier',
    );

    const routed = this.bindVisionUnits(visionUnits, tasks);
    this.addMissingVisionUnits(units, visionUnits, tasks, routed);

    if (units.length > 8)
      throw new Error('Vision routing exceeds the eight-unit request budget');

    return this.connectResearchConsumers(
      params.ctx.requestId,
      params.plan,
      units,
      visionUnits,
    );
  }

  /** Canonicalize classifier proposals to the server's stored attachment tasks. */
  private bindVisionUnits(
    units: CompiledDomainUnit[],
    tasks: VisionTask[],
  ): Set<number> {
    const routed = new Set<number>();
    for (const unit of units) {
      if (!unit.input) {
        const index = tasks.findIndex((_, index) => !routed.has(index));

        if (index < 0)
          throw new Error(
            `Vision unit ${unit.id} has no matching attachment task`,
          );

        unit.input = this.createInput(tasks[index]);
        routed.add(index);
        continue;
      }

      if (
        unit.input.dataType !== VisionTaskDataDescriptor.dataType ||
        unit.input.schemaVersion !== VisionTaskDataDescriptor.schemaVersion
      )
        throw new Error(`Vision unit ${unit.id} has an incompatible input`);

      const task = VisionTaskSchema.parse(unit.input.data);
      const index = findMatchingVisionTask(tasks, task, routed);

      if (index < 0) {
        throw new Error(
          `Vision unit ${unit.id} does not match the request attachments`,
        );
      }

      unit.input = this.createInput(tasks[index]);
      routed.add(index);
    }
    return routed;
  }

  /** Add one required unit for every visual task the classifier did not route. */
  private addMissingVisionUnits(
    units: CompiledDomainUnit[],
    visionUnits: CompiledDomainUnit[],
    tasks: VisionTask[],
    routed: ReadonlySet<number>,
  ): void {
    const ids = new Set(units.map((unit) => unit.id));
    for (let index = 0; index < tasks.length; index++) {
      if (routed.has(index)) continue;
      const task = tasks[index];
      const id = this.createUnitId(
        ids,
        task.operation === 'pdf-page'
          ? `vision-pdf-${index + 1}`
          : 'vision-image',
      );

      const unit: CompiledDomainUnit = {
        id,
        domain: 'vision',
        task: task.task,
        dependsOn: [],
        input: this.createInput(task),
        required: true,
        activation: 'classifier',
      };

      units.push(unit);
      visionUnits.push(unit);
      ids.add(id);
    }
  }

  /** Add exact-version Vision → Research edges and restore topological order. */
  private connectResearchConsumers(
    requestId: string,
    plan: CompiledDomainPlan,
    units: CompiledDomainUnit[],
    visionUnits: CompiledDomainUnit[],
  ): CompiledDomainPlan {
    const dependencies = [...plan.dependencies];
    const subscriptions = [...plan.subscriptions];
    for (const consumer of units.filter((unit) => unit.domain === 'research')) {
      const dependsOn = new Set(consumer.dependsOn);

      for (const producer of visionUnits) {
        if (dependsOn.has(producer.id)) continue;
        if (dependsOn.size >= 7) {
          throw new Error(
            `Research unit ${consumer.id} exceeds its dependency budget`,
          );
        }

        dependsOn.add(producer.id);
        consumer.dependsOn.push(producer.id);
        dependencies.push({
          producerUnitId: producer.id,
          consumerUnitId: consumer.id,
          required: true,
        });

        subscriptions.push(
          createDomainSubscription({
            requestId,
            producerUnitId: producer.id,
            consumerUnitId: consumer.id,
            descriptor: VisionResultDataDescriptor,
            activation: 'classifier',
          }),
        );
      }
    }

    return {
      units: orderDomainExecutionUnits(units),
      dependencies,
      subscriptions,
    };
  }

  /** Bind a validated task to the public exact-version unit input descriptor. */
  private createInput(
    task: VisionTask,
  ): NonNullable<CompiledDomainUnit['input']> {
    return {
      dataType: VisionTaskDataDescriptor.dataType,
      schemaVersion: VisionTaskDataDescriptor.schemaVersion,
      data: task,
    };
  }

  /** Allocate a stable unique request-local Vision unit identifier. */
  private createUnitId(ids: ReadonlySet<string>, base: string): string {
    if (!ids.has(base)) return base;
    for (let suffix = 2; suffix <= 8; suffix++) {
      const candidate = `${base}-${suffix}`;
      if (!ids.has(candidate)) return candidate;
    }
    throw new Error(`Unable to allocate a Vision unit ID for ${base}`);
  }
}
