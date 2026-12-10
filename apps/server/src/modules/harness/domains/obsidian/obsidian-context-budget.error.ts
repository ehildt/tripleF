/** Rejects a complete producer-input context that cannot fit the configured model budget. */
export class ObsidianContextBudgetError extends Error {
  constructor(requiredChars: number, maxChars: number) {
    super(
      `Obsidian producer input requires ${requiredChars} characters; the limit is ${maxChars}`,
    );
    this.name = ObsidianContextBudgetError.name;
  }
}
