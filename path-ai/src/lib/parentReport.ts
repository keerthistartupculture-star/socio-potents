// Plain-language view of a report, written for parents. The scoring engine still works in
// Big Five / MBTI dimensions internally, but none of that vocabulary (type codes like "ENTJ",
// trait names like "Neuroticism", "confidence %") is ever shown to the reader. Everything the
// report page and PDF display about personality goes through this module.
//
// Pure functions only — imported by both the client report page and the server PDF renderer.

import { pilotStandingOf, STANDING_LABELS_EN, type OptionStanding } from './pilot/standing';

export type Framework = 'BIG_FIVE' | 'MBTI';

interface DimScore {
  score: number;
  confidence?: number;
}

export interface PersonalityProfileInput {
  framework: Framework;
  bigFive?: Record<string, DimScore> | null;
  mbti?: { scores?: Record<string, DimScore> } | null;
}

// Levels describe how clearly a tendency came through in what the person SAID about themselves.
// They are deliberately not "strong/weak": nothing here was tested or observed.
export type StrengthLevel = 'Clear in answers' | 'Some signs' | 'Fewer signs';

export interface PlainStrength {
  label: string;
  score: number; // 0-100
  level: StrengthLevel;
  meaning: string;
}

export interface EverydayScale {
  left: string;
  right: string;
  value: number; // 0 = fully left, 100 = fully right
  summary: string;
}

export interface StudyApproach {
  key: 'seeing' | 'listening' | 'reading' | 'doing';
  label: string;
  hint: string;
}

const levelFor = (score: number): StrengthLevel =>
  score >= 65 ? 'Clear in answers' : score >= 45 ? 'Some signs' : 'Fewer signs';

function bigFiveAt(profile: PersonalityProfileInput, key: string): number {
  return profile.bigFive?.[key]?.score ?? 50;
}

// MBTI scores are stored as strength toward the SECOND pole (E_I → I, S_N → N, T_F → F, J_P → P).
function mbtiAt(profile: PersonalityProfileInput, key: string): number {
  return profile.mbti?.scores?.[key]?.score ?? 50;
}

/** Tendencies that came through in the answers (self-described, not tested) — clearest first. */
export function plainStrengths(profile: PersonalityProfileInput): PlainStrength[] {
  let items: Omit<PlainStrength, 'level'>[];
  if (profile.framework === 'BIG_FIVE') {
    items = [
      {
        label: 'Curiosity & Creativity',
        score: bigFiveAt(profile, 'OPENNESS'),
        meaning: 'Enjoys new ideas, asks "why", and likes to imagine and create.',
      },
      {
        label: 'Focus & Responsibility',
        score: bigFiveAt(profile, 'CONSCIENTIOUSNESS'),
        meaning: 'Plans ahead, finishes tasks, and can be trusted with work.',
      },
      {
        label: 'Confidence with People',
        score: bigFiveAt(profile, 'EXTRAVERSION'),
        meaning: 'Comfortable speaking up, making friends, and working in groups.',
      },
      {
        label: 'Kindness & Teamwork',
        score: bigFiveAt(profile, 'AGREEABLENESS'),
        meaning: 'Cares about others, shares, and helps the team get along.',
      },
      {
        label: 'Calm Under Pressure',
        score: 100 - bigFiveAt(profile, 'NEUROTICISM'),
        meaning: 'Stays steady during exams, changes, and setbacks.',
      },
    ];
  } else {
    const people = 100 - mbtiAt(profile, 'E_I');
    const imagination = mbtiAt(profile, 'S_N');
    const heart = mbtiAt(profile, 'T_F');
    const flexible = mbtiAt(profile, 'J_P');
    items = [
      people >= 50
        ? { label: 'Confidence with People', score: people, meaning: 'Gains energy from friends, groups and conversation.' }
        : { label: 'Independent Thinking', score: 100 - people, meaning: 'Thinks deeply and does well working on their own.' },
      imagination >= 50
        ? { label: 'Big-Picture Imagination', score: imagination, meaning: 'Spots patterns, dreams up ideas, and thinks about the future.' }
        : { label: 'Practical, Hands-on Approach', score: 100 - imagination, meaning: 'Prefers real, hands-on tasks and paying attention to detail.' },
      heart >= 50
        ? { label: 'Caring & Understanding', score: heart, meaning: 'Notices how others feel and makes fair, kind choices.' }
        : { label: 'Logical Problem Solving', score: 100 - heart, meaning: 'Thinks clearly and looks for the most sensible answer.' },
      flexible >= 50
        ? { label: 'Adaptability', score: flexible, meaning: 'Handles surprises well and keeps options open.' }
        : { label: 'Planning & Organising', score: 100 - flexible, meaning: 'Likes clear plans, deadlines and getting things done.' },
    ];
  }
  return items
    .map((s) => ({ ...s, score: Math.round(s.score), level: levelFor(s.score) }))
    .sort((a, b) => b.score - a.score);
}

