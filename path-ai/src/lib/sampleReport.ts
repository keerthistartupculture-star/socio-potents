// Fixed example report used by the public /report/sample page and for previewing the PDF layout.
// Built the same way as a real pilot report (reportService → pilotReportJson): a fictional
// student's fixed-choice answers go through the versioned scoring rules and templates, so the
// sample always shows exactly what the current rules produce.

import { scorePilotAnswers, type PilotAnswer } from '@/lib/pilot/scoringRules';
import { buildPilotReportSection } from '@/lib/pilot/reportTemplates';
import { audienceCopy } from '@/lib/parentReport';

const SAMPLE_NAME = 'Aarav';

/** A fictional Class 10 student's answers. */
export const SAMPLE_PILOT_ANSWERS: PilotAnswer[] = [
  { questionId: 'P01', optionIds: ['b'] },
  { questionId: 'P02', optionIds: ['a'] },
  { questionId: 'P04', optionIds: ['b'] },
  { questionId: 'P03', optionIds: ['a'] },
  { questionId: 'A01', optionIds: ['posters', 'models', 'experiments'] },
  { questionId: 'P05', optionIds: ['b'] },
  { questionId: 'P06', optionIds: ['a'] },
  { questionId: 'P07', optionIds: ['b'] },
  { questionId: 'A02', optionIds: ['design', 'build'] },
  { questionId: 'P08', optionIds: ['a'] },
  { questionId: 'P09', optionIds: ['c'] },
  { questionId: 'P10', optionIds: ['b'] },
  { questionId: 'P12', optionIds: ['a'] },
  { questionId: 'P11', optionIds: ['b'] },
];

const score = scorePilotAnswers('BIG_FIVE', SAMPLE_PILOT_ANSWERS);
const pilot = buildPilotReportSection({ name: SAMPLE_NAME, score, answered: SAMPLE_PILOT_ANSWERS.length });
const bigFive = score.personality.framework === 'BIG_FIVE' ? score.personality.result : null;

export const SAMPLE_REPORT = {
  meta: {
    assessmentId: 'sample-0000-report',
    userId: 'sample',
    studentName: 'Aarav Sharma',
    assessmentDate: '2026-09-28T10:30:00.000Z',
    assessmentType: 'BIG_FIVE' as const,
    educationLevel: 'CLASS_10',
    reportVersion: '3.0.0-pilot',
    audience: 'PARENT' as const,
    isMinor: true,
    method: 'PILOT_STRUCTURED',
  },
  executiveSummary: pilot.summary,
  personalityAnalysis: '',
  personalityProfile: {
    framework: 'BIG_FIVE' as const,
    bigFive: bigFive?.scores ?? null,
    confidenceOverall: bigFive?.overallConfidence ?? 0,
  },
  naturalStrengths: [] as string[],
  developmentAreas: [] as string[],
  learningStyle: {
    type: 'Study ideas to try',
    description:
      'The answers point to pictures, diagrams and videos as a good method to try first. Mixing it with other methods usually works best.',
    study_tips: [
      'Turn topics into diagrams, mind-maps and flowcharts before memorising them',
      'Watch a short explainer, then redraw the idea from memory',
      'Rewrite class notes in your own words the same day',
    ],
  },
  parentTips: [] as string[],
  workStudyStyle: {},
  careerMatches: pilot.startingOptions.map((o, i) => ({
    careerId: `sample-${i + 1}`,
    title: o.title,
    category: o.category,
    matchScore: o.evidence.length,
    reasoning: { whyItFits: o.interestReason ?? '' },
    skillGaps: [] as string[],
    educationPathway: [] as string[],
    entryLevelRoles: [] as string[],
  })),
  careerRoadmap: [] as string[],
  suggestedSkills: [] as string[],
  suggestedActivities: pilot.startingOptions.map((o) => o.actionThisWeek),
  careerRisksConsiderations: '',
  actionPlan: { day_30: [] as string[], day_60: [] as string[], day_90: [] as string[] },
  disclaimer: audienceCopy('PARENT', SAMPLE_NAME).disclaimer,
  pilot,
};
