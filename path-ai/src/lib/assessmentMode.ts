import { PILOT_QUESTION_BANK_VERSION, PILOT_SCORING_RULES_VERSION } from '@/lib/pilot/versions';

// Which assessment new attempts use.
//   pilot (default for school students): fixed reviewed questions with structured choices,
//                    versioned scoring rules and template wording. No external AI call anywhere.
//                    The question bank is written about school life (classes, clubs, school
//                    events), so it is only used for Class 10 and Class 12.
//   ai:              the original Gemini-led conversation (needs GEMINI_API_KEY). Used for diploma,
//                    degree and working-professional users until reviewed non-school questions exist,
//                    and for everyone when ASSESSMENT_MODE=ai.
// Existing attempts keep the mode they started with: it is read from the versions stamped on
// the attempt, never from the current setting.

export type AssessmentMode = 'pilot' | 'ai';

/** Education levels the pilot question bank is written for. */
export const PILOT_EDUCATION_LEVELS: readonly string[] = ['CLASS_10', 'CLASS_12'];

/** The server-wide setting: 'ai' only when ASSESSMENT_MODE=ai. */
export function configuredAssessmentMode(env: Record<string, string | undefined> = process.env): AssessmentMode {
  return env.ASSESSMENT_MODE?.trim().toLowerCase() === 'ai' ? 'ai' : 'pilot';
}

/** The mode a new attempt at this education level uses. */
export function assessmentModeForNewAttempt(
  educationLevel: string,
  env: Record<string, string | undefined> = process.env
): AssessmentMode {
  if (configuredAssessmentMode(env) === 'ai') return 'ai';
  return PILOT_EDUCATION_LEVELS.includes(educationLevel) ? 'pilot' : 'ai';
}

/** Versions stamped on a new pilot attempt (Assessment columns). */
export const PILOT_ATTEMPT_VERSIONS = {
  assessmentVersion: '2.0.0-pilot',
  questionBankVersion: PILOT_QUESTION_BANK_VERSION,
  promptVersion: 'none',
  aiModelVersion: 'none',
  scoringAlgorithmVersion: PILOT_SCORING_RULES_VERSION,
};

export function isPilotAssessment(a: { questionBankVersion: string }): boolean {
  return a.questionBankVersion.startsWith('pilot-');
}
