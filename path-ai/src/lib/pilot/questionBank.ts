// Pilot question bank: fixed, structured-choice questions for the school pilot.
//
// Unlike the AI conversation (assessmentService), every student here answers the same questions
// in the same order, and every answer is one of a fixed list of choices. Each choice carries the
// exact values the scoring rules (scoringRules.ts) add up, so the same answers always give the
// same result and nothing is read out of free text by a model.
//
// Rules for editing this file:
// - Changing wording, adding/removing a question or changing any choice's values changes results:
//   bump PILOT_QUESTION_BANK_VERSION (and PILOT_SCORING_RULES_VERSION if the maths changed).
// - Only questions with reviewStatus 'REVIEWED' are shown or scored. Set a new or reworded
//   question to 'DRAFT' until a counsellor has read it. See docs/pilot-scoring-rules.md.
// - Keep planning/deadline questions to the two below; vary the school setting (class, club,
//   project, event) rather than asking about deadlines again. A test enforces both.

export { PILOT_QUESTION_BANK_VERSION } from './versions';

export type Framework = 'BIG_FIVE' | 'MBTI';

/** Everyday preference axes, each from -1 to +1. Mapped onto Big Five / MBTI dimensions by the
 * scoring rules, so one bank serves both frameworks. */
export type PilotAxis = 'social' | 'ideas' | 'feeling' | 'planning' | 'steady';

/** Activity interests. These, not personality, are what pick the starting options. */
export type InterestCluster =
  | 'selling'
  | 'visual'
  | 'tech'
  | 'science'
  | 'helping'
  | 'organising'
  | 'speaking'
  | 'writing'
  | 'health';

export type SchoolContext = 'class' | 'club' | 'project' | 'event' | 'after-school';

export interface PilotOption {
  id: string;
  label: string;
  /** Preference values this choice adds, per axis (-1..1). */
  axes?: Partial<Record<PilotAxis, number>>;
  /** Activity interests this choice shows. */
  interests?: InterestCluster[];
}

export interface PilotQuestion {
  id: string;
  /** preference: one choice, feeds the axes. activity: up to maxChoices, feeds interests. */
  kind: 'preference' | 'activity';
  context: SchoolContext;
  text: string;
  options: PilotOption[];
  maxChoices: number;
  /** Students may add a sentence in their own words. It is kept for counsellors but NEVER scored. */
  noteAllowed: boolean;
  reviewStatus: 'REVIEWED' | 'DRAFT';
}