/** Two-sided "everyday style" sliders — neither end is better than the other. */
export function everydayScales(profile: PersonalityProfileInput): EverydayScale[] {
  const scale = (left: string, right: string, value: number): EverydayScale => {
    const v = Math.round(value);
    const summary =
      v >= 40 && v <= 60 ? 'A good balance of both' : v > 60 ? `Leans towards ${right.toLowerCase()}` : `Leans towards ${left.toLowerCase()}`;
    return { left, right, value: v, summary };
  };
  if (profile.framework === 'BIG_FIVE') {
    return [
      scale('Quiet time', 'Time with people', bigFiveAt(profile, 'EXTRAVERSION')),
      scale('Familiar routines', 'New experiences', bigFiveAt(profile, 'OPENNESS')),
      scale('Go with the flow', 'Plan everything', bigFiveAt(profile, 'CONSCIENTIOUSNESS')),
    ];
  }
  return [
    scale('Time with people', 'Quiet time', mbtiAt(profile, 'E_I')),
    scale('Practical & real', 'Ideas & imagination', mbtiAt(profile, 'S_N')),
    scale('Decides with logic', 'Decides with feelings', mbtiAt(profile, 'T_F')),
    scale('Plans ahead', 'Keeps it flexible', mbtiAt(profile, 'J_P')),
  ];
}

const SLICE_META: Record<StudyApproach['key'], { label: string; hint: string }> = {
  seeing: { label: 'Seeing', hint: 'pictures, diagrams, videos, colour' },
  listening: { label: 'Listening & talking', hint: 'explaining, discussing, group study' },
  reading: { label: 'Reading & writing', hint: 'notes, summaries, lists' },
  doing: { label: 'Doing', hint: 'hands-on practice, experiments, projects' },
};

/**
 * Ways of studying to try first, in order, from preferences that came through in the answers.
 * Deliberately NOT a "learning style" or a percentage split: research does not support sorting
 * people into fixed learning styles, and nothing here measured how the person actually learns.
 * Ordering only — the report always says that mixing methods works best for most people.
 */
export function studyApproaches(profile: PersonalityProfileInput): StudyApproach[] {
  let w: Record<StudyApproach['key'], number>;
  if (profile.framework === 'BIG_FIVE') {
    const o = bigFiveAt(profile, 'OPENNESS');
    const c = bigFiveAt(profile, 'CONSCIENTIOUSNESS');
    const e = bigFiveAt(profile, 'EXTRAVERSION');
    w = { seeing: o, reading: c, listening: e, doing: 100 - Math.max(o, c, e) };
  } else {
    const inward = mbtiAt(profile, 'E_I');
    const ideas = mbtiAt(profile, 'S_N');
    w = { listening: 100 - inward, reading: inward, seeing: ideas, doing: 100 - ideas };
  }
  return (Object.keys(w) as StudyApproach['key'][])
    .sort((a, b) => w[b] - w[a])
    .map((key) => ({ key, ...SLICE_META[key] }));
}

