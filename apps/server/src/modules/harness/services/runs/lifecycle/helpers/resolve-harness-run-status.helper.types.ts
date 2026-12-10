import type { HarnessDomainRunStatus } from '../../../../../../generated/prisma/client.js';

/** Terminal state shared by durable runs and parent-owned client streaming. */
export type HarnessTerminalRunStatus = Extract<
  HarnessDomainRunStatus,
  'completed' | 'failed' | 'cancelled'
>;
