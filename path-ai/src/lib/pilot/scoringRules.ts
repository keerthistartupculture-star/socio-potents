import { scoreBigFive, scoreMbti, type BigFiveResult, type MbtiResult } from '@/services/personalityService';
import {
  PILOT_QUESTION_BANK_VERSION,
  PILOT_QUESTIONS,
  servedPilotQuestions,
  type Framework,
  type InterestCluster,
  type PilotAxis,
  type PilotQuestion,
} from './questionBank';
import { STARTING_OPTIONS, type StartingOptionRule } from './startingOptions';

// Pilot scoring rules. Pure functions of (answers, bank, rules): no model call, no randomness,
// no clock. The same answers always produce the same result, whatever order they arrive in.
// Optional free-text notes are carried for counsellors and never read here.
//
// Bump this whenever any rule below, the axis→framework mapping, the thresholds or the
// starting-option list changes. It is stored on every pilot assessment
// (Assessment.scoringAlgorithmVersion) so an old report can be traced to the rules that made it.
import { PILOT_SCORING_RULES_VERSION } from './versions';
export { PILOT_SCORING_RULES_VERSION };

/** How far an axis must lean before it is cited as a reason. */
export const PREFERENCE_LEAN_THRESHOLD = 0.25;
/** Most starting options shown; fewer are shown only when the evidence runs out. */
export const MAX_STARTING_OPTIONS = 3;
export const MIN_STARTING_OPTIONS = 2;

export interface PilotAnswer {
  questionId: string;
  optionIds: string[];
  /** Student's own words. Stored, shown to counsellors, never scored. */
  note?: string | null;
}

/** Returns why an answer is not acceptable for this question, or null if it is fine. */
export function validatePilotAnswer(question: PilotQuestion, optionIds: string[]): string | null {
  if (optionIds.length === 0) return 'Please choose an answer.';
  if (new Set(optionIds).size !== optionIds.length) return 'Each choice can only be picked once.';
  if (optionIds.length > question.maxChoices) {
    return question.maxChoices === 1 ? 'Please choose one answer.' : `Please choose up to ${question.maxChoices}.`;
  }
  const known = new Set(question.options.map((o) => o.id));
  if (optionIds.some((id) => !known.has(id))) return 'That choice is not on the list. Please choose again.';
  return null;
}

export interface AxisReading {
  value: number; // mean of the chosen values, -1..1, rounded to 3 dp
  answered: number;
}

export interface ChosenActivity {
  questionId: string;
  optionId: string;
  label: string;
  interests: InterestCluster[];
}

export interface PilotScore {
  rulesVersion: string;
  bankVersion: string;
  framework: Framework;
  axes: Record<PilotAxis, AxisReading>;
  personality: { framework: 'BIG_FIVE'; result: BigFiveResult } | { framework: 'MBTI'; result: MbtiResult };
  activities: ChosenActivity[];
  /** Question ids whose answers were not scored (unknown, draft or invalid). */
  ignored: string[];
}

const AXES: PilotAxis[] = ['social', 'ideas', 'feeling', 'planning', 'steady'];
const round3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * The per-answer signals for the existing personality scorer, from the fixed values on each
 * chosen option. Big Five signals are 0..1; MBTI signals are -1..1 with negative = first pole
 * (E, S, T, J). "steady" has no MBTI counterpart and is not used for MBTI.
 */
function frameworkSignals(framework: Framework, axis: PilotAxis, v: number): { dimension: string; signal: number }[] {
  const to01 = (x: number) => (x + 1) / 2;
  if (framework === 'BIG_FIVE') {
    switch (axis) {
      case 'social':
        return [{ dimension: 'EXTRAVERSION', signal: to01(v) }];
      case 'ideas':
        return [{ dimension: 'OPENNESS', signal: to01(v) }];
      case 'feeling':
        return [{ dimension: 'AGREEABLENESS', signal: to01(v) }];
      case 'planning':
        return [{ dimension: 'CONSCIENTIOUSNESS', signal: to01(v) }];
      case 'steady':
        return [{ dimension: 'NEUROTICISM', signal: to01(-v) }];
    }
  }
  switch (axis) {
    case 'social':
      return [{ dimension: 'E_I', signal: -v }];
    case 'ideas':
      return [{ dimension: 'S_N', signal: v }];
    case 'feeling':
      return [{ dimension: 'T_F', signal: v }];
    case 'planning':
      return [{ dimension: 'J_P', signal: -v }];
    case 'steady':
      return [];
  }
}

