import { Test, TestingModule } from '@nestjs/testing';
import type { DomainOutputEvent } from '@triplef/agent/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';
import { RESEARCH_DOMAIN_DEFINITION } from '../../domains/research/research.definition.js';

import { HarnessPublicationRepository } from './harness-publication.repository.js';
import type { CommitHarnessDomainOutputResult } from './harness-publication.repository.types.js';
import { OutputPublicationService } from './output-publication.service.js';
import { HARNESS_HANDOFF_TTL_MS } from './publication.constant.js';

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
  let repository: HarnessPublicationRepository;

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
          provide: HarnessPublicationRepository,
          useValue: {
            commit: vi.fn().mockResolvedValue({
              created: true,
            } as CommitHarnessDomainOutputResult),
          },
        },
      ],
    }).compile();

    service = module.get<OutputPublicationService>(OutputPublicationService);
    repository = module.get<HarnessPublicationRepository>(
      HarnessPublicationRepository,
    );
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

    expect(repository.commit).toHaveBeenCalledWith({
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

  it('rejects output that does not match the producer descriptor', async () => {
    await expect(
      service.publish({
        event: createEvent(),
        output: { sources: 'invalid' },
        rootJobId: 'root-1',
      }),
    ).rejects.toThrow();

    expect(repository.commit).not.toHaveBeenCalled();
  });

  it('rejects an event without an exact producer descriptor', async () => {
    await expect(
      service.publish({
        event: createEvent({ outputType: 'vision.result' }),
        output: { sources: [] },
        rootJobId: 'root-1',
      }),
    ).rejects.toThrow('No exact output descriptor');

    expect(repository.commit).not.toHaveBeenCalled();
  });

  it('rejects invalid storage scope before persistence', async () => {
    await expect(
      service.publish({
        event: createEvent(),
        output: { sources: [] },
        rootJobId: '',
      }),
    ).rejects.toThrow();

    expect(repository.commit).not.toHaveBeenCalled();
  });

  it('rejects request IDs above the server storage limit before persistence', async () => {
    await expect(
      service.publish({
        event: createEvent({ requestId: 'x'.repeat(256) }),
        output: { sources: [] },
        rootJobId: 'root-1',
      }),
    ).rejects.toThrow();

    expect(repository.commit).not.toHaveBeenCalled();
  });
});
