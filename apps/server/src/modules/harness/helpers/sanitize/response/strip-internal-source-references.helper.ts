const INTERNAL_SOURCE_PREFIXES = ['/api/v1/object-storage/', '/storage/'];

/** Remove internal media references mistakenly copied into external response sources. */
export function stripInternalSourceReferences(
  value: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(value.sources)) return value;
  const sources = value.sources.filter((source) => {
    if (!source || typeof source !== 'object' || !('url' in source))
      return true;

    const url = source.url;

    return !(
      typeof url === 'string' &&
      INTERNAL_SOURCE_PREFIXES.some((prefix) => url.startsWith(prefix))
    );
  });

  return { ...value, sources };
}
