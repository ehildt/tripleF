import type { CommitHarnessDomainOutputParams } from '../output-commit.service.types.js';

/** Valid research output commit shared by publication persistence specs. */
export function createOutputCommitParamsFixture(): CommitHarnessDomainOutputParams {
  return {
    envelope: {
      eventId: 'req-1:unit-1:research.result:v1',
      requestId: 'req-1',
      unitId: 'unit-1',
      domain: 'research',
      outputType: 'research.result',
      schemaVersion: 1,
      outputRef: 'req-1/unit-1/research.result',
      occurredAt: '2026-12-09T09:59:59.000Z',
      createdAt: '2026-12-09T10:00:00.000Z',
      expiresAt: '2026-12-10T10:00:00.000Z',
    },
    payload: { sources: [] },
    rootJobId: 'root-1',
    sessionId: 'session-1',
    conversationId: 'conversation-1',
  };
}
