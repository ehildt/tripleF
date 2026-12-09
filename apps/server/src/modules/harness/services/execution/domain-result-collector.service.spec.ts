import type { DomainOutputEvent } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';

import type { DomainUnitExecutionRecord } from './domain-execution-record.model.js';
import type { HarnessDomainEffects } from './domain-result.model.js';
import { DomainResultCollectorService } from './domain-result-collector.service.js';

function createUnit(id: string, domain = id): CompiledDomainUnit {
  return {
    id,
    domain,
    task: `Run ${id}`,
    dependsOn: [],
    required: true,
    activation: 'classifier',
  };
}

function createContext(units: CompiledDomainUnit[]): HarnessContext {
  return {
    requestId: 'request-1',
    buffers: [Buffer.from('original')],
    processedMeta: [{ name: 'original.png', type: 'image/png', hash: 'old' }],
    outputs: { selectedPlan: units },
  } as unknown as HarnessContext;
}

function createRecord(
  unitId: string,
  output: unknown,
  options: {
    domain?: 'research' | 'memory' | 'vision';
    outputRef?: string;
    toolCount?: number;
    usage?: { inputTokens?: number; outputTokens?: number };
    effects?: HarnessDomainEffects;
  } = {},
): DomainUnitExecutionRecord {
  const domain = options.domain ?? 'research';
  const outputRef = options.outputRef ?? `request-1/${unitId}/${domain}.result`;
  const event: DomainOutputEvent = {
    eventId: `${unitId}-event`,
    requestId: 'request-1',
    unitId,
    domain,
    outputType: `${domain}.result`,
    schemaVersion: 1,
    outputRef,
    occurredAt: new Date(0).toISOString(),
  };
  return {
    result: {
      unitId,
      domain,
      status: 'done',
      output,
      outputRef,
      toolResults: Array.from({ length: options.toolCount ?? 0 }, (_, i) => ({
        toolName: `tool-${i}`,
        result: {},
      })),
      usage: options.usage ?? {},
      ...(options.effects ? { effects: options.effects } : {}),
    },
    event,
  };
}

function createService(): DomainResultCollectorService {
  return new DomainResultCollectorService();
}

describe('DomainResultCollectorService', () => {
  it('merges successful required outputs in plan order and accumulates usage', () => {
    const units = [createUnit('research'), createUnit('memory', 'memory')];
    const records = new Map([
      [
        'memory',
        createRecord(
          'memory',
          { facts: [] },
          {
            domain: 'memory',
            usage: { inputTokens: 3, outputTokens: 2 },
            toolCount: 1,
          },
        ),
      ],
      [
        'research',
        createRecord(
          'research',
          { sources: [] },
          { usage: { inputTokens: 5, outputTokens: 4 }, toolCount: 2 },
        ),
      ],
    ]);

    const result = createService().collect({
      ctx: createContext(units),
      records,
    });

    expect(result.domainResults.map((entry) => entry.unitId)).toEqual([
      'research',
      'memory',
    ]);
    expect(result.domainEvents.map((entry) => entry.unitId)).toEqual([
      'research',
      'memory',
    ]);
    expect(result.toolResults).toHaveLength(3);
    expect(result.inputTokens).toBe(8);
    expect(result.outputTokens).toBe(6);
  });

  it('applies one validated Vision terminal effect without another model result', () => {
    const buffers = [Buffer.from('processed')];
    const processedMeta = [
      { name: 'processed.png', type: 'image/png', hash: 'new' },
    ];
    const record = createRecord(
      'vision',
      { operation: 'describe' },
      {
        domain: 'vision',
        effects: {
          buffers,
          processedMeta,
          visionContent: '{"category":"text"}',
          visionData: { category: 'text' },
        },
      },
    );

    const result = createService().collect({
      ctx: createContext([createUnit('vision', 'vision')]),
      records: new Map([['vision', record]]),
    });

    expect(result.buffers).toBe(buffers);
    expect(result.processedMeta).toBe(processedMeta);
    expect(result.visionContent).toBe('{"category":"text"}');
    expect(result.visionData).toEqual({ category: 'text' });
  });

  it('rejects duplicate references, ambiguous terminal outputs, and missing records', () => {
    const units = [createUnit('one'), createUnit('two')];
    const duplicate = createRecord('one', {}, { outputRef: 'same-ref' });
    const duplicateTwo = createRecord('two', {}, { outputRef: 'same-ref' });
    expect(() =>
      createService().collect({
        ctx: createContext([
          createUnit('one', 'research'),
          createUnit('two', 'research'),
        ]),
        records: new Map([
          ['one', duplicate],
          ['two', duplicateTwo],
        ]),
      }),
    ).toThrow('Duplicate domain output reference: same-ref');

    const firstVision = createRecord(
      'one',
      {},
      { domain: 'vision', effects: { visionContent: '{}' } },
    );
    const secondVision = createRecord(
      'two',
      {},
      { domain: 'vision', effects: { visionContent: '{}' } },
    );
    expect(() =>
      createService().collect({
        ctx: createContext([
          createUnit('one', 'vision'),
          createUnit('two', 'vision'),
        ]),
        records: new Map([
          ['one', firstVision],
          ['two', secondVision],
        ]),
      }),
    ).toThrow('Multiple Vision image terminal outputs are ambiguous');

    expect(() =>
      createService().collect({
        ctx: createContext(units),
        records: new Map(),
      }),
    ).toThrow('Required domain unit one has no collected result');
  });

  it('enforces the parent raw-tool-result budget', () => {
    expect(() =>
      createService().collect({
        ctx: createContext([createUnit('research')]),
        records: new Map([
          ['research', createRecord('research', {}, { toolCount: 65 })],
        ]),
      }),
    ).toThrow('Parent tool-result budget exceeded (64)');
  });
});
