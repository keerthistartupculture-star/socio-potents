import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PILOT_QUESTIONS, PILOT_QUESTION_BANK_VERSION, servedPilotQuestions, type PilotQuestion } from './questionBank';
import { PILOT_SCORING_RULES_VERSION, pickStartingOptions, scorePilotAnswers, validatePilotAnswer, type PilotAnswer } from './scoringRules';
import { STARTING_OPTIONS, type StartingOptionRule } from './startingOptions';
import { buildPilotReportSection } from './reportTemplates';
import { firstScreenSummary } from '../parentReport';

// Fictional students. Same everyday-preference answers for both; only activities differ.
const SHARED_PREFERENCES: PilotAnswer[] = [
  { questionId: 'P01', optionIds: ['b'] },
  { questionId: 'P02', optionIds: ['b'] },
  { questionId: 'P03', optionIds: ['b'] },
  { questionId: 'P04', optionIds: ['a'] },
  { questionId: 'P05', optionIds: ['b'] },
  { questionId: 'P06', optionIds: ['c'] },
  { questionId: 'P07', optionIds: ['b'] },
  { questionId: 'P08', optionIds: ['a'] },
  { questionId: 'P09', optionIds: ['b'] },
  { questionId: 'P10', optionIds: ['a'] },
  { questionId: 'P11', optionIds: ['b'] },
  { questionId: 'P12', optionIds: ['a'] },
];
const CANTEEN_STUDENT: PilotAnswer[] = [
  ...SHARED_PREFERENCES,
  { questionId: 'A01', optionIds: ['canteen'] },
  { questionId: 'A02', optionIds: ['budget'] },
];
const VISUAL_STUDENT: PilotAnswer[] = [
  ...SHARED_PREFERENCES,
  { questionId: 'A01', optionIds: ['posters'] },
  { questionId: 'A02', optionIds: ['design'] },
];

function report(answers: PilotAnswer[], name = 'Meena', framework: 'BIG_FIVE' | 'MBTI' = 'BIG_FIVE') {
  return buildPilotReportSection({ name, score: scorePilotAnswers(framework, answers), answered: answers.length });
}

describe('pilot scoring: determinism', () => {
  it('gives identical results for identical answers, every time', () => {
    for (const fw of ['BIG_FIVE', 'MBTI'] as const) {
      expect(scorePilotAnswers(fw, CANTEEN_STUDENT)).toEqual(scorePilotAnswers(fw, CANTEEN_STUDENT));
      expect(report(CANTEEN_STUDENT, 'Meena', fw)).toEqual(report(CANTEEN_STUDENT, 'Meena', fw));
    }
  });

  it('does not depend on the order answers arrive in', () => {
    const reversed = [...VISUAL_STUDENT].reverse().map((a) => ({ ...a, optionIds: [...a.optionIds].reverse() }));
    expect(scorePilotAnswers('MBTI', reversed)).toEqual(scorePilotAnswers('MBTI', VISUAL_STUDENT));
    expect(report(reversed)).toEqual(report(VISUAL_STUDENT));
  });

  it('never scores optional free text', () => {
    const withNotes = CANTEEN_STUDENT.map((a) => ({ ...a, note: 'I love drawing posters and helping younger kids, I hate selling.' }));
    expect(scorePilotAnswers('BIG_FIVE', withNotes)).toEqual(scorePilotAnswers('BIG_FIVE', CANTEEN_STUDENT));
    expect(report(withNotes)).toEqual(report(CANTEEN_STUDENT));
  });

  it('stamps the rules and bank versions on every result', () => {
    const r = report(CANTEEN_STUDENT);
    expect(r.rulesVersion).toBe(PILOT_SCORING_RULES_VERSION);
    expect(r.bankVersion).toBe(PILOT_QUESTION_BANK_VERSION);
  });
});

