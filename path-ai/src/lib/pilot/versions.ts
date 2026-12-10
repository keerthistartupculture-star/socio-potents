// Version stamps for the pilot path, kept in a dependency-free module so anything can import
// them without pulling in the scoring code. See docs/pilot-scoring-rules.md for when to bump.

/** The fixed question bank (wording, choices and their values). */
export const PILOT_QUESTION_BANK_VERSION = 'pilot-bank-2026.12.1';

/** The scoring rules: axis→framework mapping, thresholds, starting options and tie handling. */
export const PILOT_SCORING_RULES_VERSION = 'pilot-rules-2026.12.2';