/** Short headline for the study section, e.g. "Try first: listening & talking, reading & writing". */
export function studyStartingPoint(approaches: StudyApproach[]): string {
  const top = approaches.slice(0, 2).map((a) => a.label.toLowerCase());
  return top.length ? `Try first: ${top.join(', ')}` : 'Try a mix of ways';
}

export const STUDY_NOTE =
  'There is no good evidence that people have one fixed "learning style". Most people learn best by mixing methods, so treat these as starting points to try, not rules.';

export interface CareerAreaNode {
  area: string;
  score: number;
  careers: string[];
}

/** Groups career matches into areas for the career map, strongest first. */
export function careerAreas(matches: { title: string; category: string; matchScore: number }[]): CareerAreaNode[] {
  const byArea = new Map<string, CareerAreaNode>();
  for (const m of matches) {
    const node = byArea.get(m.category) ?? { area: m.category, score: 0, careers: [] };
    node.score = Math.max(node.score, Math.round(m.matchScore));
    node.careers.push(m.title);
    byArea.set(m.category, node);
  }
  return [...byArea.values()].sort((a, b) => b.score - a.score);
}

/** Similarity points within which two AI-mode suggestions count as equally supported. */
export const TIE_MARGIN = 3;

/**
 * Where each suggestion stands against the others in the same list. Pilot suggestions carry their
 * stored standing. AI-mode suggestions have a similarity score between self-described tendencies
 * and a career profile, which is not a measured fit, so it is never shown as a number or as fixed
 * wording like "Closer match". It is only compared within the list: one clearly ahead is "most
 * supported", options within TIE_MARGIN of the top are "equally supported" (ties are kept, not
 * ranked), and the rest are "also supported".
 */
export function standingsFor(items: { matchScore: number; reasoning?: unknown }[]): OptionStanding[] {
  if (items.length === 0) return [];
  const top = Math.max(...items.map((i) => i.matchScore));
  const nearTop = items.filter((i) => top - i.matchScore < TIE_MARGIN).length;
  return items.map((i) => {
    const stored = pilotStandingOf(i.reasoning);
    if (stored) return stored;
    if (top - i.matchScore < TIE_MARGIN) return nearTop > 1 ? 'equal' : 'most';
    return 'also';
  });
}

/** Labels for a list of suggestions, in the same order (see standingsFor). */
export function recommendationLabels(items: { matchScore: number; reasoning?: unknown }[]): string[] {
  return standingsFor(items).map((s) => STANDING_LABELS_EN[s]);
}

/** The short summary at the very top of the report and the PDF: what to read first. */
export interface FirstScreen {
  /** The two strengths that came through most clearly. */
  strengths: { label: string; meaning: string }[];
  /** 2-3 options to explore, each with its standing or fit label. */
  options: { title: string; label: string }[];
  /** One concrete thing to try this week, and the option it belongs to. */
  action: { text: string; forTitle: string | null } | null;
  /** Shown under the action when other options have their own tasks further down. */
  actionNote: string | null;
}

export function firstScreenSummary(report: {
  personalityProfile: PersonalityProfileInput;
  careerMatches?: { title: string; matchScore: number; reasoning?: unknown }[];
  thisWeek?: { action: string } | null;
  pilot?: { startingOptions: { title: string; standing: string; standingLabel: string; actionThisWeek: string }[] } | null;
}): FirstScreen {
  const strengths = plainStrengths(report.personalityProfile)
    .slice(0, 2)
    .map((s) => ({ label: s.label, meaning: s.meaning }));
  if (report.pilot) {
    const opts = report.pilot.startingOptions;
    // A "most supported" option's task goes first; among equals the fixed order is used and the
    // note says every option has its own task, so no tied option is presented as the better one.
    const lead = opts.find((o) => o.standing === 'most') ?? opts[0];
    return {
      strengths,
      options: opts.map((o) => ({ title: o.title, label: o.standingLabel })),
      action: lead ? { text: lead.actionThisWeek, forTitle: lead.title } : null,
      actionNote: opts.length > 1 ? 'Each option further down has its own task. Pick whichever appeals most.' : null,
    };
  }
  const all = report.careerMatches ?? [];
  const labels = recommendationLabels(all);
  const matches = all.slice(0, 3);
  return {
    strengths,
    options: matches.map((m, i) => ({ title: m.title, label: labels[i] })),
    action: report.thisWeek ? { text: report.thisWeek.action, forTitle: matches[0]?.title ?? null } : null,
    actionNote: null,
  };
}

