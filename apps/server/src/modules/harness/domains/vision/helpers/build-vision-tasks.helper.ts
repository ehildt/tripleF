import { type VisionTask, VisionTaskSchema } from '@triplef/agent/schemas';

import type { BuildVisionTasksParams } from './build-vision-tasks.helper.types.js';

/** Build the image task plus one task per converted PDF document. */
export function buildVisionTasks(params: BuildVisionTasksParams): VisionTask[] {
  const { ctx, buildFileUrl } = params;
  const tasks: VisionTask[] = [];
  const intent = ctx.outputs.intent;
  const pdfPageHashes = new Set(
    ctx.visionTasks.flatMap((task) =>
      task.operation === 'pdf-page' ? task.pages.map((page) => page.hash) : [],
    ),
  );

  const imageMeta = ctx.processedMeta.filter(
    (entry) => !pdfPageHashes.has(entry.hash),
  );

  const needsImageTask = imageMeta.length > 0 && intent;

  if (needsImageTask) {
    const images = imageMeta.map((entry) => ({
      url: buildFileUrl(ctx.sessionId, ctx.filters.conversationId, entry.hash),
      name: entry.name,
      hash: entry.hash,
      mimeType: entry.type,
    }));

    const operation =
      intent.template === 'compare' && images.length >= 2
        ? 'compare'
        : intent.template === 'ocr'
          ? 'ocr'
          : 'describe';
    const prompt = [ctx.lastUserPrompt?.trim(), intent.contextSummary?.trim()]
      .filter(Boolean)
      .join('\n');

    const preprocessing = ctx.filters.preprocessing;
    const variants = (intent.plan.images?.variants ?? []).filter(
      (variant) =>
        preprocessing?.enabled && preprocessing.variants?.[variant] === true,
    );

    tasks.push(
      VisionTaskSchema.parse({
        operation,
        task: (prompt || 'Analyze the attached images').slice(0, 4000),
        images,
        preprocessing: {
          resize: intent.plan.images?.resize !== false,
          variants,
        },
      }),
    );
  }

  for (const task of ctx.visionTasks) tasks.push(VisionTaskSchema.parse(task));

  return tasks;
}