export const PILOT_QUESTIONS: PilotQuestion[] = [
  {
    id: 'P01',
    kind: 'preference',
    context: 'club',
    text: 'Your school is starting a new club. How would you most like to join in?',
    options: [
      { id: 'a', label: 'Help run the first meeting and welcome new members', axes: { social: 1 } },
      { id: 'b', label: 'Join along with one or two friends', axes: { social: 0.5 } },
      { id: 'c', label: 'Help behind the scenes, like setting up the room', axes: { social: -0.5 } },
      { id: 'd', label: 'Read about it first, then decide on my own', axes: { social: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P02',
    kind: 'preference',
    context: 'class',
    text: 'Your science teacher lets the class choose how to do a project. What would you pick?',
    options: [
      { id: 'a', label: 'Try an idea nobody in class has tried before', axes: { ideas: 1 } },
      { id: 'b', label: 'Take an idea from the textbook and improve it', axes: { ideas: 0.5 } },
      { id: 'c', label: 'Follow a clear worked example, step by step', axes: { ideas: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P04',
    kind: 'preference',
    context: 'project',
    text: 'Your class gets a project that is due in three weeks. What do you usually do?',
    options: [
      { id: 'a', label: 'Make a plan and start in the first week', axes: { planning: 1 } },
      { id: 'b', label: 'Start once I have a good idea, then speed up near the end', axes: { planning: 0 } },
      { id: 'c', label: 'Do most of it in the last few days', axes: { planning: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P03',
    kind: 'preference',
    context: 'class',
    text: "A classmate is upset because their group's mark was lower than they hoped. What do you do first?",
    options: [
      { id: 'a', label: 'Ask how they feel and try to cheer them up', axes: { feeling: 1 } },
      { id: 'b', label: 'Listen first, then look at the work with them', axes: { feeling: 0 } },
      { id: 'c', label: 'Help them see what went wrong so they can fix it', axes: { feeling: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'A01',
    kind: 'activity',
    context: 'club',
    text: 'Which of these school activities would you most like to do? Pick up to 3.',
    options: [
      { id: 'canteen', label: 'Run a stall at the canteen or school fair', interests: ['selling'] },
      { id: 'posters', label: 'Design posters or notices for school events', interests: ['visual'] },
      { id: 'coding', label: 'Join a coding or computer club', interests: ['tech'] },
      { id: 'experiments', label: 'Do experiments in the science club', interests: ['science'] },
      { id: 'tutoring', label: 'Help younger students with their lessons', interests: ['helping'] },
      { id: 'sportsday', label: 'Organise a sports day or class event', interests: ['organising'] },
      { id: 'debate', label: 'Take part in debates or school announcements', interests: ['speaking'] },
      { id: 'magazine', label: 'Write for the school magazine', interests: ['writing'] },
      { id: 'firstaid', label: 'Help in the first-aid or health club', interests: ['health', 'helping'] },
      { id: 'models', label: 'Build a working model or a simple circuit', interests: ['science', 'tech'] },
    ],
    maxChoices: 3,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P05',
    kind: 'preference',
    context: 'event',
    text: 'After the school annual day, how do you like to relax?',
    options: [
      { id: 'a', label: 'Hang out with a big group of friends', axes: { social: 1 } },
      { id: 'b', label: 'Chat with one close friend', axes: { social: -0.5 } },
      { id: 'c', label: 'Have some quiet time on my own', axes: { social: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P06',
    kind: 'preference',
    context: 'club',
    text: 'The eco club wants to cut waste in school. Which job sounds best to you?',
    options: [
      { id: 'a', label: 'Think up a new idea the school has never tried', axes: { ideas: 1 } },
      { id: 'b', label: 'Count and record how much waste each class makes', axes: { ideas: -1 } },
      { id: 'c', label: 'A bit of both', axes: { ideas: 0 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P07',
    kind: 'preference',
    context: 'after-school',
    text: 'The night before a class test, how do you usually feel?',
    options: [
      { id: 'a', label: 'Calm — I do a last check and go to sleep', axes: { steady: 1 } },
      { id: 'b', label: 'A little nervous, but it passes', axes: { steady: 0 } },
      { id: 'c', label: 'Very worried, and it is hard to settle', axes: { steady: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'A02',
    kind: 'activity',
    context: 'project',
    text: 'In a group project, which jobs would you pick for yourself? Pick up to 2.',
    options: [
      { id: 'budget', label: 'Work out the budget and what we could sell', interests: ['selling'] },
      { id: 'design', label: 'Make the charts, slides or poster look good', interests: ['visual'] },
      { id: 'facts', label: 'Find facts and test whether our idea works', interests: ['science'] },
      { id: 'build', label: 'Build the model or the working part', interests: ['tech'] },
      { id: 'present', label: 'Present it to the class', interests: ['speaking'] },
      { id: 'report', label: 'Write the report', interests: ['writing'] },
      { id: 'lead', label: 'Keep the team on track and share out the work', interests: ['organising'] },
      { id: 'photos', label: 'Take photos or make a short video about it', interests: ['visual'] },
    ],
    maxChoices: 2,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    // Subjects as well as activities, so options never rest on personality and activities alone.
    // A subject points to interests exactly like an activity does; PE and "none" point to none.
    id: 'A03',
    kind: 'activity',
    context: 'class',
    text: 'Which school subjects do you enjoy most? Pick up to 2.',
    options: [
      { id: 'maths', label: 'Mathematics', interests: ['tech', 'science'] },
      { id: 'physchem', label: 'Physics or Chemistry', interests: ['science'] },
      { id: 'biology', label: 'Biology', interests: ['health', 'science'] },
      { id: 'computers', label: 'Computer science', interests: ['tech'] },
      { id: 'commerce', label: 'Accountancy, Commerce or Economics', interests: ['selling', 'organising'] },
      { id: 'languages', label: 'English, Tamil or another language', interests: ['writing', 'speaking'] },
      { id: 'social', label: 'History, Civics or Social Science', interests: ['speaking'] },
      { id: 'art', label: 'Art or drawing', interests: ['visual'] },
      { id: 'pe', label: 'Physical education or sports' },
      { id: 'none', label: 'None of these stands out' },
    ],
    maxChoices: 2,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P08',
    kind: 'preference',
    context: 'club',
    text: 'Your sports or club team is choosing a captain. What matters most to you?',
    options: [
      { id: 'a', label: 'Someone who keeps everyone happy and included', axes: { feeling: 1 } },
      { id: 'b', label: 'Someone who makes fair, clear decisions', axes: { feeling: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P09',
    kind: 'preference',
    context: 'class',
    text: 'In a class group activity, which role do you usually end up in?',
    options: [
      { id: 'a', label: 'Speaking for the group', axes: { social: 1 } },
      { id: 'b', label: 'Sharing ideas in the discussion', axes: { social: 0.5 } },
      { id: 'c', label: "Writing down the group's ideas", axes: { social: -0.5 } },
      { id: 'd', label: 'Working on my part on my own', axes: { social: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P10',
    kind: 'preference',
    context: 'event',
    text: 'You are helping organise a club event. Which part suits you best?',
    options: [
      { id: 'a', label: 'Making the checklist and the timetable', axes: { planning: 1 } },
      { id: 'b', label: 'A mix of planning and sorting things out on the day', axes: { planning: 0 } },
      { id: 'c', label: 'Handling whatever comes up on the day', axes: { planning: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P12',
    kind: 'preference',
    context: 'project',
    text: 'When you start learning a new topic for a project, what helps you first?',
    options: [
      { id: 'a', label: 'The big idea and why it matters', axes: { ideas: 1 } },
      { id: 'b', label: 'A real example I can see or try', axes: { ideas: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
  {
    id: 'P11',
    kind: 'preference',
    context: 'event',
    text: 'Something goes wrong during a school match or performance. What usually happens next?',
    options: [
      { id: 'a', label: 'I move on quickly', axes: { steady: 1 } },
      { id: 'b', label: 'It bothers me for a while, then I let it go', axes: { steady: -0.5 } },
      { id: 'c', label: 'I keep thinking about it for days', axes: { steady: -1 } },
    ],
    maxChoices: 1,
    noteAllowed: true,
    reviewStatus: 'REVIEWED',
  },
];

/** Questions a student is actually asked, in order. Only reviewed questions. */
export function servedPilotQuestions(bank: PilotQuestion[] = PILOT_QUESTIONS): PilotQuestion[] {
  return bank.filter((q) => q.reviewStatus === 'REVIEWED');
}

export function findPilotQuestion(id: string, bank: PilotQuestion[] = PILOT_QUESTIONS): PilotQuestion | undefined {
  return bank.find((q) => q.id === id);
}
