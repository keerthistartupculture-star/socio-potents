// "Make the report easy to act on": the parts of a report that tie a suggestion back to what the
// person actually said, and give them one concrete thing to try this week.
//
// Pure functions only — used by the report generator (server) and the report page/PDF.

import { contentWords } from '@/lib/textSimilarity';
import type { ReportAudience } from '@/lib/parentReport';

export interface AnswerTurn {
  order: number;
  question: string;
  answer: string;
}

/** A short quote from one of the person's own answers and how it connects to a suggestion. */
// Type aliases (not interfaces) so they can be stored in Prisma JSON columns.
export type AnswerLink = {
  career: string;
  said: string;
  connection: string;
};

export type ThisWeek = {
  action: string;
  example: string;
};

// Answers about feelings, family, health or money are not quoted back in a report that a
// parent, teacher or counsellor may also read — only answers about activities and interests.
const SENSITIVE = /\b(sad|depress\w*|anxi\w*|stress\w*|scared|afraid|cry\w*|lonely|bull(y|ied|ying)|fight\w*|divorce\w*|died|death|sick|ill|illness|hospital|money|poor|parents?|mother|father|mom|mum|dad|family|brother|sister|boyfriend|girlfriend|religio\w*|caste)\b/i;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function trimQuote(text: string, max = 140): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t.replace(/[.,;:!?]+$/, '');
  const cut = t.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 40 ? cut.lastIndexOf(' ') : max).replace(/[.,;:!?]+$/, '')}…`;
}

// "designing" and "designer" stem differently ("design" / "designer"); treat words as related when
// one starts with the other and the shared part is a real word root (5+ letters).
function sharesRoot(word: string, careerWords: Set<string>): boolean {
  if (careerWords.has(word)) return true;
  for (const c of careerWords) {
    const [a, b] = word.length <= c.length ? [word, c] : [c, word];
    if (a.length >= 5 && b.startsWith(a)) return true;
  }
  return false;
}

/** The sentence of an answer that shares the most words with the career, trimmed for quoting. */
function bestSentence(answer: string, careerWords: Set<string>): { text: string; hits: number } {
  const sentences = answer.split(/(?<=[.!?])\s+|\n+/).filter((s) => s.trim());
  let best = { text: sentences[0] ?? answer, hits: 0 };
  for (const s of sentences) {
    let hits = 0;
    for (const w of contentWords(s)) if (sharesRoot(w, careerWords)) hits++;
    if (hits > best.hits) best = { text: s, hits };
  }
  return best;
}

/**
 * Picks the answer that best matches a career's words (title, area, skills, description), without
 * AI. Returns null when no answer mentions anything related — a report says nothing rather than
 * pretend a link that isn't there.
 */
export function pickAnswerForCareer(
  answers: AnswerTurn[],
  career: { title: string; category?: string; skills?: string[]; description?: string }
): { order: number; said: string } | null {
  const careerWords = contentWords([career.title, career.category ?? '', ...(career.skills ?? []), career.description ?? ''].join(' '));
  let best: { order: number; said: string; hits: number } | null = null;
  for (const a of answers) {
    if (!a.answer.trim() || SENSITIVE.test(a.answer)) continue;
    const s = bestSentence(a.answer, careerWords);
    if (s.hits > 0 && (!best || s.hits > best.hits)) best = { order: a.order, said: trimQuote(s.text), hits: s.hits };
  }
  return best && { order: best.order, said: best.said };
}

/**
 * Accepts the AI's quote only if it really is the person's own words from the answer it names and
 * that answer isn't a sensitive one. Anything else is dropped so the report never puts invented
 * words in someone's mouth.
 */
export function verifiedQuote(answers: AnswerTurn[], answerNumber: unknown, said: unknown): string | null {
  if (typeof said !== 'string' || !said.trim()) return null;
  const answer = answers.find((a) => a.order === Number(answerNumber))?.answer ?? '';
  if (!answer || SENSITIVE.test(answer)) return null;
  const quote = said.trim().replace(/^["'“‘]+|["'”’]+$/g, '');
  const words = norm(quote).split(' ').filter(Boolean);
  if (words.length < 3 || !norm(answer).includes(norm(quote))) return null;
  return trimQuote(quote);
}

/** Used when the AI link is missing or failed the check. */
export function fallbackConnection(name: string, career: string): string {
  return `That points to the same kind of thing people do every day as a ${career}, which is one reason it was suggested for ${name} to explore.`;
}

const SCHOOL_EXAMPLES: [RegExp, string][] = [
  [/software|comput|data|developer|program|cyber|\bit\b|ai\b|tech/i, 'in a computer or maths class, build a small spreadsheet or program for a class project, or sit in on one coding-club session'],
  [/design|art|media|film|animat|creative|architect|fashion|music|writ|journal/i, 'offer to design the poster or slides for a club event or a class project'],
  [/medic|health|nurs|doctor|pharma|bio|lab|scien|research/i, 'pick one experiment from science class, note what you observed, and ask the teacher what that work looks like as a job'],
  [/business|financ|account|commerce|market|sales|entrepreneur|bank|econom/i, 'help plan the budget or sales for a school fair or club event, even for one day'],
  [/teach|educat|social|psycholog|counsel|community|ngo|human resources|\bhr\b/i, 'explain a topic to a classmate who is stuck, or volunteer for one session of a club that helps others'],
  [/law|legal|govern|public|policy|civil service|diplom/i, 'join or watch one debate or model-UN session and write down the argument you found most convincing'],
  [/engineer|mechan|electr|civil|robot|manufactur/i, 'build or take apart something small in the science lab or at home and sketch how it works'],
  [/sport|fitness|coach|physio|athlet/i, 'help run one practice or warm-up for a school team and notice what the coach plans in advance'],
];

/** One small, specific thing to try within a week, with an example from school or work. */
export function fallbackThisWeek(audience: ReportAudience, name: string, career: string, category = ''): ThisWeek {
  if (audience === 'PROFESSIONAL') {
    return {
      action: `Spend one hour this week getting closer to ${career} work.`,
      example: `At work, ask to sit in on one meeting of a team that does ${career}-style work, or take on one small task from them, and note what you enjoyed.`,
    };
  }
  const topic = `${career} ${category}`;
  const example = SCHOOL_EXAMPLES.find(([re]) => re.test(topic))?.[1] ?? `ask a teacher which class project or club is closest to ${career} work, and join one session`;
  const who = audience === 'PARENT' ? name : 'you';
  return {
    action: `This week, ${who === 'you' ? 'try' : `${name} can try`} one small task linked to ${career}.`,
    example: `For example: ${example}. Afterwards, ${who === 'you' ? 'write down' : `ask ${name}`} what ${who === 'you' ? 'you' : 'they'} enjoyed and what felt hard.`,
  };
}