describe('pilot acceptance: same planning, different activity interests', () => {
  const canteen = report(CANTEEN_STUDENT);
  const visual = report(VISUAL_STUDENT);

  it('keeps the same planning-strength sentence', () => {
    expect(canteen.planningBand).toBe('plans-ahead');
    expect(canteen.planningSentence).toBe(visual.planningSentence);
  });

  it('gives different starting options, driven by the activities picked', () => {
    const a = canteen.startingOptions.map((o) => o.title);
    const b = visual.startingOptions.map((o) => o.title);
    expect(a).toEqual(['Entrepreneur', 'Marketing Manager', 'Sales Executive']);
    expect(b).toEqual(['Graphic Designer', 'UI/UX Designer']);
    expect(a.filter((t) => b.includes(t))).toEqual([]);
  });

  it('gives different actions to try this week', () => {
    const actionsA = canteen.startingOptions.map((o) => o.actionThisWeek);
    const actionsB = visual.startingOptions.map((o) => o.actionThisWeek);
    expect(actionsA.some((x) => /canteen|sell/i.test(x))).toBe(true);
    expect(actionsB.some((x) => /poster|sketch/i.test(x))).toBe(true);
    expect(actionsA.filter((x) => actionsB.includes(x))).toEqual([]);
  });

  it('grounds each reason in the choices the student made', () => {
    for (const o of canteen.startingOptions) {
      expect(o.interestReason).toContain('Run a stall at the canteen or school fair');
      expect(o.interestReason).toContain('Work out the budget and what we could sell');
    }
    for (const o of visual.startingOptions) {
      expect(o.interestReason).toContain('Design posters or notices for school events');
      // A preference reason appears only where the answers lean that way.
      expect(o.preferenceReason).toMatch(/leaned towards/);
    }
    // Social answers average close to neutral, so the people-facing reason is not claimed.
    expect(canteen.startingOptions.find((o) => o.id === 'sales')?.preferenceReason).toBeNull();
  });

  it('says results are self-reported preferences, not tested ability, and drops "Closer match"', () => {
    expect(canteen.basisNote).toMatch(/self-reported preferences, not tested ability/);
    expect(JSON.stringify(canteen)).not.toMatch(/Closer match|%|guarantee/i);
  });
});

describe('pilot starting options: ties and evidence', () => {
  // Writing only, with preferences that support none of the writing-related options.
  const WRITER: PilotAnswer[] = [
    ...SHARED_PREFERENCES.filter((a) => a.questionId !== 'P08' && a.questionId !== 'P12'),
    { questionId: 'P08', optionIds: ['a'] },
    { questionId: 'P12', optionIds: ['b'] },
    { questionId: 'A01', optionIds: ['magazine'] },
    { questionId: 'A02', optionIds: ['report'] },
  ];

  it('keeps a tie as a tie, and lists tied options it had no room for', () => {
    const r = report(WRITER);
    expect(r.startingOptions).toHaveLength(3);
    expect(r.startingOptions.every((o) => o.standing === 'equal')).toBe(true);
    expect(r.startingOptions.some((o) => o.standing === 'most')).toBe(false);
    expect(r.alsoEquallySupported).toEqual(['Writer / Author']);
    expect(r.tieNote).toMatch(/not ranked/);
  });

  it('only calls one option "most supported" when the evidence actually separates it', () => {
    const canteen = report(CANTEEN_STUDENT);
    expect(canteen.startingOptions[0]).toMatchObject({ title: 'Entrepreneur', standing: 'most' });
    expect(canteen.startingOptions.slice(1).every((o) => o.standing === 'also')).toBe(true);
  });

  it('falls back to preference-only leads, marked as weaker, when activities point to one option', () => {
    const outcome = pickStartingOptions(
      { axes: scorePilotAnswers('BIG_FIVE', SHARED_PREFERENCES).axes, activities: [] },
      STARTING_OPTIONS
    );
    expect(outcome.options.length).toBeGreaterThanOrEqual(2);
    expect(outcome.options.every((o) => o.basis === 'preferences-only')).toBe(true);
  });
});

