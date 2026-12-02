import type { SocketIOService } from '@triplef/socketio';
import { describe, expect, it, vi } from 'vitest';

import { HARNESS_EVENT_TYPES } from '../constants/harness-event-types.constant.js';

import { emitHarnessEvent } from './emit-harness-event.emitter.js';

function makeSocket() {
  return {
    emit: vi.fn(),
    emitTo: vi.fn(),
  };
}

describe('emitHarnessEvent', () => {
  it('emits the envelope to the requested channel and room', async () => {
    const socket = makeSocket();

    await emitHarnessEvent(
      socket as unknown as SocketIOService,
      'conversation',
      'room-1',
      'request-1',
      HARNESS_EVENT_TYPES.activity,
      { key: 'research' },
    );

    expect(socket.emitTo).toHaveBeenCalledWith(
      'conversation',
      'room-1',
      expect.objectContaining({
        type: 'harness:activity',
        data: { key: 'research' },
        meta: expect.objectContaining({
          requestId: 'request-1',
          roomId: 'room-1',
        }),
      }),
    );
    expect(socket.emit).not.toHaveBeenCalled();
  });

  it('uses the default channel and unscoped emit when room and channel are absent', async () => {
    const socket = makeSocket();

    await emitHarnessEvent(
      socket as unknown as SocketIOService,
      undefined,
      undefined,
      'request-1',
      HARNESS_EVENT_TYPES.completed,
      { result: 'done' },
    );

    expect(socket.emit).toHaveBeenCalledWith(
      'harness',
      expect.objectContaining({ type: 'harness:completed' }),
    );
    expect(socket.emitTo).not.toHaveBeenCalled();
  });

  it('suppresses socket failures so pipeline execution can continue', async () => {
    const socket = makeSocket();
    socket.emit.mockImplementation(() => {
      throw new Error('socket down');
    });

    await expect(
      emitHarnessEvent(
        socket as unknown as SocketIOService,
        'conversation',
        undefined,
        'request-1',
        HARNESS_EVENT_TYPES.failed,
        { reason: 'upstream failure' },
      ),
    ).resolves.toBeUndefined();
  });
});
