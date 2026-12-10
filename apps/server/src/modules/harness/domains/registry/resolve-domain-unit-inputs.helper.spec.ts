import {
  VisionPdfPageDataDescriptor,
  VisionResultDataDescriptor,
} from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { DomainUnitExecutionRecord } from '../../services/execution/domain-execution-record.model.js';
import { MEDIA_DOMAIN_DEFINITION } from '../media/media.definition.js';
import { OBSIDIAN_DOMAIN_DEFINITION } from '../obsidian/obsidian.definition.js';
import { RESEARCH_DOMAIN_DEFINITION } from '../research/research.definition.js';

import { resolveDomainUnitInputs } from './resolve-domain-unit-inputs.helper.js';

const consumer: CompiledDomainUnit = {
  id: 'research-1',
  domain: 'research',
  task: 'Use the visual evidence',
  dependsOn: ['vision-1'],
  required: true,
  activation: 'classifier',
};

const subscription = {
  id: 'subscription-1',
  producerUnitId: 'vision-1',
  consumerUnitId: consumer.id,
  outputType: VisionResultDataDescriptor.dataType,
  schemaVersion: VisionResultDataDescriptor.schemaVersion,
  activation: 'classifier',
  active: true,
} as const;
const subscriptions = [subscription];

function createVisionRecord(): DomainUnitExecutionRecord {
  return {
    result: {
      unitId: 'vision-1',
      domain: 'vision',
      status: 'done',
      outputRef: 'request-1/vision-1/vision.result',
      output: {
        operation: 'pdf-page',
        outputType: VisionPdfPageDataDescriptor.dataType,
        schemaVersion: VisionPdfPageDataDescriptor.schemaVersion,
        result: {
          documentName: 'doc.pdf',
          pageCount: 1,
          pages: [{ pageNumber: 1, text: 'Page text' }],
        },
        processedMedia: [],
        usage: {},
      },
      toolResults: [],
      usage: {},
    },
    event: {
      eventId: 'request-1:vision-1:vision.result:v1',
      requestId: 'request-1',
      unitId: 'vision-1',
      domain: 'vision',
      outputType: VisionResultDataDescriptor.dataType,
      schemaVersion: VisionResultDataDescriptor.schemaVersion,
      outputRef: 'request-1/vision-1/vision.result',
      occurredAt: new Date(0).toISOString(),
    },
  };
}

describe('resolveDomainUnitInputs', () => {
  it('validates and correlates only exact-version declared producer outputs', () => {
    const resolved = resolveDomainUnitInputs({
      unit: consumer,
      definition: RESEARCH_DOMAIN_DEFINITION,
      records: new Map([['vision-1', createVisionRecord()]]),
      subscriptions,
    });

    expect(resolved.inputs).toHaveLength(1);
    expect(resolved.inputs[0]).toMatchObject({
      producerUnitId: 'vision-1',
      producerDomain: 'vision',
      dataType: 'vision.result',
      schemaVersion: 1,
      outputRef: 'request-1/vision-1/vision.result',
      eventId: 'request-1:vision-1:vision.result:v1',
      data: {
        operation: 'pdf-page',
        result: { pages: [{ text: 'Page text' }] },
      },
    });
  });

  it('rejects missing and incompatible dependencies before execution', () => {
    expect(() =>
      resolveDomainUnitInputs({
        unit: consumer,
        definition: RESEARCH_DOMAIN_DEFINITION,
        records: new Map(),
        subscriptions,
      }),
    ).toThrow('requires unavailable producer vision-1');

    const incompatible = createVisionRecord();
    incompatible.event.schemaVersion = 2;
    expect(() =>
      resolveDomainUnitInputs({
        unit: consumer,
        definition: RESEARCH_DOMAIN_DEFINITION,
        records: new Map([['vision-1', incompatible]]),
        subscriptions,
      }),
    ).toThrow('cannot consume vision.result v2');
  });

  it('does not expose control-only producer outputs as worker inputs', () => {
    const controlOnlyConsumer: CompiledDomainUnit = {
      ...consumer,
      id: 'media-1',
      domain: 'media',
    };

    expect(
      resolveDomainUnitInputs({
        unit: controlOnlyConsumer,
        definition: MEDIA_DOMAIN_DEFINITION,
        records: new Map([['vision-1', createVisionRecord()]]),
        subscriptions: [],
      }),
    ).toEqual({ inputs: [] });
  });

  it('rejects invalid producer data through the consumer descriptor', () => {
    const invalid = createVisionRecord();
    invalid.result.output = { operation: 'pdf-page' };

    expect(() =>
      resolveDomainUnitInputs({
        unit: consumer,
        definition: RESEARCH_DOMAIN_DEFINITION,
        records: new Map([['vision-1', invalid]]),
        subscriptions,
      }),
    ).toThrow();
  });

  it('parses direct typed task input and rejects an unsupported descriptor', () => {
    const unit: CompiledDomainUnit = {
      id: 'obsidian-1',
      domain: 'obsidian',
      task: 'Create a note',
      dependsOn: [],
      input: {
        dataType: 'obsidian.task',
        schemaVersion: 1,
        data: { operations: ['create'] },
      },
      required: true,
      activation: 'classifier',
    };
    expect(
      resolveDomainUnitInputs({
        unit,
        definition: OBSIDIAN_DOMAIN_DEFINITION,
        records: new Map(),
        subscriptions,
      }).input,
    ).toEqual({
      dataType: 'obsidian.task',
      schemaVersion: 1,
      data: { operations: ['create'] },
    });

    expect(() =>
      resolveDomainUnitInputs({
        unit: {
          ...unit,
          input: { ...unit.input!, schemaVersion: 2 },
        },
        definition: OBSIDIAN_DOMAIN_DEFINITION,
        records: new Map(),
        subscriptions,
      }),
    ).toThrow('unsupported input obsidian.task v2');
  });
});
