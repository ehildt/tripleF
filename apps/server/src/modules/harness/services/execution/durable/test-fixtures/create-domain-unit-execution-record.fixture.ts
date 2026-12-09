import type { DomainUnitExecutionRecord } from '../../domain-execution-record.model.js';

/** Successful Vision execution with raw results and binary/server effects. */
export function createDomainUnitExecutionRecordFixture(): DomainUnitExecutionRecord {
  return {
    result: {
      unitId: 'vision-1',
      domain: 'vision',
      status: 'done',
      outputRef: 'req-1/vision-1/vision.result',
      output: { operation: 'describe', description: 'red image' },
      toolResults: [{ toolName: 'pproc', result: { variant: 'denoised' } }],
      usage: { inputTokens: 12, outputTokens: 4 },
      effects: {
        buffers: [Buffer.from('image')],
        processedMeta: [
          { name: 'image.png', type: 'image/png', hash: 'hash-1' },
        ],
        visionContent: '{"description":"red image"}',
        visionData: { description: 'red image' },
      },
    },
    event: {
      eventId: 'req-1:vision-1:vision.result:v1',
      requestId: 'req-1',
      unitId: 'vision-1',
      domain: 'vision',
      outputType: 'vision.result',
      schemaVersion: 1,
      outputRef: 'req-1/vision-1/vision.result',
      occurredAt: '2026-12-09T10:00:00.000Z',
    },
  };
}