/** Scores a set of pilot answers. Deterministic and order-independent. */
export function scorePilotAnswers(
  framework: Framework,
  answers: PilotAnswer[],
  bank: PilotQuestion[] = PILOT_QUESTIONS
): PilotScore {
  const served = servedPilotQuestions(bank);
  const byQuestion = new Map<string, string[]>();
  const ignored: string[] = [];
  for (const a of answers) {
    const q = served.find((x) => x.id === a.questionId);
    if (!q || validatePilotAnswer(q, a.optionIds) !== null || byQuestion.has(q.id)) {
      ignored.push(a.questionId);
      continue;
    }
    byQuestion.set(q.id, a.optionIds);
  }

  const axisValues: Record<PilotAxis, number[]> = { social: [], ideas: [], feeling: [], planning: [], steady: [] };
  const signals: { dimension: string; signal: number; weight: number; confidence: number }[] = [];
  const activities: ChosenActivity[] = [];

  // Walk the bank, not the answers, so the order answers arrive in can never matter.
  for (const q of served) {
    const chosen = byQuestion.get(q.id);
    if (!chosen) continue;
    for (const option of q.options) {
      if (!chosen.includes(option.id)) continue;
      for (const axis of AXES) {
        const v = option.axes?.[axis];
        if (v === undefined) continue;
        axisValues[axis].push(v);
        for (const s of frameworkSignals(framework, axis, v)) signals.push({ ...s, weight: 1, confidence: 1 });
      }
      if (q.kind === 'activity' && option.interests?.length) {
        activities.push({ questionId: q.id, optionId: option.id, label: option.label, interests: option.interests });
      }
    }
  }

  const axes = Object.fromEntries(
    AXES.map((axis) => {
      const vals = axisValues[axis];
      const value = vals.length ? round3(vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
      return [axis, { value, answered: vals.length }];
    })
  ) as Record<PilotAxis, AxisReading>;

  const personality =
    framework === 'BIG_FIVE'
      ? { framework: 'BIG_FIVE' as const, result: scoreBigFive(signals) }
      : { framework: 'MBTI' as const, result: scoreMbti(signals) };

  return {
    rulesVersion: PILOT_SCORING_RULES_VERSION,
    bankVersion: PILOT_QUESTION_BANK_VERSION,
    framework,
    axes,
    personality,
    activities,
    ignored: [...ignored].sort(),
  };
}

// ───────────────────────────── Planning ─────────────────────────────

export type PlanningBand = 'plans-ahead' | 'mix' | 'as-it-comes' | 'not-enough';

/** Planning comes only from the planning questions, so it is unaffected by activity interests. */
export function planningBand(axes: Record<PilotAxis, AxisReading>): PlanningBand {
  const p = axes.planning;
  if (p.answered === 0) return 'not-enough';
  if (p.value >= 0.5) return 'plans-ahead';
  if (p.value <= -0.5) return 'as-it-comes';
  return 'mix';
}

// ───────────────────────────── Starting options ─────────────────────────────

import type { OptionStanding } from './standing';
export type { OptionStanding } from './standing';

export interface StartingOptionResult {
  rule: StartingOptionRule;
  /** The student's chosen activities that point to this option. Always at least one unless basis is 'preferences-only'. */
  evidence: ChosenActivity[];
  /** Set only when the answers lean the way this work often draws on. */
  preferenceSupported: boolean;
  basis: 'activities' | 'preferences-only';
  standing: OptionStanding;
}

export interface StartingOptionsOutcome {
  options: StartingOptionResult[];
  /** Options exactly as well supported as one shown, left out only for space. Never hidden silently. */
  alsoEquallySupported: StartingOptionRule[];
  /** Options from a lower tier than the top option, left out for space. Supported, but less so. */
  alsoSupported: StartingOptionRule[];
}

function leansToward(axes: Record<PilotAxis, AxisReading>, rule: StartingOptionRule): boolean {
  if (!rule.preference) return false;
  const reading = axes[rule.preference.axis];
  return reading.answered > 0 && reading.value * rule.preference.direction >= PREFERENCE_LEAN_THRESHOLD;
}

/**
 * Picks 2–3 starting options. Activities picked are the main evidence (one point per chosen
 * activity that points to the option); a matching preference is a second, weaker key. Options
 * with the same evidence are a tie: they are labelled "equally supported" rather than ranked,
 * and any top-tier option left out for space is listed in alsoEquallySupported (lower-tier ones
 * in alsoSupported).
 */
export function pickStartingOptions(
  score: Pick<PilotScore, 'axes' | 'activities'>,
  rules: StartingOptionRule[] = STARTING_OPTIONS
): StartingOptionsOutcome {
  const candidates = rules.map((rule) => {
    const evidence = score.activities.filter((a) => a.interests.some((i) => rule.interests.includes(i)));
    return { rule, evidence, preferenceSupported: leansToward(score.axes, rule) };
  });

  const byActivities = candidates.filter((c) => c.evidence.length > 0);
  const pool =
    byActivities.length >= MIN_STARTING_OPTIONS
      ? byActivities
      : [...byActivities, ...candidates.filter((c) => c.evidence.length === 0 && c.preferenceSupported)];

  const keyOf = (c: (typeof candidates)[number]) => `${c.evidence.length}:${c.preferenceSupported ? 1 : 0}`;
  const sorted = [...pool].sort(
    (a, b) =>
      b.evidence.length - a.evidence.length ||
      Number(b.preferenceSupported) - Number(a.preferenceSupported) ||
      a.rule.id.localeCompare(b.rule.id)
  );

  // Group into tiers of identical evidence.
  const tiers: (typeof sorted)[] = [];
  for (const c of sorted) {
    const last = tiers[tiers.length - 1];
    if (last && keyOf(last[0]) === keyOf(c)) last.push(c);
    else tiers.push([c]);
  }

  // Take whole tiers until at least MIN are shown. A tier larger than the room left is cut in a
  // fixed (id) order — the cut is not a ranking. Cuts from the top tier are listed as just as well
  // supported as the options shown; cuts from a lower tier only as "also supported", since the
  // top option has more evidence than they do.
  const shown: { c: (typeof sorted)[number]; tier: number }[] = [];
  const alsoEquallySupported: StartingOptionRule[] = [];
  const alsoSupported: StartingOptionRule[] = [];
  for (let t = 0; t < tiers.length && shown.length < MIN_STARTING_OPTIONS; t += 1) {
    const room = MAX_STARTING_OPTIONS - shown.length;
    tiers[t].slice(0, room).forEach((c) => shown.push({ c, tier: t }));
    tiers[t].slice(room).forEach((c) => (t === 0 ? alsoEquallySupported : alsoSupported).push(c.rule));
  }

  const firstTierSize = shown.filter((s) => s.tier === 0).length + alsoEquallySupported.length;
  const options: StartingOptionResult[] = shown.map(({ c, tier }) => {
    const basis = c.evidence.length > 0 ? 'activities' : 'preferences-only';
    // 'most' needs activity evidence: a preferences-only lead is never "most supported".
    const standing: OptionStanding =
      tier !== 0 ? 'also' : firstTierSize > 1 ? 'equal' : basis === 'activities' ? 'most' : 'also';
    return { rule: c.rule, evidence: c.evidence, preferenceSupported: c.preferenceSupported, basis, standing };
  });

  return { options, alsoEquallySupported, alsoSupported };
}
