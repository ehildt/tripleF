import type { HarnessJobPayload } from '../../dtos/harness-job.dto.js';

/** Explain the temporary Assistant-only exclusion without blaming model support. */
export function buildImageDisabledNotice(
  meta: HarnessJobPayload['meta'],
): string {
  if (meta.length === 0) return '';
  const names = meta.map((entry) => entry.name).join(', ');
  return `The user attached ${meta.length} image(s) (${names}). Image analysis is temporarily unavailable in this execution, and the attached image(s) were not analyzed.
Clearly inform the user of this limitation without claiming that the selected model lacks vision support.
Answer based only on the available text prompt(s), and respond in the same language as the user's last message.`;
}
