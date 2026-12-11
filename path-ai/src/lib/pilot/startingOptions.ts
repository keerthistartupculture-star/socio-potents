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
  /**
   * What a school student should look up next: subjects, courses and entry routes to verify.
   * Worded as things to check, never as facts about the student — the report does not know their
   * marks, board or eligibility, and requirements differ by state and college.
   */
  checkNext: string;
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
    checkNext: 'Check which business courses after Class 12, such as B.Com or BBA, colleges near you offer and which subjects they ask for. Many sales jobs do not need one particular degree, so also ask local employers what they look for.',
  },
  {
    id: 'entrepreneur',
    careerTitle: 'Entrepreneur',
    category: 'Business',
    interests: ['selling', 'organising'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    jobLink: 'Running a small business means working out costs and prices, and organising people and stock to sell something.',
    action: 'Pick one thing your class could sell at the next school fair. Write down what it would cost to make and what you would charge.',
    checkNext: 'Check whether your school offers Commerce, Accountancy or Entrepreneurship in Class 11–12, and look for business or start-up programmes for students. There is no single required degree, so ask a local business owner how they started.',
  },
  {
    id: 'marketing',
    careerTitle: 'Marketing Manager',
    category: 'Business',
    interests: ['selling', 'writing'],
    preference: { axis: 'social', direction: 1, phrase: 'working with and talking to people' },
    jobLink: 'Marketing work is deciding who a product is for and writing posters, adverts and posts that reach those people.',
    action: 'Find two posters or adverts at school or at home. Note who each one is trying to reach and what made you notice it.',
    checkNext: 'Check which colleges offer BBA, B.Com or mass communication courses that include marketing, and which Class 12 subjects or entrance tests they ask for.',
  },
  {
    id: 'graphic-design',
    careerTitle: 'Graphic Designer',
    category: 'Creative',
    interests: ['visual'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    jobLink: 'Graphic designers lay out posters, notices and screens so that people spot the key message, like a date or what to do, at a glance.',
    action: 'Redesign one real club notice. Ask a friend to find the date and what to do, and see how quickly they find both. Fix whatever they missed.',
    checkNext: 'Check design courses, such as B.Des or a diploma in graphic or communication design: whether they have a drawing or design entrance test, and what kind of portfolio they ask to see.',
  },
  {
    id: 'ui-ux',
    careerTitle: 'UI/UX Designer',
    category: 'Technology',
    interests: ['visual', 'tech'],
    preference: { axis: 'feeling', direction: 1, phrase: 'thinking about how other people feel' },
    jobLink: 'UI/UX designers plan app and website screens, then watch real people use them and change what confuses them.',
    action: 'Pick an app or website you use. Sketch on paper one screen you would change to make it easier to use, and write why.',
    checkNext: 'Check design courses that teach interaction or UX design, such as some B.Des programmes, and their entrance tests. Also look at computer science courses with design options, and what portfolio work they expect.',
  },
  {
    id: 'content',
    careerTitle: 'Content Creator',
    category: 'Creative',
    interests: ['visual', 'writing', 'speaking'],
    preference: { axis: 'social', direction: 1, phrase: 'working with and talking to people' },
    jobLink: 'Content creators plan, film or write short pieces, and check what their audience actually remembers and shares.',
    action: 'Make a one-minute video or photo story about a school club or event, and ask a friend what they remembered from it.',
    checkNext: 'Check courses in media, mass communication or journalism and what they ask for. Many creators also learn through free online courses in video editing or writing, so look at those too.',
  },
  {
    id: 'software',
    careerTitle: 'Software Developer',
    category: 'Technology',
    interests: ['tech'],
    preference: { axis: 'social', direction: -1, phrase: 'focused work on your own' },
    jobLink: 'Software developers write instructions for computers, test them, and fix what does not work.',
    action: 'Try one free beginner coding lesson, such as a block-coding puzzle, and finish one small exercise.',
    checkNext: 'Check whether Computer Science or Informatics Practices is offered in your school for Class 11–12, and which subjects (often including Mathematics) the engineering, B.Sc or BCA courses you like ask for.',
  },
  {
    id: 'data',
    careerTitle: 'Data Analyst',
    category: 'Technology',
    interests: ['tech', 'science'],
    preference: { axis: 'ideas', direction: -1, phrase: 'practical, concrete detail' },
    jobLink: 'Data analysts collect numbers, turn them into charts and explain what changed and why it matters.',
    action: 'Write down five numbers you can collect this week, like how many students visit the library each day. Draw them as a simple chart and explain in one sentence the biggest change.',
    checkNext: 'Check whether you can take Mathematics, and Statistics if offered, in Class 11–12. Then look at courses such as B.Sc Statistics, B.Sc Data Science or computer science, and what each one requires.',
  },
  {
    id: 'science',
    careerTitle: 'Research Scientist',
    category: 'Science',
    interests: ['science'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    jobLink: 'Research scientists plan careful tests, record what happens and check whether the results support an idea.',
    action: 'Pick one question you wonder about, like which soil helps a seed grow fastest, and plan a small test you could do.',
    checkNext: 'Check which Class 11–12 science subjects (Physics, Chemistry, Biology, Mathematics) lead to the B.Sc courses you are curious about, and how those colleges choose students.',
  },
  {
    id: 'teacher',
    careerTitle: 'Teacher',
    category: 'Education',
    interests: ['helping', 'speaking'],
    preference: { axis: 'feeling', direction: 1, phrase: 'thinking about how other people feel' },
    jobLink: 'Teachers explain ideas in different ways, check what students have understood and help those who are stuck.',
    action: 'Explain one topic you know well to a younger student or sibling, then ask them to explain it back to you.',
    checkNext: 'Check which subject you would like to teach and the degree for it, then the teacher-training course (such as B.Ed) and any teacher eligibility test your state asks for.',
  },
  {
    id: 'nurse',
    careerTitle: 'Registered Nurse',
    category: 'Healthcare',
    interests: ['health', 'helping'],
    preference: { axis: 'feeling', direction: 1, phrase: 'thinking about how other people feel' },
    jobLink: 'Nurses care for patients every day: checking how they are, giving treatment and explaining it to families.',
    action: "Ask your school's first-aid teacher, or a nurse you know, what a normal day of caring for people looks like.",
    checkNext: 'Check the entry route for B.Sc Nursing in your state: which Class 12 subjects it asks for (usually including Physics, Chemistry and Biology) and whether there is an entrance exam. Also ask about diploma courses such as GNM.',
  },
  {
    id: 'operations',
    careerTitle: 'Operations Manager',
    category: 'Business',
    interests: ['organising'],
    preference: { axis: 'planning', direction: 1, phrase: 'planning and organising' },
    jobLink: 'Operations managers plan who does what and when, so events, shops or services run smoothly on the day.',
    action: 'Offer to make the checklist for the next class or club event, and tick it off on the day.',
    checkNext: 'Check business or management courses, such as BBA or B.Com, and what they ask for. Many people start in event, shop or delivery work, so ask a local business how their team leaders got started.',
  },
  {
    id: 'writer',
    careerTitle: 'Writer / Author',
    category: 'Creative',
    interests: ['writing'],
    preference: { axis: 'ideas', direction: 1, phrase: 'trying new ideas' },
    jobLink: 'Writers turn ideas and events into stories or articles, then redraft them until readers follow every line.',
    action: 'Write a short piece (about 200 words) for the school magazine or notice board about something that happened at school.',
    checkNext: 'Check courses in English, journalism or mass communication and what they ask for. Writing also grows with practice, so look for your school magazine, writing competitions or clubs.',
  },
  {
    id: 'lawyer',
    careerTitle: 'Lawyer',
    category: 'Law',
    interests: ['speaking', 'writing'],
    preference: { axis: 'feeling', direction: -1, phrase: 'fair, clear reasoning' },
    jobLink: 'Lawyers build an argument from facts, write it down clearly and speak for their side in front of others.',
    action: 'Take one side of a school debate topic and write three reasons for it and one reason against it.',
    checkNext: 'Check the five-year law courses after Class 12, such as BA LLB, the entrance tests they use (for example CLAT, or a university\'s own test) and the eligibility each college lists.',
  },
];