describe('pilot starting options: standing and cut lists (synthetic rules)', () => {
  const axes = (over: Partial<Record<'social' | 'ideas' | 'feeling' | 'planning' | 'steady', number>> = {}) =>
    Object.fromEntries(
      (['social', 'ideas', 'feeling', 'planning', 'steady'] as const).map((k) => [k, { value: over[k] ?? 0, answered: 1 }])
    ) as ReturnType<typeof scorePilotAnswers>['axes'];
  const rule = (id: string, interests: StartingOptionRule['interests'], preference?: StartingOptionRule['preference']): StartingOptionRule => ({
    id,
    careerTitle: `Career ${id}`,
    category: 'Test',
    interests,
    preference,
    jobLink: `Work ${id}`,
    action: `Try ${id}`,
    checkNext: `Check ${id}`,
  });
  const act = (optionId: string, interests: StartingOptionRule['interests']) => ({ questionId: 'A01', optionId, label: optionId, interests });

  it('never calls a single preferences-only lead "most supported"', () => {
    const rules = [
      rule('only', ['science'], { axis: 'social', direction: 1, phrase: 'people' }),
      rule('other', ['tech'], { axis: 'social', direction: -1, phrase: 'alone' }),
    ];
    const out = pickStartingOptions({ axes: axes({ social: 1 }), activities: [] }, rules);
    expect(out.options).toHaveLength(1);
    expect(out.options[0]).toMatchObject({ basis: 'preferences-only' });
    expect(out.options[0].standing).not.toBe('most');
  });

  it('still calls a single activity-backed top option "most supported"', () => {
    const rules = [rule('top', ['visual', 'tech']), rule('next', ['tech'])];
    const out = pickStartingOptions({ axes: axes(), activities: [act('posters', ['visual']), act('coding', ['tech'])] }, rules);
    expect(out.options.map((o) => [o.rule.id, o.standing])).toEqual([
      ['top', 'most'],
      ['next', 'also'],
    ]);
  });

  it('lists lower-tier cuts as "also supported", never as equal to a stronger top option', () => {
    // 'top' has two activities behind it; b, c, d have one each. Room for two of them.
    const rules = [rule('top', ['visual', 'tech']), rule('b', ['tech']), rule('c', ['tech']), rule('d', ['tech'])];
    const out = pickStartingOptions({ axes: axes(), activities: [act('posters', ['visual']), act('coding', ['tech'])] }, rules);
    expect(out.options.map((o) => o.rule.id)).toEqual(['top', 'b', 'c']);
    expect(out.options[0].standing).toBe('most');
    expect(out.alsoEquallySupported).toEqual([]);
    expect(out.alsoSupported.map((r) => r.id)).toEqual(['d']);
  });

  it('words the two cut lists differently in the report', () => {
    const lower = buildPilotReportSection({ name: 'Asha', score: scorePilotAnswers('BIG_FIVE', CANTEEN_STUDENT), answered: 14 });
    expect(lower.alsoEquallySupportedNote ?? '').not.toMatch(/Sales|Marketing/);
    const tied = report([
      ...SHARED_PREFERENCES.filter((a) => a.questionId !== 'P08' && a.questionId !== 'P12'),
      { questionId: 'P08', optionIds: ['a'] },
      { questionId: 'P12', optionIds: ['b'] },
      { questionId: 'A01', optionIds: ['magazine'] },
      { questionId: 'A02', optionIds: ['report'] },
    ]);
    expect(tied.alsoEquallySupportedNote).toMatch(/just as well supported/);
    expect(tied.alsoSupportedNote).toBeNull();
  });
});

describe('pilot report language', () => {
  it('shows a visible line when Tamil is asked for but not available yet', () => {
    const ta = buildPilotReportSection({ name: 'Asha', score: scorePilotAnswers('BIG_FIVE', CANTEEN_STUDENT), answered: 14, preferredLanguage: 'ta' });
    expect(ta.language).toBe('en');
    expect(ta.requestedLanguage).toBe('ta');
    expect(ta.languageFallbackNote).toMatch(/Tamil version of this report is not available yet/);
    expect(report(CANTEEN_STUDENT).languageFallbackNote).toBeNull();
  });
});

describe('pilot answers: validation and review gate', () => {
  const a01 = PILOT_QUESTIONS.find((q) => q.id === 'A01')!;

  it('rejects empty, duplicate, unknown and too many choices', () => {
    expect(validatePilotAnswer(a01, [])).not.toBeNull();
    expect(validatePilotAnswer(a01, ['canteen', 'canteen'])).not.toBeNull();
    expect(validatePilotAnswer(a01, ['nope'])).not.toBeNull();
    expect(validatePilotAnswer(a01, ['canteen', 'posters', 'coding', 'debate'])).not.toBeNull();
    expect(validatePilotAnswer(a01, ['canteen', 'posters'])).toBeNull();
  });

  it('does not serve or score a question still in DRAFT', () => {
    const bank: PilotQuestion[] = PILOT_QUESTIONS.map((q) => (q.id === 'P04' ? { ...q, reviewStatus: 'DRAFT' } : q));
    expect(servedPilotQuestions(bank).map((q) => q.id)).not.toContain('P04');
    const score = scorePilotAnswers('BIG_FIVE', CANTEEN_STUDENT, bank);
    expect(score.ignored).toEqual(['P04']);
    expect(score.axes.planning.answered).toBe(1);
  });
});

