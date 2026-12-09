import type { VisionTask } from '@triplef/agent/schemas';

/** Find an equivalent unrouted operation, including PDF document/page identity. */
export function findMatchingVisionTask(
  tasks: VisionTask[],
  task: VisionTask,
  routed: ReadonlySet<number>,
): number {
  return tasks.findIndex((candidate, index) => {
    if (routed.has(index) || candidate.operation !== task.operation)
      return false;

    if (candidate.operation === 'pdf-page' && task.operation === 'pdf-page') {
      return (
        candidate.documentName === task.documentName &&
        candidate.pages.map((page) => page.hash).join(',') ===
          task.pages.map((page) => page.hash).join(',')
      );
    }

    if (candidate.operation === 'pdf-page' || task.operation === 'pdf-page')
      return false;

    return (
      candidate.images.map((image) => image.hash).join(',') ===
      task.images.map((image) => image.hash).join(',')
    );
  });
}
