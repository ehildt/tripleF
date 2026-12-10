/** Build an application-owned semantic identity for repeat suppression. */
export function buildTopicDriftFingerprint(
  sourceTitle: string,
  topic: string,
  proposedTitle: string,
): string {
  const normalize = (value: string) =>
    value.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  return JSON.stringify([
    normalize(sourceTitle),
    normalize(topic),
    normalize(proposedTitle),
  ]);
}
