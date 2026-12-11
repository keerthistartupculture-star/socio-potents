import { INTEREST_PHRASES } from './startingOptions';
import {
  pickStartingOptions,
  planningBand,
  type OptionStanding,
  type PilotScore,
  type PlanningBand,
  type StartingOptionResult,
} from './scoringRules';
import type { InterestCluster } from './questionBank';
import { STANDING_LABELS_EN } from './standing';

// Template wording for the pilot report. Every sentence is a fixed template filled with the
// student's own choices, so the report is reproducible and nothing is written by a model.
// Shared by the web report and the PDF (both read the persisted reportJson.pilot section).
//
// Languages: 'en' is complete. 'ta' is a slot for a Tamil translation that a Tamil-speaking
// reviewer has checked; until it is filled, Tamil requests fall back to English and the section
// records that (language vs requestedLanguage). The PDF also needs a Tamil font before 'ta' can
// be switched on — see docs/pilot-scoring-rules.md.

export type PilotLanguage = 'en' | 'ta';

interface PilotText {
  summary: (name: string, answered: number) => string;
  basisNote: (name: string) => string;
  planning: Record<PlanningBand, (name: string) => string>;
  standing: Record<OptionStanding, string>;
  interestReason: (labels: string[], phrase: string) => string;
  preferenceReason: (phrase: string) => string;
  preferencesOnlyReason: string;
  alsoEquallySupported: (titles: string[]) => string;
  alsoSupported: (titles: string[]) => string;
  tieNote: string;
  checkNextNote: string;
}

const quoteList = (items: string[]) => {
  const q = items.map((s) => `“${s}”`);
  return q.length <= 1 ? q.join('') : `${q.slice(0, -1).join(', ')} and ${q[q.length - 1]}`;
};

const EN: PilotText = {
  summary: (name, answered) =>
    `This report is built from ${name}'s choices in ${answered} short questions about classes, clubs, projects and school events. It shows what came through in those choices, study ideas to try, and two or three starting options to explore — each with the reasons behind it and one small thing to try this week.`,
  basisNote: (name) =>
    `These results reflect what ${name} told us they prefer and enjoy, by choosing from fixed answers. They are self-reported preferences, not tested ability, and they can change.`,
  planning: {
    'plans-ahead': (name) =>
      `In the questions about a class project and a club event, ${name} chose to plan ahead and start early. That is a useful strength to keep using.`,
    mix: (name) =>
      `In the questions about a class project and a club event, ${name} chose a mix: planning some things ahead and sorting others out as they come.`,
    'as-it-comes': (name) =>
      `In the questions about a class project and a club event, ${name} chose to handle things as they come rather than plan far ahead. Trying one simple written plan for the next project could help.`,
    'not-enough': () => 'There were not enough planning answers to say anything about planning.',
  },
  standing: STANDING_LABELS_EN,
  interestReason: (labels, phrase) => `Chose ${quoteList(labels)} — choices that involve ${phrase}.`,
  preferenceReason: (phrase) => `The answers also leaned towards ${phrase}, which this work often uses.`,
  preferencesOnlyReason:
    'Suggested from everyday preferences only, because few activities or subjects were picked. Treat it as a weaker lead.',
  alsoEquallySupported: (titles) =>
    `Also just as well supported by the answers, left out only for space: ${titles.join(', ')}.`,
  alsoSupported: (titles) => `Also supported by the answers, left out for space: ${titles.join(', ')}.`,
  tieNote:
    'Where options are marked "equally supported", the answers did not separate them, so they are not ranked. The order shown is fixed and means nothing.',
  checkNextNote:
    'The "Check next" lines are things to look up, not requirements we know apply to you. Subjects, courses and entrance tests differ by state, board and college and can change, and this report does not know your marks or eligibility. Confirm on the official website of the college or board, or with your school counsellor.',
};

const TEXT: Record<PilotLanguage, PilotText | null> = {
  en: EN,
  // Filled only with a reviewed translation. Never machine-translated at runtime.
  ta: null,
};

export interface PilotOptionView {
  id: string;
  title: string;
  category: string;
  careerId?: string;
  standing: OptionStanding;
  standingLabel: string;
  basis: 'activities' | 'preferences-only';
  /** Grounded in the activities the student chose. Null only for preferences-only options. */
  interestReason: string | null;
  /** Grounded in a preference the answers actually lean towards. Null when they don't. */
  preferenceReason: string | null;
  /** The real part of the job those activities connect to (optional: older stored reports lack it). */
  jobLink?: string;
  /** Subjects, courses and entry routes to verify next (optional: older stored reports lack it). */
  checkNext?: string;
  actionThisWeek: string;
  /** The exact choices this option rests on, for counsellors and audit. */
  evidence: { questionId: string; optionId: string; label: string }[];
}

