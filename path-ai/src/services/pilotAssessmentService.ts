import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { Prisma } from '@prisma/client';
import type { Assessment, QuestionResponse } from '@prisma/client';
import { servedPilotQuestions, type PilotQuestion } from '@/lib/pilot/questionBank';
import { PILOT_SCORING_RULES_VERSION, scorePilotAnswers, validatePilotAnswer, type PilotAnswer } from '@/lib/pilot/scoringRules';
import { trackEvent } from '@/services/analyticsService';

// The pilot assessment flow: the next unanswered reviewed question, saving one structured answer,
// and reading the saved answers back for scoring. No AI call is made anywhere in here.

/** Raised for a choice that does not fit the question (routes turn it into a 400). */
export class PilotAnswerError extends Error {}

export interface ClientQuestion {
  id: string;
  text: string;
  dimension: string;
  isFollowUp: false;
  options: { id: string; label: string }[];
  maxChoices: number;
  noteAllowed: boolean;
}

export function toClientQuestion(q: PilotQuestion): ClientQuestion {
  return {
    id: q.id,
    text: q.text,
    dimension: q.kind,
    isFollowUp: false,
    options: q.options.map((o) => ({ id: o.id, label: o.label })),
    maxChoices: q.maxChoices,
    noteAllowed: q.noteAllowed,
  };
}

/** Saved answers as scoring input. Notes are deliberately left out. */
export async function loadPilotAnswers(assessmentId: string): Promise<PilotAnswer[]> {
  const rows = await prisma.questionResponse.findMany({
    where: { assessmentId, bankItemId: { not: null } },
    orderBy: { order: 'asc' },
    select: { bankItemId: true, choiceIds: true },
  });
  return rows.map((r) => ({ questionId: r.bankItemId!, optionIds: r.choiceIds }));
}

export async function scorePilotAssessment(assessment: Pick<Assessment, 'id' | 'framework'>) {
  return scorePilotAnswers(assessment.framework, await loadPilotAnswers(assessment.id));
}

function nextUnanswered(answered: Set<string>): PilotQuestion | undefined {
  return servedPilotQuestions().find((q) => !answered.has(q.id));
}

export async function pilotReadyToSubmit(assessmentId: string): Promise<boolean> {
  const answered = new Set((await loadPilotAnswers(assessmentId)).map((a) => a.questionId));
  return !nextUnanswered(answered);
}

const progressPercent = (answered: number, total: number) => (total ? Math.min(100, Math.round((answered / total) * 100)) : 100);

export async function getNextPilotQuestion(assessment: Assessment) {
  const rows = await prisma.questionResponse.findMany({ where: { assessmentId: assessment.id }, orderBy: { order: 'asc' } });
  const total = servedPilotQuestions().length;
  const history = rows.map((r) => historyTurn(r));
  const resumeInfo = { attemptId: assessment.id, status: assessment.status, history, answeredCount: rows.length, minRequired: total };
  const next = nextUnanswered(new Set(rows.map((r) => r.bankItemId).filter((x): x is string => Boolean(x))));
  if (!next) return { done: false as const, readyToSubmit: true as const, ...resumeInfo, progress: 100 };
  return {
    done: false as const,
    readyToSubmit: false as const,
    ...resumeInfo,
    question: toClientQuestion(next),
    progress: progressPercent(rows.length, total),
  };
}

/** A saved answer as the review screen shows it. Choice answers carry their options so the
 * student can re-pick them before submitting; their text is never edited directly. */
export function historyTurn(r: Pick<QuestionResponse, 'order' | 'questionTextSnapshot' | 'responseText' | 'bankItemId' | 'choiceIds'>) {
  const q = r.bankItemId ? servedPilotQuestions().find((x) => x.id === r.bankItemId) : undefined;
  return {
    order: r.order,
    question: r.questionTextSnapshot,
    answer: r.responseText,
    editable: false,
    choice: q
      ? { questionId: q.id, options: q.options.map((o) => ({ id: o.id, label: o.label })), maxChoices: q.maxChoices, selected: r.choiceIds }
      : undefined,
  };
}

function answerText(question: PilotQuestion, optionIds: string[], note: string | null): string {
  const labels = question.options.filter((o) => optionIds.includes(o.id)).map((o) => o.label);
  return note ? `${labels.join('; ')}\n(Added: ${note})` : labels.join('; ');
}

/** Choices in the bank's own order, so identical answers are stored identically. */
function normalisedChoices(question: PilotQuestion, optionIds: string[]): string[] {
  return question.options.map((o) => o.id).filter((id) => optionIds.includes(id));
}

const MAX_SAVE_ATTEMPTS = 5;

