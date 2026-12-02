import {
  type ClusterPoint,
  cosineSimilarity,
} from '../../../../helpers/detect-clusters.helper.js';

/** One directed entry representing an undirected pair above the threshold. */
interface PairwiseEdge {
  /** Identifier of the point earlier in the input ordering. */
  source: string;
  /** Identifier of the point later in the input ordering. */
  target: string;
}

/** Build every unique point pair whose cosine similarity meets the threshold. */
export function buildPairwiseEdges(
  points: ClusterPoint[],
  threshold: number,
): PairwiseEdge[] {
  const edges: PairwiseEdge[] = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (cosineSimilarity(points[i].vector, points[j].vector) >= threshold) {
        edges.push({ source: points[i].id, target: points[j].id });
      }
    }
  }
  return edges;
}