describe('pilot question bank content', () => {
  const served = servedPilotQuestions();

  it('asks about planning or deadlines at most twice', () => {
    const planning = served.filter((q) => q.options.some((o) => o.axes?.planning !== undefined));
    expect(planning.length).toBeLessThanOrEqual(2);
    expect(served.filter((q) => /deadline|due in|last minute/i.test(q.text)).length).toBeLessThanOrEqual(1);
  });

  it('varies the school setting: classes, clubs, projects and events, never twice in a row', () => {
    const contexts = new Set(served.map((q) => q.context));
    for (const c of ['class', 'club', 'project', 'event']) expect(contexts.has(c as never)).toBe(true);
    served.slice(1).forEach((q, i) => expect(q.context).not.toBe(served[i].context));
  });

  it('every activity or subject choice leads to at least one starting option, except the deliberately neutral ones', () => {
    // A03 (subjects) offers PE and "none" so every student can answer honestly; they point to no career.
    const NEUTRAL = new Set(['A03:pe', 'A03:none']);
    for (const q of served.filter((x) => x.kind === 'activity')) {
      for (const o of q.options) {
        const leads = STARTING_OPTIONS.some((s) => s.interests.some((i) => o.interests?.includes(i)));
        expect(leads, `${q.id}:${o.id}`).toBe(!NEUTRAL.has(`${q.id}:${o.id}`));
      }
    }
  });

  it('asks about favourite subjects, so options never rest on activities and personality alone', () => {
    const subjects = served.find((q) => q.id === 'A03');
    expect(subjects?.kind).toBe('activity');
    expect(subjects?.text).toMatch(/subjects/);
    // Two students with identical everyday preferences and no activities picked, but different
    // subjects, must get different options grounded in their subject (not personality alone).
    const withBio = scorePilotAnswers('BIG_FIVE', [...SHARED_PREFERENCES, { questionId: 'A03', optionIds: ['biology'] }]);
    const withArt = scorePilotAnswers('BIG_FIVE', [...SHARED_PREFERENCES, { questionId: 'A03', optionIds: ['art'] }]);
    const bio = pickStartingOptions(withBio).options;
    const art = pickStartingOptions(withArt).options;
    expect(bio.map((o) => o.rule.careerTitle)).toContain('Registered Nurse');
    expect(art.map((o) => o.rule.careerTitle)).toContain('Graphic Designer');
    // Grounded in the subject they picked, so not a preferences-only lead.
    expect(bio.find((o) => o.rule.careerTitle === 'Registered Nurse')?.basis).toBe('activities');
    expect(art.find((o) => o.rule.careerTitle === 'Graphic Designer')?.basis).toBe('activities');
  });

  it('every starting option links to a seeded career', () => {
    const seed = fs.readFileSync(path.resolve(__dirname, '../../../prisma/seed.ts'), 'utf8');
    for (const s of STARTING_OPTIONS) expect(seed).toContain(`title: '${s.careerTitle}'`);
  });
});

describe('assessment mode', () => {
  it('defaults new attempts to the pilot flow, with AI only as an explicit opt-in', async () => {
    const { assessmentModeForNewAttempt, isPilotAssessment, PILOT_ATTEMPT_VERSIONS } = await import('@/lib/assessmentMode');
    expect(assessmentModeForNewAttempt('CLASS_10', {})).toBe('pilot');
    expect(assessmentModeForNewAttempt('CLASS_12', { ASSESSMENT_MODE: 'something-else' })).toBe('pilot');
    expect(assessmentModeForNewAttempt('CLASS_10', { ASSESSMENT_MODE: 'AI' })).toBe('ai');
    // The bank is about school life, so other levels keep the AI conversation.
    for (const level of ['DIPLOMA', 'UNDERGRADUATE', 'POSTGRADUATE', 'WORKING_PROFESSIONAL']) {
      expect(assessmentModeForNewAttempt(level, {})).toBe('ai');
    }
    expect(isPilotAssessment(PILOT_ATTEMPT_VERSIONS)).toBe(true);
    expect(PILOT_ATTEMPT_VERSIONS).toMatchObject({ aiModelVersion: 'none', scoringAlgorithmVersion: PILOT_SCORING_RULES_VERSION });
    expect(isPilotAssessment({ questionBankVersion: '1.0.0' })).toBe(false);
  });
});