/** What the whole report rests on — shown near the top of the web report and the PDF. */
export function reportBasis(name: string, method?: string): string {
  if (method === 'PILOT_STRUCTURED') {
    return `This report is based on ${name}'s choices in a short set of questions with fixed answers about school life. It describes preferences and interests ${name} reported about themselves. It did not test knowledge, skills or ability.`;
  }
  return `This report is based on ${name}'s answers in a short conversation about how they usually think and act. It describes preferences and tendencies ${name} reported about themselves. It did not test knowledge, skills or ability.`;
}

/** Shown with the career suggestions, on screen and in the PDF. */
export const SUGGESTION_LIMITS: string[] = [
  'A suggestion means the answers line up with traits often described for that kind of work. It does not predict success, a job, admission or earnings.',
  'Interests and personality keep developing, especially during school and college.',
  'Marks, subject requirements, costs, location and job availability also matter, and are not covered here.',
  'Suggestions only come from the careers in our list, so good options may be missing.',
];

/** Shown with pilot starting options, on screen and in the PDF. */
export const PILOT_SUGGESTION_LIMITS: string[] = [
  'A starting option means the activities picked point towards that kind of work. It does not predict success, a job, admission or earnings.',
  'Options marked "equally supported" were not separated by the answers, so they are not ranked.',
  'Interests keep developing, especially during school. Trying the weekly action is a better test than this report.',
  'Marks, subject requirements, costs, location and job availability also matter, and are not covered here.',
];

/** Practical next steps for checking whether a suggestion is worth pursuing. */
export const EXPLORE_STEPS: string[] = [
  'Read or watch what a normal working day looks like in this job.',
  'Talk to someone who does this work, and ask what they like and find hard.',
  'Try a small related task, club, or free beginner course.',
  'Check the entry routes: subjects, courses or exams this work needs.',
  'Compare it with one other suggestion before deciding anything.',
];

// Working professionals get the same points in their own terms — "school and college", marks and
// subject requirements don't apply to someone already in a job.
const PROFESSIONAL_SUGGESTION_LIMITS: string[] = [
  SUGGESTION_LIMITS[0],
  'Interests and priorities keep changing throughout a career.',
  'Experience, qualifications, pay, location and job availability also matter, and are not covered here.',
  SUGGESTION_LIMITS[3],
];

const PROFESSIONAL_EXPLORE_STEPS: string[] = [
  EXPLORE_STEPS[0],
  EXPLORE_STEPS[1],
  'Try a small related project at work, a side project, or a short course.',
  'Check the entry routes: experience, certifications or retraining this work needs.',
  EXPLORE_STEPS[4],
];

export function suggestionLimitsFor(audience: ReportAudience): string[] {
  return audience === 'PROFESSIONAL' ? PROFESSIONAL_SUGGESTION_LIMITS : SUGGESTION_LIMITS;
}

export function exploreStepsFor(audience: ReportAudience): string[] {
  return audience === 'PROFESSIONAL' ? PROFESSIONAL_EXPLORE_STEPS : EXPLORE_STEPS;
}

