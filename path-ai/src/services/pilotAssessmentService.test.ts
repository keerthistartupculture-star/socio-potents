import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';

// In-memory stand-in for the QuestionResponse table, with the real unique index on
// (assessmentId, order). Used to replay two answers to different questions sent at once.
type Row = { id: string; assessmentId: string; bankItemId: string | null; choiceIds: string[]; order: number; [k: string]: unknown };
let rows: Row[] = [];
let countGate: { waiting: (() => void)[]; size: number } | null = null;

vi.mock('@/lib/prisma', () => ({
  prisma: {
    questionResponse: {
      findFirst: vi.fn(async ({ where }: { where: { assessmentId: string; bankItemId: string } }) =>
        rows.find((r) => r.assessmentId === where.assessmentId && r.bankItemId === where.bankItemId) ?? null
      ),
      findMany: vi.fn(async ({ where }: { where: { assessmentId: string } }) =>
        rows.filter((r) => r.assessmentId === where.assessmentId).sort((a, b) => a.order - b.order)
      ),
      count: vi.fn(async ({ where }: { where: { assessmentId: string } }) => {
        const n = rows.filter((r) => r.assessmentId === where.assessmentId).length;
        // Hold the first round of counts until every request has read the same count: the race.
        if (countGate) {
          const gate = countGate;
          await new Promise<void>((resolve) => {
            gate.waiting.push(resolve);
            if (gate.waiting.length === gate.size) {
              countGate = null;
              gate.waiting.forEach((r) => r());
            }
          });
        }
        return n;
      }),
      create: vi.fn(async ({ data }: { data: Omit<Row, 'id'> }) => {
        if (rows.some((r) => r.assessmentId === data.assessmentId && r.order === data.order)) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed on (assessmentId, order)', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row = { ...data, id: `r${rows.length + 1}` } as Row;
        rows.push(row);
        return row;
      }),
      findUnique: vi.fn(async ({ where }: { where: { assessmentId_order: { assessmentId: string; order: number } } }) =>
        rows.find((r) => r.assessmentId === where.assessmentId_order.assessmentId && r.order === where.assessmentId_order.order) ?? null
      ),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Row> }) => {
        const row = rows.find((r) => r.id === where.id)!;
        Object.assign(row, data);
        return row;
      }),
    },
    assessmentProgress: { findUnique: vi.fn(async () => null), update: vi.fn() },
  },
}));
vi.mock('@/services/analyticsService', () => ({ trackEvent: vi.fn() }));

const { submitPilotResponse, editPilotChoice, PilotAnswerError } = await import('./pilotAssessmentService');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const assessment = { id: 'a1', userId: 'u1', framework: 'BIG_FIVE' } as any;

beforeEach(() => {
  rows = [];
  countGate = null;
});

describe('submitPilotResponse: two answers at the same moment', () => {
  it('saves both, with different orders, and returns each saved row', async () => {
    countGate = { waiting: [], size: 2 };
    const [first, second] = await Promise.all([
      submitPilotResponse({ assessment, questionId: 'P01', optionIds: ['a'] }),
      submitPilotResponse({ assessment, questionId: 'P02', optionIds: ['b'] }),
    ]);

    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.order).sort()).toEqual([1, 2]);
    expect(first.response).not.toBeNull();
    expect(second.response).not.toBeNull();
    expect(first.response.bankItemId).toBe('P01');
    expect(second.response.bankItemId).toBe('P02');
    expect(first.response.order).not.toBe(second.response.order);
  });

  it('returns the already-saved row when the same question is sent twice at once', async () => {
    countGate = { waiting: [], size: 2 };
    const [a, b] = await Promise.all([
      submitPilotResponse({ assessment, questionId: 'P01', optionIds: ['a'] }),
      submitPilotResponse({ assessment, questionId: 'P01', optionIds: ['a'] }),
    ]);
    expect(rows).toHaveLength(1);
    expect(a.response.id).toBe(b.response.id);
  });
});

describe('editPilotChoice: re-picking on the review screen', () => {
  it('changes the choices and the shown text together, and keeps the note', async () => {
    await submitPilotResponse({ assessment, questionId: 'A01', optionIds: ['canteen'], note: 'Every Friday' });
    const before = { ...rows[0] };
    const updated = await editPilotChoice(assessment, 1, ['posters', 'magazine']);
    expect(updated.choiceIds).toEqual(['posters', 'magazine']);
    expect(updated.responseText).not.toBe(before.responseText);
    expect(updated.responseText).toMatch(/Every Friday/);
    expect(updated.note).toBe('Every Friday');
  });

  it('rejects choices that do not fit the question', async () => {
    await submitPilotResponse({ assessment, questionId: 'P01', optionIds: ['a'] });
    await expect(editPilotChoice(assessment, 1, ['a', 'b'])).rejects.toBeInstanceOf(PilotAnswerError);
    await expect(editPilotChoice(assessment, 1, [])).rejects.toBeInstanceOf(PilotAnswerError);
    expect(rows[0].choiceIds).toEqual(['a']);
  });
});
