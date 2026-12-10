/** Recognize the stable cancellation reasons emitted by the harness worker. */
export function isHarnessCancellation(failedReason?: string): boolean {
  return /\b(?:cancelled|canceled)\b/i.test(failedReason ?? '');
}