async function resultAfter(assessmentId: string, saved: QuestionResponse) {
  const answered = new Set((await loadPilotAnswers(assessmentId)).map((a) => a.questionId));
  const next = nextUnanswered(answered);
  return next
    ? { response: saved, followUp: toClientQuestion(next), done: false as const }
    : { response: saved, followUp: null as null, done: true as const };
}

/** Saves one structured answer. A repeat for an already-answered question returns the saved one. */
export async function submitPilotResponse(params: {
  assessment: Assessment;
  questionId: string;
  optionIds: string[];
  note?: string | null;
  durationMs?: number;
}) {
  const { assessment, questionId, durationMs } = params;
  const question = servedPilotQuestions().find((q) => q.id === questionId) ?? null;
  if (!question) throw new PilotAnswerError('That question is not part of this assessment. Please reload the page.');

  const optionIds = normalisedChoices(question, params.optionIds);
  const problem = validatePilotAnswer(question, params.optionIds);
  if (problem) throw new PilotAnswerError(problem);

  const existing = await prisma.questionResponse.findFirst({ where: { assessmentId: assessment.id, bankItemId: question.id } });
  if (existing) return resultAfter(assessment.id, existing);

  const note = params.note?.trim() ? params.note.trim().slice(0, 500) : null;

  // Order is "answers so far + 1". Two answers to different questions sent at the same moment can
  // both pick the same order; the unique (assessmentId, order) index rejects the second, which then
  // retries with a fresh order. A clash on the SAME question means it was already saved: return that.
  let saved: QuestionResponse | null = null;
  let order = 0;
  for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS && !saved; attempt += 1) {
    order = (await prisma.questionResponse.count({ where: { assessmentId: assessment.id } })) + 1;
    try {
      saved = await prisma.questionResponse.create({
        data: {
          assessmentId: assessment.id,
          questionId: null,
          bankItemId: question.id,
          choiceIds: optionIds,
          note,
          questionTextSnapshot: question.text,
          responseText: answerText(question, optionIds, note),
          inputMethod: 'TEXT',
          dimensionSignals: {},
          confidence: 1,
          aiReasoningSummary: `Structured choice; scored by ${PILOT_SCORING_RULES_VERSION}. Notes are not scored.`,
          order,
          durationMs,
        },
      });
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
      const same = await prisma.questionResponse.findFirst({ where: { assessmentId: assessment.id, bankItemId: question.id } });
      if (same) {
        logger.warn('Concurrent submit of the same pilot question; returning the saved one', { assessmentId: assessment.id });
        return resultAfter(assessment.id, same);
      }
      logger.warn('Pilot answer order clash; retrying with a fresh order', { assessmentId: assessment.id, order, attempt });
    }
  }
  if (!saved) throw new Error('Could not save the answer after repeated order clashes.');

  await trackEvent(assessment.userId, 'assessment_question_answered', {
    assessment_id: assessment.id,
    input_method: 'CHOICE',
    question_number: order,
  });

  const total = servedPilotQuestions().length;
  const pct = progressPercent(order, total);
  const progress = await prisma.assessmentProgress.findUnique({ where: { assessmentId: assessment.id } });
  if (progress) {
    const now = new Date();
    const data: { reached25At?: Date; reached50At?: Date; reached75At?: Date } = {};
    if (pct >= 25 && !progress.reached25At) data.reached25At = now;
    if (pct >= 50 && !progress.reached50At) data.reached50At = now;
    if (pct >= 75 && !progress.reached75At) data.reached75At = now;
    if (Object.keys(data).length) await prisma.assessmentProgress.update({ where: { assessmentId: assessment.id }, data });
  }

  return resultAfter(assessment.id, saved);
}

/** Review screen: replace the choices of an answer already given, before submitting. The note is
 * kept. Choices and the shown text change together, and are validated like a first answer. */
export async function editPilotChoice(assessment: Assessment, order: number, rawOptionIds: string[]) {
  const existing = await prisma.questionResponse.findUnique({ where: { assessmentId_order: { assessmentId: assessment.id, order } } });
  if (!existing?.bankItemId) throw new PilotAnswerError('That answer could not be found. Please refresh the page.');
  const question = servedPilotQuestions().find((q) => q.id === existing.bankItemId);
  if (!question) throw new PilotAnswerError('That question is no longer part of this assessment.');
  const problem = validatePilotAnswer(question, rawOptionIds);
  if (problem) throw new PilotAnswerError(problem);
  const optionIds = normalisedChoices(question, rawOptionIds);
  if (optionIds.join(',') === existing.choiceIds.join(',')) return existing;
  return prisma.questionResponse.update({
    where: { id: existing.id },
    data: { choiceIds: optionIds, responseText: answerText(question, optionIds, existing.note) },
  });
}
