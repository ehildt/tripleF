/** Detect C0 controls without a control-character regular expression. */
export function hasObsidianControlCharacters(value: string): boolean {
  for (const character of value) {
    if (character.charCodeAt(0) <= 31) return true;
  }
  return false;
}
