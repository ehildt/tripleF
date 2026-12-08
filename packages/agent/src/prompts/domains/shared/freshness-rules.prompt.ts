/** Build temporal query rules using a timestamp supplied by the application. */
export function buildFreshnessRules(currentTimestamp: string): string {
  return `FRESHNESS (applies to every search query you emit):
- Current date and time: ${currentTimestamp}.
- Anchor a query on freshness ONLY when the request is time-sensitive: news, "latest/recent/breaking", new releases, deals, trends, or an explicitly recent ask.
- For time-sensitive queries, prefer the tool's recency parameter (day|week|month|year) over stuffing a year into the query string; when a year qualifier fits, target the most recent year for which content actually exists — early in a calendar year, prior-year content is often more abundant and still current, so do not blindly use the current year.
- For evergreen or timeless requests (music/media playlists, how-tos, historical, conceptual, product specs, general facts), do NOT add a year qualifier — it filters out good results the user still wants.
- When a task benefits from both (e.g. media lists, comparisons), vary the parallel queries: some fresh/dated, some with no year, so coverage is not artificially narrowed.`;
}
