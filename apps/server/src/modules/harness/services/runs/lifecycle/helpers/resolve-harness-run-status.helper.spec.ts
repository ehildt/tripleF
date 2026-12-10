import { resolveHarnessRunStatus } from './resolve-harness-run-status.helper.js';

describe('resolveHarnessRunStatus', () => {
  it('maps content-bearing normal and clarification outcomes to completed', () => {
    expect(resolveHarnessRunStatus(undefined, false, 'response')).toBe(
      'completed',
    );
    expect(resolveHarnessRunStatus('clarification', false, undefined)).toBe(
      'completed',
    );
  });

  it('maps application errors and missing response content to failed', () => {
    expect(resolveHarnessRunStatus('error', false, undefined)).toBe('failed');
    expect(resolveHarnessRunStatus(undefined, false, undefined)).toBe('failed');
    expect(resolveHarnessRunStatus(undefined, false, '')).toBe('failed');
  });

  it('prioritizes user cancellation', () => {
    expect(resolveHarnessRunStatus('error', true, undefined)).toBe('cancelled');
    expect(resolveHarnessRunStatus('cancelled', false, undefined)).toBe(
      'cancelled',
    );
  });
});
