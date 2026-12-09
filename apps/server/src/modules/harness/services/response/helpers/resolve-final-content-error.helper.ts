/** Resolve the client-visible failure for absent or empty terminal content. */
export function resolveFinalContentError(
  finalContent: string | undefined,
): string | undefined {
  if (finalContent) return undefined;
  return finalContent === undefined
    ? 'No response content produced'
    : 'The model returned an empty response';
}
