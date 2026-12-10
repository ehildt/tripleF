import { Injectable } from '@nestjs/common';
import {
  AssistantResponseDataDescriptor,
  DomainOutputEventSchema,
} from '@triplef/agent/schemas';

import type { DomainUnitExecutionRecord } from '../execution/domain-execution-record.model.js';
import { OutputPublicationService } from '../publication/output-publication.service.js';

import type { PublishParentAssistantResponseParams } from './parent-assistant-response-publication.service.types.js';

/** Publishes the successful parent-owned Assistant response without adding a terminal path. */
@Injectable()
export class ParentAssistantResponsePublicationService {
  constructor(private readonly publication: OutputPublicationService) {}

  /** Commit the declared parent response unit, or report that this request has none. */
  async publish(
    params: PublishParentAssistantResponseParams,
  ): Promise<boolean> {
    const { ctx } = params;
    const units = ctx.outputs.selectedPlan.filter(
      (unit) => unit.activation === 'parent' && unit.domain === 'assistant',
    );
    if (units.length === 0) return false;
    if (units.length > 1)
      throw new Error('Multiple parent Assistant response units are declared');

    const unit = units[0];
    const intent = ctx.outputs.intent;
    const content = ctx.outputs.finalContent;
    if (!intent || content === undefined)
      throw new Error(
        'Parent Assistant response publication requires a final response',
      );

    const output = AssistantResponseDataDescriptor.schema.parse({
      template: intent.template,
      content,
      ...(ctx.outputs.finalData === undefined
        ? {}
        : { data: ctx.outputs.finalData }),
    });
    const outputRef = `${ctx.requestId}/${unit.id}/${AssistantResponseDataDescriptor.dataType}`;
    const event = DomainOutputEventSchema.parse({
      eventId: `${ctx.requestId}:${unit.id}:${AssistantResponseDataDescriptor.dataType}:v${AssistantResponseDataDescriptor.schemaVersion}`,
      requestId: ctx.requestId,
      unitId: unit.id,
      domain: 'assistant',
      outputType: AssistantResponseDataDescriptor.dataType,
      schemaVersion: AssistantResponseDataDescriptor.schemaVersion,
      outputRef,
      occurredAt: params.occurredAt,
    });
    const record: DomainUnitExecutionRecord = {
      event,
      result: {
        unitId: unit.id,
        domain: 'assistant',
        status: 'done',
        output,
        outputRef,
        toolResults: [],
        usage: {},
      },
    };

    await this.publication.publishUnitCompletion({
      record,
      rootJobId: params.rootJobId,
      attempt: params.attempt,
      executionAttempt: 1,
      ...(ctx.sessionId ? { sessionId: ctx.sessionId } : {}),
      ...(ctx.filters.conversationId
        ? { conversationId: ctx.filters.conversationId }
        : {}),
    });
    return true;
  }
}
