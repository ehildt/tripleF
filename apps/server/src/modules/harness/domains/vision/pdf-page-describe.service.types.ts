import type { DomainUsage } from '@triplef/agent/schemas';

/**
 * Boundary of the pdf-page description lane: the input built by document
 * conversion and consumed by `PdfPageDescribeService.describePages` to
 * describe one encoded page image per call.
 */

/** One describe-pass over a document's selected pages. */
export interface DescribePdfPagesInput {
  /** Chat model to describe with (callers gate on vision capability). */
  model: string;
  /** Root request identity attached to every page log. */
  requestId: string;
  /** Vision execution-unit identity attached to every page log. */
  unitId: string;
  /** Stable domain identity attached to every page log. */
  domain: 'vision';
  /** Original filename — the prompt references the document it belongs to. */
  documentName: string;
  /** Total page count of the document (prompt context). */
  pageCount: number;
  /** Pages to describe: encoded page images with their 1-based page number. */
  pages: Array<{ buffer: Buffer; pageNumber: number }>;
  /** Cancellation hook of the originating turn. */
  abortSignal?: AbortSignal;
  /** Receives provider-neutral usage after each sequential page call. */
  onUsage?: (usage: DomainUsage) => void;
}
