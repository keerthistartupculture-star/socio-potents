import { describe, it, expect } from 'vitest';
import { fallbackThisWeek, pickAnswerForCareer, verifiedQuote } from './reportNextStep';
import { mbtiPlainGuide } from './parentReport';

const answers = [
  { order: 1, question: 'Weekend?', answer: 'I usually play cricket with friends. Sometimes I read.' },
  { order: 2, question: 'Group work?', answer: 'I like designing the slides and posters for our class projects so they look clear.' },
  { order: 3, question: 'Stress?', answer: 'My parents fight a lot and I design things to calm down.' },
];

describe('linking a suggestion to what the person said', () => {
  it("picks the answer that talks about the career's kind of work", () => {
    const pick = pickAnswerForCareer(answers, { title: 'Graphic Designer', category: 'Design & Creative', skills: ['Design tools'] });
    expect(pick?.order).toBe(2);
    expect(pick?.said).toMatch(/designing the slides/);
  });

  it('matches related word forms, like "designing" and "Designer"', () => {
    expect(pickAnswerForCareer(answers, { title: 'UX Designer' })?.order).toBe(2);
  });

  it('never quotes a sensitive answer, and says nothing when no answer fits', () => {
    expect(pickAnswerForCareer([answers[2]], { title: 'Graphic Designer' })).toBeNull();
    expect(pickAnswerForCareer(answers, { title: 'Chartered Accountant', category: 'Finance' })).toBeNull();
  });

  it("keeps the AI's quote only if those are the person's exact words", () => {
    expect(verifiedQuote(answers, 2, 'designing the slides and posters')).toBe('designing the slides and posters');
    expect(verifiedQuote(answers, 2, 'I love designing beautiful websites')).toBeNull();
    expect(verifiedQuote(answers, 1, 'designing the slides and posters')).toBeNull(); // wrong answer number
    expect(verifiedQuote(answers, 3, 'I design things to calm down')).toBeNull(); // sensitive
  });
});

describe('one thing to try this week', () => {
  it('uses school examples for students and work examples for professionals', () => {
    expect(fallbackThisWeek('STUDENT', 'Asha', 'Software Developer', 'Technology').example).toMatch(/class|club/);
    expect(fallbackThisWeek('PROFESSIONAL', 'Ravi', 'Data Analyst').example).toMatch(/At work/);
    expect(fallbackThisWeek('PARENT', 'Aarav', 'Architect').action).toMatch(/Aarav can try/);
  });
});

describe('MBTI in plain English', () => {
  it('explains each letter of the result', () => {
    const guide = mbtiPlainGuide({
      framework: 'MBTI',
      mbti: { scores: { E_I: { score: 80 }, S_N: { score: 70 }, T_F: { score: 30 }, J_P: { score: 55 } } },
    });
    expect(guide?.code).toBe('INTP');
    expect(guide?.letters.map((l) => l.name)).toEqual(['Introversion', 'Intuition', 'Thinking', 'Perceiving']);
    expect(guide?.letters[3].balanced).toBe(true);
    expect(guide?.letters[0].balanced).toBe(false);
  });

  it('falls back to the saved type code and is absent for Big Five reports', () => {
    expect(mbtiPlainGuide({ framework: 'MBTI', mbtiType: 'ESFJ' })?.code).toBe('ESFJ');
    expect(mbtiPlainGuide({ framework: 'BIG_FIVE' })).toBeNull();
  });
});
