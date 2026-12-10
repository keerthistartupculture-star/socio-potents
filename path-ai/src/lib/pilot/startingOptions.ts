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
  /** The real part of this work that uses those activities, so each reason ends in the job itself. */
  jobLink: string;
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
    jobLink: 'Much of a sales job is talking to customers, finding out what they need and keeping track of what sells.',
    action: 'Keep a simple tally at the canteen or a class sale for three days: what sells, at what time, and why you think so.',
  },
  {
    id: 'entrepreneur',
    careerTitle: 'Entrepreneur',
    category: 'Business',
    interests: ['selling', 'organising'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    jobLink: 'Running a small business means working out costs and prices, and organising people and stock to sell something.',
    action: 'Pick one thing your class could sell at the next school fair. Write down what it would cost to make and what you would charge.',
  },
  {
    id: 'marketing',
    careerTitle: 'Marketing Manager',
    category: 'Business',
    interests: ['selling', 'writing'],
    preference: { axis: 'social', direction: 1, phrase: 'working with and talking to people' },
    jobLink: 'Marketing work is deciding who a product is for and writing posters, adverts and posts that reach those people.',
    action: 'Find two posters or adverts at school or at home. Note who each one is trying to reach and what made you notice it.',
  },
  {
    id: 'graphic-design',
    careerTitle: 'Graphic Designer',
    category: 'Creative',
    interests: ['visual'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    jobLink: 'Graphic designers lay out posters, notices and screens so that people spot the key message, like a date or what to do, at a glance.',
    action: 'Redesign one real club notice. Ask a friend to find the date and what to do, and see how quickly they find both. Fix whatever they missed.',
  },
  {
    id: 'ui-ux',
    careerTitle: 'UI/UX Designer',
    category: 'Technology',
    interests: ['visual', 'tech'],
    preference: { axis: 'feeling', direction: 1, phrase: 'thinking about how other people feel' },
    jobLink: 'UI/UX designers plan app and website screens, then watch real people use them and change what confuses them.',
    action: 'Pick an app or website you use. Sketch on paper one screen you would change to make it easier to use, and write why.',
  },
  {
    id: 'content',
    careerTitle: 'Content Creator',
    category: 'Creative',
    interests: ['visual', 'writing', 'speaking'],
    preference: { axis: 'social', direction: 1, phrase: 'working with and talking to people' },
    jobLink: 'Content creators plan, film or write short pieces, and check what their audience actually remembers and shares.',
    action: 'Make a one-minute video or photo story about a school club or event, and ask a friend what they remembered from it.',
  },
  {
    id: 'software',
    careerTitle: 'Software Developer',
    category: 'Technology',
    interests: ['tech'],
    preference: { axis: 'social', direction: -1, phrase: 'focused work on your own' },
    jobLink: 'Software developers write instructions for computers, test them, and fix what does not work.',
    action: 'Try one free beginner coding lesson, such as a block-coding puzzle, and finish one small exercise.',
  },
  {
    id: 'data',
    careerTitle: 'Data Analyst',
    category: 'Technology',
    interests: ['tech', 'science'],
    preference: { axis: 'ideas', direction: -1, phrase: 'practical, concrete detail' },
    jobLink: 'Data analysts collect numbers, turn them into charts and explain what changed and why it matters.',
    action: 'Write down five numbers you can collect this week, like how many students visit the library each day. Draw them as a simple chart and explain in one sentence the biggest change.',
  },
  {
    id: 'science',
    careerTitle: 'Research Scientist',
    category: 'Science',
    interests: ['science'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    jobLink: 'Research scientists plan careful tests, record what happens and check whether the results support an idea.',
    action: 'Pick one question you wonder about, like which soil helps a seed grow fastest, and plan a small test you could do.',
  },
  {
    id: 'teacher',
    careerTitle: 'Teacher',
    category: 'Education',
    interests: ['helping', 'speaking'],
    preference: { axis: 'feeling', direction: 1, phrase: 'thinking about how other people feel' },
    jobLink: 'Teachers explain ideas in different ways, check what students have understood and help those who are stuck.',
    action: 'Explain one topic you know well to a younger student or sibling, then ask them to explain it back to you.',
  },
  {
    id: 'nurse',
    careerTitle: 'Registered Nurse',
    category: 'Healthcare',
    interests: ['health', 'helping'],
    preference: { axis: 'feeling', direction: 1, phrase: 'thinking about how other people feel' },
    jobLink: 'Nurses care for patients every day: checking how they are, giving treatment and explaining it to families.',
    action: "Ask your school's first-aid teacher, or a nurse you know, what a normal day of caring for people looks like.",
  },
  {
    id: 'operations',
    careerTitle: 'Operations Manager',
    category: 'Business',
    interests: ['organising'],
    preference: { axis: 'planning', direction: 1, phrase: 'planning and organising' },
    jobLink: 'Operations managers plan who does what and when, so events, shops or services run smoothly on the day.',
    action: 'Offer to make the checklist for the next class or club event, and tick it off on the day.',
  },
  {
    id: 'writer',
    careerTitle: 'Writer / Author',
    category: 'Creative',
    interests: ['writing'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    jobLink: 'Writers turn ideas and events into stories or articles, then redraft them until readers follow every line.',
    action: 'Write a short piece (about 200 words) for the school magazine or notice board about something that happened at school.',
  },
  {
    id: 'lawyer',
    careerTitle: 'Lawyer',
    category: 'Law',
    interests: ['speaking', 'writing'],
    preference: { axis: 'feeling', direction: -1, phrase: 'fair, clear reasoning' },
    jobLink: 'Lawyers build an argument from facts, write it down clearly and speak for their side in front of others.',
    action: 'Take one side of a school debate topic and write three reasons for it and one reason against it.',
  },
];
