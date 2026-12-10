// Dependency-free so client components (dashboard, career map) can label pilot suggestions
// without pulling in the scoring code.

/** Where a pilot starting option stands. Pilot suggestions have no score; only this. */
export type OptionStanding = 'most' | 'equal' | 'also';

export const STANDING_LABELS_EN: Record<OptionStanding, string> = {
  most: 'Most supported by the answers',
  equal: 'Equally supported — no order',
  also: 'Also supported',
};

/** The standing stored in a pilot recommendation's reasoning, or null for AI-mode rows. */
export function pilotStandingOf(reasoning: unknown): OptionStanding | null {
  const s = (reasoning as { standing?: unknown } | null | undefined)?.standing;
  return s === 'most' || s === 'equal' || s === 'also' ? s : null;
}