const JARGON: [RegExp, string][] = [
  [/\b(?:your|their|his|her|an?|the)\s+[EI][SN][TF][JP](?:-[AT])?\s+(?:type|profile|preferences?|personality)\b/gi, 'their natural style'],
  [/\s*\(?\b[EI][SN][TF][JP](?:-[AT])?\b\)?/g, ''],
  // "labels like MBTI" → "labels" (replacing the name here produced "labels like this assessment").
  [/\s*\b(?:like|such as)\s+(?:the\s+)?(?:Myers[- ]Briggs|MBTI|Big ?Five|OCEAN)(?:\s+(?:types?|labels?|test))?\b/gi, ''],
  [/\bMyers[- ]Briggs\b|\bMBTI\b|\bBig ?Five\b|\bOCEAN\b/gi, 'this assessment'],
  [/\bextra(?:v|ve)rsion\b/gi, 'social energy'],
  [/\bextro?vert(?:ed)?\b/gi, 'outgoing'],
  [/\bintroversion\b/gi, 'enjoying quiet time'],
  [/\bintrovert(?:ed)?\b/gi, 'reflective'],
  [/\bneuroticism\b/gi, 'sensitivity to stress'],
  [/\bconscientiousness\b/gi, 'responsibility'],
  [/\bagreeableness\b/gi, 'kindness'],
  [/\bopenness(?: to experience)?\b/gi, 'curiosity'],
  [/\b(?:high|low) (?:scores? (?:in|on) )?(?:sensing|intuition|thinking|feeling|judging|perceiving)\b/gi, 'their natural style'],
  [/\bpsychometric\b/gi, ''],
  [/\s{2,}/g, ' '],
];

/**
 * Safety net for AI-written text: removes type codes and framework terms that slip past the
 * prompt, and also cleans reports generated before the parent-friendly rewrite.
 */
export function plainText(text: string | undefined | null): string {
  if (!text) return '';
  return JARGON.reduce((t, [re, sub]) => t.replace(re, sub), text).replace(/\s+([.,;])/g, '$1').trim();
}

export function plainList(items: string[] | undefined | null): string[] {
  return (items ?? []).map(plainText).filter(Boolean);
}

export function firstName(fullName: string | undefined | null): string {
  return (fullName ?? '').trim().split(/\s+/)[0] || 'Your child';
}

/**
 * Who the report is written for. Class 10 reports go to parents; Class 12 to diploma and degree
 * students read their own report; working professionals get work-focused wording. Reports saved
 * before this split carry 'SELF', which reads as STUDENT.
 */
export type ReportAudience = 'PARENT' | 'STUDENT' | 'PROFESSIONAL';

export function audienceForEducation(level: string): ReportAudience {
  if (level === 'CLASS_10') return 'PARENT';
  if (level === 'WORKING_PROFESSIONAL') return 'PROFESSIONAL';
  return 'STUDENT';
}

export function normalizeAudience(audience: string | undefined | null): ReportAudience {
  return audience === 'PARENT' || audience === 'PROFESSIONAL' ? audience : 'STUDENT';
}

/** Headings and closing text that change with the reader. */
export function audienceCopy(audience: ReportAudience, name: string) {
  switch (audience) {
    case 'PARENT':
      return {
        kicker: 'A guide for parents',
        tipsTitle: `How you can help ${name} at home`,
        studyLabel: 'Study ideas',
        studyTitle: 'Study ideas to try',
        disclaimer:
          'This report is a guide for exploring strengths and career interests. It is not a medical or psychological diagnosis, and it should be used alongside conversations with teachers, counsellors and your child.',
      };
    case 'PROFESSIONAL':
      return {
        kicker: 'Strengths & career report',
        tipsTitle: 'Ways to put this into practice',
        // "Study" reads as school to someone already working.
        studyLabel: 'Learning ideas',
        studyTitle: 'Learning ideas to try',
        disclaimer:
          'This report is a guide for reflecting on your work preferences and exploring career options. It is not a psychological diagnosis or an assessment of job performance, and works best alongside conversations with a mentor, manager or career counsellor.',
      };
    default:
      return {
        kicker: 'Strengths & learning report',
        tipsTitle: `How family and friends can help ${name}`,
        studyLabel: 'Study ideas',
        studyTitle: 'Study ideas to try',
        disclaimer:
          'This report is a guide for exploring your strengths and career interests. It is not a medical or psychological diagnosis, and it works best alongside conversations with teachers, counsellors and family.',
      };
  }
}