describe('result quality: job-linked reasons, tasks and the first screen', () => {
  const canteen = report(CANTEEN_STUDENT);
  const visual = report(VISUAL_STUDENT);

  it('gives every career its own sentence about the real part of the job', () => {
    const links = STARTING_OPTIONS.map((s) => s.jobLink);
    for (const l of links) expect(l.length).toBeGreaterThan(40);
    expect(new Set(links).size).toBe(links.length);
    for (const o of [...canteen.startingOptions, ...visual.startingOptions]) expect(o.jobLink).toBeTruthy();
  });

  it('tells school students what to check next for every career, without assuming marks or eligibility', () => {
    const lines = STARTING_OPTIONS.map((s) => s.checkNext);
    for (const l of lines) {
      expect(l).toMatch(/^Check /);
      expect(l.length).toBeGreaterThan(60);
      // Things to look up, never claims about the student.
      expect(l).not.toMatch(/you are eligible|you qualify|your marks|you will get|guaranteed/i);
    }
    expect(new Set(lines).size).toBe(lines.length);
    for (const report of [canteen, visual]) {
      for (const o of report.startingOptions) expect(o.checkNext).toBeTruthy();
      expect(report.checkNextNote).toMatch(/does not know your marks or eligibility/);
      expect(report.checkNextNote).toMatch(/school counsellor/);
    }
  });

  it('uses the agreed mini tasks for Data Analyst and Graphic Designer', () => {
    const task = (title: string) => STARTING_OPTIONS.find((s) => s.careerTitle === title)!.action;
    expect(task('Data Analyst')).toMatch(/five numbers/);
    expect(task('Data Analyst')).toMatch(/biggest change/);
    expect(task('Graphic Designer')).toMatch(/club notice/);
    expect(task('Graphic Designer')).toMatch(/find the date and what to do/);
  });

  const profile = {
    framework: 'BIG_FIVE' as const,
    bigFive: {
      OPENNESS: { score: 0.8, confidence: 1 },
      CONSCIENTIOUSNESS: { score: 0.7, confidence: 1 },
      EXTRAVERSION: { score: 0.4, confidence: 1 },
      AGREEABLENESS: { score: 0.5, confidence: 1 },
      NEUROTICISM: { score: 0.5, confidence: 1 },
    },
  };

  it('leads a pilot report with two strengths, its options and one action from those options', () => {
    const fs1 = firstScreenSummary({ personalityProfile: profile, pilot: canteen });
    expect(fs1.strengths).toHaveLength(2);
    expect(fs1.options.map((o) => o.title)).toEqual(canteen.startingOptions.map((o) => o.title));
    expect(fs1.options.length).toBeGreaterThanOrEqual(2);
    expect(fs1.options.length).toBeLessThanOrEqual(3);
    expect(canteen.startingOptions.map((o) => o.actionThisWeek)).toContain(fs1.action?.text);
    expect(fs1.options.map((o) => o.title)).toContain(fs1.action?.forTitle);
    expect(fs1.actionNote).toMatch(/own task/);
    expect(JSON.stringify(fs1)).not.toMatch(/Closer match|%/);
  });

  it('gives the two demo students different options and actions on the first screen', () => {
    const a = firstScreenSummary({ personalityProfile: profile, pilot: canteen });
    const b = firstScreenSummary({ personalityProfile: profile, pilot: visual });
    expect(a.strengths).toEqual(b.strengths);
    expect(a.options.filter((o) => b.options.some((x) => x.title === o.title))).toEqual([]);
    expect(a.action?.text).not.toBe(b.action?.text);
  });

  it('uses the existing "this week" action for chat-based reports', () => {
    const fs2 = firstScreenSummary({
      personalityProfile: profile,
      careerMatches: [
        { title: 'Teacher', matchScore: 82 },
        { title: 'Writer / Author', matchScore: 70 },
        { title: 'Lawyer', matchScore: 60 },
        { title: 'Nurse', matchScore: 55 },
      ],
      thisWeek: { action: 'Explain one topic to a younger student.' },
    });
    expect(fs2.options.map((o) => o.title)).toEqual(['Teacher', 'Writer / Author', 'Lawyer']);
    expect(fs2.action).toEqual({ text: 'Explain one topic to a younger student.', forTitle: 'Teacher' });
  });
});
