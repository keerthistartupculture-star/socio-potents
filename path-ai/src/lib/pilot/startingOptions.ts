import type { InterestCluster, PilotAxis } from './questionBank';

// Career starting options for the pilot report. An option is suggested because of the
// activities a student picked (interests); a matching everyday preference only adds a second,
// separate reason. careerTitle must match a seeded Career.title so the report can link it.
// Part of the versioned scoring rules: changing this list means bumping PILOT_SCORING_RULES_VERSION.

export interface StartingOptionRule {
  id: string;
  careerTitle: string;
  category: string;
  interests: InterestCluster[];
  /** A preference this work often draws on. Only cited when the answers actually lean that way. */
  preference?: { axis: PilotAxis; direction: 1 | -1; phrase: string };
  /** One small, concrete thing to try this week, tied to the activity. */
  action: string;
}

export const INTEREST_PHRASES: Record<InterestCluster, string> = {
  selling: 'selling and handling money',
  visual: 'design and making things look good',
  tech: 'computers and making things work',
  science: 'testing ideas and finding out how things work',
  helping: 'helping and teaching others',
  organising: 'organising people and events',
  speaking: 'speaking to a group',
  writing: 'writing',
  health: 'health and caring for people',
};

export const STARTING_OPTIONS: StartingOptionRule[] = [
  {
    id: 'sales',
    careerTitle: 'Sales Executive',
    category: 'Business',
    interests: ['selling', 'speaking'],
    preference: { axis: 'social', direction: 1, phrase: 'working with and talking to people' },
    action: 'Keep a simple tally at the canteen or a class sale for three days: what sells, at what time, and why you think so.',
  },
  {
    id: 'entrepreneur',
    careerTitle: 'Entrepreneur',
    category: 'Business',
    interests: ['selling', 'organising'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    action: 'Pick one thing your class could sell at the next school fair. Write down what it would cost to make and what you would charge.',
  },
  {
    id: 'marketing',
    careerTitle: 'Marketing Manager',
    category: 'Business',
    interests: ['selling', 'writing'],
    preference: { axis: 'social', direction: 1, phrase: 'working with and talking to people' },
    action: 'Find two posters or adverts at school or at home. Note who each one is trying to reach and what made you notice it.',
  },
  {
    id: 'graphic-design',
    careerTitle: 'Graphic Designer',
    category: 'Creative',
    interests: ['visual'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    action: 'Redesign one real school notice as a poster, then ask two classmates which version they would stop to read.',
  },
  {
    id: 'ui-ux',
    careerTitle: 'UI/UX Designer',
    category: 'Technology',
    interests: ['visual', 'tech'],
    preference: { axis: 'feeling', direction: 1, phrase: 'thinking about how other people feel' },
    action: 'Pick an app or website you use. Sketch on paper one screen you would change to make it easier to use, and write why.',
  },
  {
    id: 'content',
    careerTitle: 'Content Creator',
    category: 'Creative',
    interests: ['visual', 'writing', 'speaking'],
    preference: { axis: 'social', direction: 1, phrase: 'working with and talking to people' },
    action: 'Make a one-minute video or photo story about a school club or event, and ask a friend what they remembered from it.',
  },
  {
    id: 'software',
    careerTitle: 'Software Developer',
    category: 'Technology',
    interests: ['tech'],
    preference: { axis: 'social', direction: -1, phrase: 'focused work on your own' },
    action: 'Try one free beginner coding lesson, such as a block-coding puzzle, and finish one small exercise.',
  },
  {
    id: 'data',
    careerTitle: 'Data Analyst',
    category: 'Technology',
    interests: ['tech', 'science'],
    preference: { axis: 'ideas', direction: -1, phrase: 'practical, concrete detail' },
    action: 'Collect one small set of numbers, like how many students visit the library each day, and draw a simple bar chart.',
  },
  {
    id: 'science',
    careerTitle: 'Research Scientist',
    category: 'Science',
    interests: ['science'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    action: 'Pick one question you wonder about, like which soil helps a seed grow fastest, and plan a small test you could do.',
  },
  {
    id: 'teacher',
    careerTitle: 'Teacher',
    category: 'Education',
    interests: ['helping', 'speaking'],
    preference: { axis: 'feeling', direction: 1, phrase: 'thinking about how other people feel' },
    action: 'Explain one topic you know well to a younger student or sibling, then ask them to explain it back to you.',
  },
  {
    id: 'nurse',
    careerTitle: 'Registered Nurse',
    category: 'Healthcare',
    interests: ['health', 'helping'],
    preference: { axis: 'feeling', direction: 1, phrase: 'thinking about how other people feel' },
    action: "Ask your school's first-aid teacher, or a nurse you know, what a normal day of caring for people looks like.",
  },
  {
    id: 'operations',
    careerTitle: 'Operations Manager',
    category: 'Business',
    interests: ['organising'],
    preference: { axis: 'planning', direction: 1, phrase: 'planning and organising' },
    action: 'Offer to make the checklist for the next class or club event, and tick it off on the day.',
  },
  {
    id: 'writer',
    careerTitle: 'Writer / Author',
    category: 'Creative',
    interests: ['writing'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    action: 'Write a short piece (about 200 words) for the school magazine or notice board about something that happened at school.',
  },
  {
    id: 'lawyer',
    careerTitle: 'Lawyer',
    category: 'Law',
    interests: ['speaking', 'writing'],
    preference: { axis: 'feeling', direction: -1, phrase: 'fair, clear reasoning' },
    action: 'Take one side of a school debate topic and write three reasons for it and one reason against it.',
  },
];
