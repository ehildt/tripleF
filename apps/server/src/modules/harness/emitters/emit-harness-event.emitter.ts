import { SocketIOService } from '@triplef/socketio';

import { buildSocketEvent } from '../../socket-io/helpers/build-socket-event.helper.js';
import type { HARNESS_EVENT_TYPES } from '../constants/harness-event-types.constant.js';

type HarnessEventType =
  (typeof HARNESS_EVENT_TYPES)[keyof typeof HARNESS_EVENT_TYPES];

/**
 * Emit a harness pipeline event: the v1 envelope is the PAYLOAD on the
 * conversation's existing channel/room. `channel` comes from `ctx.event`;
 * when it is unset the legacy default channel 'harness' is used (same
 * fallback the pre-envelope helper applied). See docs/socket-event-bus.md.
 */
export async function emitHarnessEvent(
  io: SocketIOService,
  channel: string | undefined,
  roomId: string | undefined,
  requestId: string,
  type: HarnessEventType,
  data: unknown,
): Promise<void> {
  try {
    const channelName = channel || 'harness';
    const envelope = buildSocketEvent(type, data, {
      meta: {
        requestId,
        ...(roomId ? { roomId } : {}),
      },
    });
    if (roomId) io.emitTo(channelName, roomId, envelope);
    else io.emit(channelName, envelope);
  } catch {
    // intentional — a socket hiccup must never fail the pipeline step.
  }
}
