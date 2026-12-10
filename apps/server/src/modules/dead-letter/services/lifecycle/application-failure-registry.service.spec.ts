import { describe, expect, it } from 'vitest';

import { ApplicationFailureRegistryService } from './application-failure-registry.service.js';

describe('ApplicationFailureRegistryService', () => {
  it('returns and consumes a marked application failure once', () => {
    const registry = new ApplicationFailureRegistryService();
    registry.mark('harness', 'job-1', 'application failure');

    expect(registry.take('harness', 'job-1')).toEqual({
      failedReason: 'application failure',
      recorded: false,
    });
    expect(registry.take('harness', 'job-1')).toBeUndefined();
  });

  it('preserves whether the run transaction already recorded the failure', () => {
    const registry = new ApplicationFailureRegistryService();
    registry.mark('harness', 'job-1', 'application failure', true);

    expect(registry.take('harness', 'job-1')).toEqual({
      failedReason: 'application failure',
      recorded: true,
    });
  });

  it('scopes markers to queue and technical job generation', () => {
    const registry = new ApplicationFailureRegistryService();
    registry.mark('harness', 'new-root', 'replacement failure');

    expect(registry.take('harness', 'old-root')).toBeUndefined();
    expect(registry.take('vectorize', 'new-root')).toBeUndefined();
    expect(registry.take('harness', 'new-root')?.failedReason).toBe(
      'replacement failure',
    );
  });

  it('clears only the matching technical job marker', () => {
    const registry = new ApplicationFailureRegistryService();
    registry.mark('harness', 'old-root', 'stale failure');
    registry.mark('harness', 'new-root', 'current failure');

    registry.clear('harness', 'old-root');

    expect(registry.take('harness', 'old-root')).toBeUndefined();
    expect(registry.take('harness', 'new-root')?.failedReason).toBe(
      'current failure',
    );
  });
});
