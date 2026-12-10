import type { HarnessContext } from '../../../context/harness-context.types.js';

import type { HarnessTerminalRunStatus } from './resolve-harness-run-status.helper.types.js';

/** Translate the actual terminal client outcome into durable run state. */
export function resolveHarnessRunStatus(
  doneReason: HarnessContext['doneReason'],
  cancelledByUser: boolean,
  finalContent: string | undefined,
): HarnessTerminalRunStatus {
  if (cancelledByUser || doneReason === 'cancelled') return 'cancelled';
  if (doneReason === 'error') return 'failed';
  if (doneReason === 'clarification') return 'completed';
  return finalContent ? 'completed' : 'failed';
}
