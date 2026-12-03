import { describe, expect, it } from 'vitest';

import {
  CLUSTER_SUMMARY_LIMIT,
  CLUSTER_TITLE_LIMIT,
} from '../../../../../vector-database/constants/cluster.constant.js';

import { parseMemoryClusterSummary } from './parse-memory-cluster-summary.helper.js';

describe('parseMemoryClusterSummary', () => {
  it('returns undefined for empty or malformed text', () => {
    expect(parseMemoryClusterSummary(undefined)).toBeUndefined();
    expect(parseMemoryClusterSummary('  ')).toBeUndefined();
    expect(parseMemoryClusterSummary('not json')).toBeUndefined();
  });

  it('returns undefined for a schema violation', () => {
    expect(
      parseMemoryClusterSummary(JSON.stringify({ title: 'Missing summary' })),
    ).toBeUndefined();
  });

  it('trims a valid summary', () => {
    expect(
      parseMemoryClusterSummary(
        JSON.stringify({ title: '  Work projects  ', summary: '  Details.  ' }),
      ),
    ).toEqual({ title: 'Work projects', summary: 'Details.' });
  });

  it('caps title and summary lengths', () => {
    const result = parseMemoryClusterSummary(
      JSON.stringify({
        title: 't'.repeat(CLUSTER_TITLE_LIMIT + 20),
        summary: 's'.repeat(CLUSTER_SUMMARY_LIMIT + 20),
      }),
    );

    expect(result?.title).toHaveLength(CLUSTER_TITLE_LIMIT);
    expect(result?.summary).toHaveLength(CLUSTER_SUMMARY_LIMIT);
  });
});
