import type { VisionTask } from '@triplef/agent/schemas';

import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';
import type { DocumentSection } from '../../../helpers/documents/document-section.types.js';

/** Model-facing content resolved from all originals in one conversation. */
export interface ResolveOriginalsResult {
  /** Rendered PDF page metadata carried through the regular image pipeline. */
  pageImageMeta: FastifyMultipartMeta[];
  /** Text sections injected into the prompt for non-PDF documents. */
  textSections: DocumentSection[];
  /** Typed PDF-page work deferred to VisionAssistant after interpretation. */
  visionTasks: VisionTask[];
}
