import { describe, expect, it } from 'vitest';

import type { ClusterPoint } from '../../../../helpers/detect-clusters.helper.js';

import { buildPairwiseEdges } from './build-pairwise-edges.helper.js';

function point(id: string, vector: number[]): ClusterPoint {
  return { id, vector, text: id, tags: [] };
}

describe('buildPairwiseEdges', () => {
  it('builds each unique pair at the inclusive threshold without self-links', () => {
    expect(
      buildPairwiseEdges(
        [point('a', [1, 0]), point('b', [1, 0]), point('c', [0, 1])],
        1,
      ),
    ).toEqual([{ source: 'a', target: 'b' }]);
  });

  it('omits pairs below the threshold', () => {
    expect(
      buildPairwiseEdges([point('a', [1, 0]), point('b', [-1, 0])], 0.5),
    ).toEqual([]);
  });
});