export interface MbtiLetter {
  letter: string;
  name: string; // the side this person leans to, e.g. "Introversion"
  pair: string; // e.g. "Extraversion (E) or Introversion (I)"
  question: string; // what the pair is about, in plain words
  meaning: string; // what leaning this way usually looks like day to day
  balanced: boolean; // close to the middle — the letter could easily go the other way
}

const MBTI_PAIRS: { key: string; question: string; sides: [string, string, string, string][] }[] = [
  {
    key: 'E_I',
    question: 'Where you get your energy',
    sides: [
      ['E', 'Extraversion', 'Gets energy from being with people, and often thinks out loud.', 'Extraversion (E) or Introversion (I)'],
      ['I', 'Introversion', 'Recharges with quiet time, and likes to think before speaking.', 'Extraversion (E) or Introversion (I)'],
    ],
  },
  {
    key: 'S_N',
    question: 'What you notice first',
    sides: [
      ['S', 'Sensing', 'Notices facts, details and what is real and practical right now.', 'Sensing (S) or Intuition (N)'],
      ['N', 'Intuition', 'Notices patterns, ideas and what could be possible in the future.', 'Sensing (S) or Intuition (N)'],
    ],
  },
  {
    key: 'T_F',
    question: 'How you make decisions',
    sides: [
      ['T', 'Thinking', 'Decides mostly by logic: what makes the most sense and is fair to everyone.', 'Thinking (T) or Feeling (F)'],
      ['F', 'Feeling', 'Decides mostly by values: how the choice will affect the people involved.', 'Thinking (T) or Feeling (F)'],
    ],
  },
  {
    key: 'J_P',
    question: 'How you like to organise your time',
    sides: [
      ['J', 'Judging', 'Likes plans, lists and finishing things early. ("Judging" does not mean judgemental.)', 'Judging (J) or Perceiving (P)'],
      ['P', 'Perceiving', 'Likes to keep options open, adapt as things change, and often works in bursts.', 'Judging (J) or Perceiving (P)'],
    ],
  },
];

/** What MBTI is, in one breath — shown above the letters. */
export const MBTI_INTRO =
  'MBTI (Myers-Briggs Type Indicator) is a popular way to describe four everyday preferences. Each letter is one side of a pair, like being left- or right-handed: both sides are normal and neither is better. It does not measure intelligence or ability, and preferences can shift as you grow.';

/**
 * Plain-English reading of an MBTI result, letter by letter. The rest of the report avoids type
 * vocabulary; this is the one place it is named, because students and schools ask "what is my
 * type?" and deserve an honest explanation rather than silence.
 */
export function mbtiPlainGuide(profile: PersonalityProfileInput & { mbtiType?: string | null }): { code: string; letters: MbtiLetter[] } | null {
  if (profile.framework !== 'MBTI') return null;
  const letters = MBTI_PAIRS.map(({ key, question, sides }, i) => {
    const stored = profile.mbti?.scores?.[key]?.score;
    const fromType = profile.mbtiType?.toUpperCase()[i];
    // Stored scores lean toward the SECOND letter; fall back to the saved type code.
    const second = stored !== undefined ? stored >= 50 : fromType === sides[1][0];
    const [letter, name, meaning, pair] = sides[second ? 1 : 0];
    return { letter, name, pair, question, meaning, balanced: stored !== undefined && stored >= 40 && stored <= 60 };
  });
  return { code: letters.map((l) => l.letter).join(''), letters };
}
