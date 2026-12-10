const DISCARDED_REQUEST_ID_LIMIT = 100;

/** Add one request tombstone, newest last, with bounded retained history. */
export function appendDiscardedRequestId(
  requestIds: string[] | undefined,
  requestId: string | undefined,
): string[] | undefined {
  if (!requestId) return requestIds;
  return [
    ...(requestIds ?? []).filter((candidate) => candidate !== requestId),
    requestId,
  ].slice(-DISCARDED_REQUEST_ID_LIMIT);
}
