import { Test, TestingModule } from '@nestjs/testing';
import type { DomainOutputEvent } from '@triplef/agent/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';
import { RESEARCH_DOMAIN_DEFINITION } from '../../domains/research/research.definition.js';
import type { DomainUnitExecutionRecord } from '../execution/domain-execution-record.model.js';

import { OutputCommitService } from './output-commit.service.js';
import type { CommitHarnessDomainOutputResult } from './output-commit.service.types.js';
import { OutputPublicationService } from './output-publication.service.js';
import { HARNESS_HANDOFF_TTL_MS } from './publication.constant.js';
import { UnitCompletionService } from './unit-completion.service.js';
import type { CommitHarnessDomainUnitCompletionResult } from './unit-completion.service.types.js';

function createEvent(
  overrides: Partial<DomainOutputEvent> = {},
): DomainOutputEvent {
  return {
    eventId: 'req-1:unit-1:research.result:v1',
    requestId: 'req-1',
    unitId: 'unit-1',
    domain: 'research',
    outputType: 'research.result',
    schemaVersion: 1,
    outputRef: 'req-1/unit-1/research.result',
    occurredAt: '2026-12-09T09:59:59.000Z',
    ...overrides,
  };
}

describe('OutputPublicationService', () => {
  let service: OutputPublicationService;
  let outputs: OutputCommitService;
  let completions: UnitCompletionService;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T10:00:00.000Z'));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OutputPublicationService,
        {
          provide: DomainRegistryService,
          useValue: {
            getSnapshot: vi.fn(() => ({
              registrations: [
                {
                  registration: { definition: RESEARCH_DOMAIN_DEFINITION },
                },
              ],
            })),
          },
        },
        {
          provide: OutputCommitService,
          useValue: {
            commit: vi.fn().mockResolvedValue({
              created: true,
            } as CommitHarnessDomainOutputResult),
          },
        },
        {
          provide: UnitCompletionService,
          useValue: {
            commit: vi.fn().mockResolvedValue({
              created: true,
            } as CommitHarnessDomainUnitCompletionResult),
          },
        },
      ],
    }).compile();

    service = module.get<OutputPublicationService>(OutputPublicationService);
    outputs = module.get<OutputCommitService>(OutputCommitService);
    completions = module.get<UnitCompletionService>(UnitCompletionService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('validates, bounds, timestamps, and commits one publication', async () => {
    await service.publish({
      event: createEvent(),
      output: { sources: [{ title: 'Source', content: 'content' }] },
      rootJobId: 'root-1',
      sessionId: 'session-1',
      conversationId: 'conversation-1',
    });

    expect(outputs.commit).toHaveBeenCalledWith({
      envelope: {
        ...createEvent(),
        createdAt: '2026-12-09T10:00:00.000Z',
        expiresAt: new Date(
          Date.parse('2026-12-09T10:00:00.000Z') + HARNESS_HANDOFF_TTL_MS,
        ).toISOString(),
      },
      payload: { sources: [{ title: 'Source', content: 'content' }] },
      rootJobId: 'root-1',
      sessionId: 'session-1',
      conversationId: 'conversation-1',
    });
  });

  it('validates and atomically commits one producer completion', async () => {
    const event = createEvent();
    const record: DomainUnitExecutionRecord = {
      event,
      result: {
        unitId: 'unit-1',
        domain: 'research',
        status: 'done',
        outputRef: event.outputRef,
        output: { sources: [] },
        toolResults: [],
        usage: { inputTokens: 2 },
      },
    };

    await service.publishUnitCompletion({
      record,
      rootJobId: 'root-1',
      attempt: 2,
      executionAttempt: 3,
      sessionId: 'session-1',
      conversationId: 'conversation-1',
    });

    expect(completions.commit).toHaveBeenCalledWith({
      envelope: {
        ...event,
        createdAt: '2026-12-09T10:00:00.000Z',
        expiresAt: new Date(Date.now() + HARNESS_HANDOFF_TTL_MS).toISOString(),
      },
      payload: { sources: [] },
      rootJobId: 'root-1',
      attempt: 2,
      executionAttempt: 3,
      sessionId: 'session-1',
      conversationId: 'conversation-1',
      snapshot: expect.objectContaining({
        event,
        result: expect.objectContaining({
          unitId: 'unit-1',
          output: { sources: [] },
        }),
      }),
    });
  });

  it('rejects completion identity drift before persistence', async () => {
    const event = createEvent();
    const record: DomainUnitExecutionRecord = {
      event,
      result: {
        unitId: 'unit-1',
        domain: 'research',
        status: 'done',
        outputRef: 'other-ref',
        output: { sources: [] },
        toolResults: [],
        usage: {},
      },
    };

    await expect(
      service.publishUnitCompletion({
        record,
        rootJobId: 'root-1',
        attempt: 1,
        executionAttempt: 1,
      }),
    ).rejects.toThrow('Domain unit execution snapshot identity mismatch');
    expect(completions.commit).not.toHaveBeenCalled();
  });

  it('rejects output that does not match the producer descriptor', async () => {
    await expect(
      service.publish({
        event: createEvent(),
        output: { sources: 'invalid' },
        rootJobId: 'root-1',
      }),
    ).rejects.toThrow();

    expect(outputs.commit).not.toHaveBeenCalled();
  });

  it('rejects an event without an exact producer descriptor', async () => {
    await expect(
      service.publish({
        event: createEvent({ outputType: 'vision.result' }),
        output: { sources: [] },
        rootJobId: 'root-1',
      }),
    ).rejects.toThrow('No exact output descriptor');

    expect(outputs.commit).not.toHaveBeenCalled();
  });

  it('rejects invalid storage scope before persistence', async () => {
    await expect(
      service.publish({
        event: createEvent(),
        output: { sources: [] },
        rootJobId: '',
      }),
    ).rejects.toThrow();

    expect(outputs.commit).not.toHaveBeenCalled();
  });

  it('rejects request IDs above the server storage limit before persistence', async () => {
    await expect(
      service.publish({
        event: createEvent({ requestId: 'x'.repeat(256) }),
        output: { sources: [] },
        rootJobId: 'root-1',
      }),
    ).rejects.toThrow();

    expect(outputs.commit).not.toHaveBeenCalled();
  });
});