export interface PilotReportSection {
  rulesVersion: string;
  bankVersion: string;
  language: PilotLanguage;
  requestedLanguage: PilotLanguage;
  summary: string;
  basisNote: string;
  planningBand: PlanningBand;
  planningSentence: string;
  startingOptions: PilotOptionView[];
  alsoEquallySupported: string[];
  alsoEquallySupportedNote: string | null;
  /** Lower-tier options left out for space (optional: older stored reports lack it). */
  alsoSupported?: string[];
  alsoSupportedNote?: string | null;
  tieNote: string | null;
  /** Shown when the requested language has no reviewed templates yet (optional on older reports). */
  languageFallbackNote?: string | null;
  /** Says the "Check next" lines are things to verify, not known requirements (optional on older reports). */
  checkNextNote?: string | null;
}

const LANGUAGE_NAMES: Record<PilotLanguage, string> = { en: 'English', ta: 'Tamil' };

/** Visible line for when the report could not be given in the language asked for. */
export function languageFallbackNote(requested: PilotLanguage, used: PilotLanguage): string | null {
  return requested === used
    ? null
    : `A ${LANGUAGE_NAMES[requested]} version of this report is not available yet, so it is shown in ${LANGUAGE_NAMES[used]}.`;
}

export function resolvePilotLanguage(preferred: string | null | undefined): { requested: PilotLanguage; used: PilotLanguage; text: PilotText } {
  const requested: PilotLanguage = preferred === 'ta' ? 'ta' : 'en';
  const text = TEXT[requested];
  return text ? { requested, used: requested, text } : { requested, used: 'en', text: EN };
}

function optionView(o: StartingOptionResult, t: PilotText): PilotOptionView {
  const matched = [...new Set(o.evidence.flatMap((e) => e.interests.filter((i) => o.rule.interests.includes(i))))] as InterestCluster[];
  const phrase = matched.map((i) => INTEREST_PHRASES[i]).join(' and ');
  return {
    id: o.rule.id,
    title: o.rule.careerTitle,
    category: o.rule.category,
    standing: o.standing,
    standingLabel: t.standing[o.standing],
    basis: o.basis,
    interestReason: o.evidence.length ? t.interestReason(o.evidence.map((e) => e.label), phrase) : null,
    preferenceReason:
      o.basis === 'preferences-only'
        ? t.preferencesOnlyReason
        : o.preferenceSupported && o.rule.preference
          ? t.preferenceReason(o.rule.preference.phrase)
          : null,
    jobLink: o.rule.jobLink,
    checkNext: o.rule.checkNext,
    actionThisWeek: o.rule.action,
    evidence: o.evidence.map((e) => ({ questionId: e.questionId, optionId: e.optionId, label: e.label })),
  };
}

/** The pilot section of reportJson, built only from the score and fixed templates. */
export function buildPilotReportSection(params: {
  name: string;
  score: PilotScore;
  /** Number of questions answered, for the summary line. */
  answered: number;
  preferredLanguage?: string | null;
}): PilotReportSection {
  const { name, score } = params;
  const lang = resolvePilotLanguage(params.preferredLanguage);
  const t = lang.text;
  const band = planningBand(score.axes);
  const picked = pickStartingOptions(score);
  const views = picked.options.map((o) => optionView(o, t));
  const hasTie = views.some((v) => v.standing === 'equal') || picked.alsoEquallySupported.length > 0;
  const also = picked.alsoEquallySupported.map((r) => r.careerTitle);
  const lower = picked.alsoSupported.map((r) => r.careerTitle);
  return {
    rulesVersion: score.rulesVersion,
    bankVersion: score.bankVersion,
    language: lang.used,
    requestedLanguage: lang.requested,
    summary: t.summary(name, params.answered),
    basisNote: t.basisNote(name),
    planningBand: band,
    planningSentence: t.planning[band](name),
    startingOptions: views,
    alsoEquallySupported: also,
    alsoEquallySupportedNote: also.length ? t.alsoEquallySupported(also) : null,
    alsoSupported: lower,
    alsoSupportedNote: lower.length ? t.alsoSupported(lower) : null,
    tieNote: hasTie ? t.tieNote : null,
    languageFallbackNote: languageFallbackNote(lang.requested, lang.used),
    checkNextNote: views.some((v) => v.checkNext) ? t.checkNextNote : null,
  };
}
