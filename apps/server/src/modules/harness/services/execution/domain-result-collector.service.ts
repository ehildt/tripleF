import { Injectable } from '@nestjs/common';
import type { DomainOutputEvent, DomainUsage } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import { addDomainUsage } from './add-domain-usage.helper.js';
import { assertUniqueDomainRecord } from './assert-unique-domain-record.helper.js';
import type { HarnessDomainResult } from './domain-result.model.js';
import type { CollectDomainResultsParams } from './domain-result-collector.service.types.js';
import type { ExecuteWorkflowResult } from './execute-workflow.service.types.js';
import { mergeDomainEffects } from './merge-domain-effects.helper.js';
import type { DomainEffectsMergeState } from './merge-domain-effects.helper.types.js';

const MAX_PARENT_TOOL_RESULTS = 64;

/** Performs the bounded, plan-ordered parent merge for successful explicit units. */
@Injectable()
export class DomainResultCollectorService {
  /** Merge required outputs and effects without reading or mutating another unit's state. */
  collect(params: CollectDomainResultsParams): ExecuteWorkflowResult {
    const domainResults: HarnessDomainResult[] = [];
    const domainEvents: DomainOutputEvent[] = [];
    const toolResults: ToolResult[] = [];
    const outputRefs = new Set<string>();
    const eventIds = new Set<string>();
    let usage: DomainUsage = {};
    let effects: DomainEffectsMergeState = {
      buffers: params.ctx.buffers,
      processedMeta: params.ctx.processedMeta,
    };

    for (const unit of params.ctx.outputs.selectedPlan) {
      if (unit.activation !== 'classifier' || !unit.required) continue;
      const record = params.records.get(unit.id);

      if (!record)
        throw new Error(
          `Required domain unit ${unit.id} has no collected result`,
        );

      const { result, event } = record;
      assertUniqueDomainRecord(unit, record, outputRefs, eventIds);
      outputRefs.add(result.outputRef);
      eventIds.add(event.eventId);
      domainResults.push(result);
      domainEvents.push(event);
      toolResults.push(...result.toolResults);

      if (toolResults.length > MAX_PARENT_TOOL_RESULTS)
        throw new Error(
          `Parent tool-result budget exceeded (${MAX_PARENT_TOOL_RESULTS})`,
        );

      usage = addDomainUsage(usage, result.usage);
      effects = mergeDomainEffects(effects, result.effects);
    }

    return {
      buffers: effects.buffers,
      processedMeta: effects.processedMeta,
      domainResults,
      domainEvents,
      toolResults,
      ...(usage.inputTokens !== undefined || usage.outputTokens !== undefined
        ? {
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
          }
        : {}),
      ...(effects.obsidianWorkingNotePath !== undefined
        ? { obsidianWorkingNotePath: effects.obsidianWorkingNotePath }
        : {}),
      ...(effects.obsidianConversationFolder
        ? { obsidianConversationFolder: effects.obsidianConversationFolder }
        : {}),
      ...(effects.obsidianClarification
        ? { obsidianClarification: effects.obsidianClarification }
        : {}),
      ...(effects.visionContent
        ? {
            visionContent: effects.visionContent,
            visionData: effects.visionData,
          }
        : {}),
    };
  }
}
