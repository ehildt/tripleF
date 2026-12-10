import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HarnessCancellationRelayService } from './harness-cancellation-relay.service.js';

const relay = vi.hoisted(() => ({
  on: vi.fn(),
  off: vi.fn(),
  subscribe: vi.fn(),
  publish: vi.fn(),
  close: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('bullmq', async () => {
  const actual = await vi.importActual<typeof import('bullmq')>('bullmq');
  return {
    ...actual,
    Relay: vi.fn(function MockRelay() {
      return relay;
    }),
  };
});

function createService() {
  const logger = { error: vi.fn() };
  const service = new HarnessCancellationRelayService(
    { config: { connection: { host: 'localhost' } } } as never,
    logger as never,
  );
  return { service, logger };
}

describe('HarnessCancellationRelayService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    relay.subscribe.mockResolvedValue({ unsubscribe: relay.unsubscribe });
    relay.unsubscribe.mockResolvedValue(undefined);
    relay.close.mockResolvedValue(undefined);
    relay.publish.mockResolvedValue({});
  });

  it('subscribes to validated technical-job cancellation commands', async () => {
    const { service } = createService();
    const worker = { cancelJob: vi.fn() };
    await service.subscribe(worker as never);
    const listener = relay.subscribe.mock.calls[0][1];

    await listener({
      data: { jobId: 'child-1', reason: 'user-cancelled' },
    });

    expect(worker.cancelJob).toHaveBeenCalledWith('child-1', 'user-cancelled');
  });

  it('rejects malformed Relay payloads without touching a worker', async () => {
    const { service, logger } = createService();
    const worker = { cancelJob: vi.fn() };
    await service.subscribe(worker as never);
    const listener = relay.subscribe.mock.calls[0][1];

    await listener({ data: { requestId: 'not-a-technical-id' } });

    expect(worker.cancelJob).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith(
      HarnessCancellationRelayService.name,
      expect.objectContaining({
        msg: 'Rejected invalid harness cancellation message',
      }),
    );
  });

  it('publishes only the validated technical identity and reason', async () => {
    const { service } = createService();

    await service.cancel({ jobId: 'root-1', reason: 'user-cancelled' });

    expect(relay.publish).toHaveBeenCalledWith('jobs.harness.cancel', {
      jobId: 'root-1',
      reason: 'user-cancelled',
    });
  });

  it('always closes Relay when unsubscription fails', async () => {
    const { service, logger } = createService();
    const error = new Error('unsubscribe unavailable');
    relay.unsubscribe.mockRejectedValue(error);
    await service.subscribe({ cancelJob: vi.fn() } as never);

    await expect(service.onModuleDestroy()).rejects.toBe(error);
    expect(relay.off).toHaveBeenCalledWith('error', expect.any(Function));
    expect(relay.close).toHaveBeenCalledOnce();
    expect(logger.error).toHaveBeenCalledWith(
      HarnessCancellationRelayService.name,
      expect.objectContaining({
        msg: 'Harness cancellation Relay unsubscription failed',
        err: error,
      }),
    );
  });
});
