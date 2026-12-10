/** Build the correction prompt for malformed or semantically invalid intent JSON. */
export function buildIntentCorrectionPrompt(error: string): string {
  return `Your previous response was not valid.
Error: ${error}

Return ONLY a single valid JSON object matching the intent schema exactly.
All object keys must be quoted with double quotes.
Do not add markdown code fences, explanations, or extra text.

- plan: must be an object — never null, never a string. Omit it when unused.
- executionPlan: must be an array — never null or an object. Use [] when no additional domain work is needed; every dependsOn entry must reference another proposed unit without self-references or cycles.
- executionPlan is the only representation of additional domain work. Do not output a tools field or internal tool names.
- Omit any other optional field instead of setting it to null.

FINAL REMINDER:
- Return ONLY a single valid JSON object. No markdown code fences, no explanations, no extra text.`;
}
