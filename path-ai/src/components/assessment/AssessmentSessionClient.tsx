'use client';

import { BASE_PATH } from '@/lib/basePath';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Send, LogOut, CheckCircle2, RotateCcw, WifiOff, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { Progress } from '@/components/ui/Progress';
import { requestAccountCheck } from '@/components/auth/AccountGuard';

// The server answers 401/404 when this attempt isn't the signed-in account's — usually because
// another profile signed in from a different tab. Ask the account guard to confirm and close the tab.
function checkAccountOn(res: Response) {
  if (res.status === 401 || res.status === 404) requestAccountCheck();
}

interface Turn {
  order: number;
  question: string;
  answer: string;
  /** false for answers chosen from a list: they are scored from the choices, so not text-editable. */
  editable?: boolean;
  /** Set for answers chosen from a list: changed on review by re-picking, never by editing text. */
  choice?: { questionId: string; options: { id: string; label: string }[]; maxChoices: number; selected: string[] };
}

// A question as the server sends it. Pilot questions carry fixed options (pick one, or up to
// maxChoices) and may allow a short note in the student's own words, which is never scored.
// Conversation questions have no options and take a typed answer.
interface QuestionView {
  id?: string;
  text: string;
  options?: { id: string; label: string }[];
  maxChoices?: number;
  noteAllowed?: boolean;
}

// loading: reading the saved attempt · asking: waiting for an answer · sending: answer in flight
// saved: answer confirmed, next question on its way · review: enough answers — user checks them
// and presses Submit · completing: report being built
type Phase = 'loading' | 'asking' | 'sending' | 'saved' | 'review' | 'completing' | 'load-error';

/** Shown after the server confirms a save, while the next question is on its way. */
export const SAVED_MESSAGE = 'Answer saved. Loading next question…';
/** Kept above the next question once it is on screen, until the next answer is sent. */
export const SAVED_SHORT_MESSAGE = 'Answer saved.';

// Every answer is saved on the server the moment it is sent. The only thing that can be lost
// is text typed but not yet sent, so that draft is mirrored to this browser's storage and put
// back if the page is refreshed, closed or the connection drops.
const draftKey = (assessmentId: string) => `pathai:draft:${assessmentId}`;

function readDraft(assessmentId: string, question: string): string {
  try {
    const raw = localStorage.getItem(draftKey(assessmentId));
    if (!raw) return '';
    const draft = JSON.parse(raw) as { question?: string; text?: string };
    return draft.question === question ? draft.text ?? '' : '';
  } catch {
    return '';
  }
}

/** One answer on the review screen, with an Edit button to change it before submitting. */
function ReviewAnswer({
  assessmentId,
  turn,
  disabled,
  onEditing,
  onSaved,
}: {
  assessmentId: string;
  turn: Turn;
  disabled: boolean;
  onEditing: (order: number, editing: boolean) => void;
  onSaved: (order: number, answer: string, selected?: string[]) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(turn.answer);
  const [picked, setPicked] = useState<string[]>(turn.choice?.selected ?? []);
  const choice = turn.choice;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open(next: boolean) {
    setEditing(next);
    setError(null);
    if (next) {
      setValue(turn.answer);
      setPicked(turn.choice?.selected ?? []);
    }
    onEditing(turn.order, next);
  }

  function togglePick(id: string) {
    if (!choice) return;
    setPicked((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      if (choice.maxChoices === 1) return [id];
      return cur.length >= choice.maxChoices ? cur : [...cur, id];
    });
  }

  async function save() {
    if (choice ? picked.length === 0 : !value.trim()) {
      setError(choice ? 'Please choose an answer before saving.' : 'Please type an answer before saving.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/assessment/${assessmentId}/answer`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(choice ? { order: turn.order, optionIds: picked } : { order: turn.order, responseText: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        checkAccountOn(res);
        setError(data.error ?? 'Your change was not saved. Please try again.');
        return;
      }
      onSaved(turn.order, data.answer ?? value.trim(), choice ? (data.selected ?? picked) : undefined);
      open(false);
    } catch {
      setError('Network error — your change was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
      <p className="font-medium">
        <span className="text-muted-foreground">Q{turn.order}. </span>
        {turn.question}
      </p>
      {editing ? (
        <div className="mt-2 space-y-2">
          <label htmlFor={`edit-answer-${turn.order}`} className="sr-only">
            Edit your answer to question {turn.order}
          </label>
          {choice ? (
            <fieldset className="space-y-1.5" disabled={saving}>
              <legend className="text-xs text-muted-foreground">
                {choice.maxChoices > 1 ? `Choose up to ${choice.maxChoices}` : 'Choose one'}
              </legend>
              {choice.options.map((o) => {
                const on = picked.includes(o.id);
                const multi = choice.maxChoices > 1;
                return (
                  <label key={o.id} className={`flex cursor-pointer items-start gap-2 rounded-md border p-2 ${on ? 'border-primary bg-primary/5' : 'border-border'}`}>
                    <input
                      type={multi ? 'checkbox' : 'radio'}
                      name={`edit-q-${turn.order}`}
                      className="mt-0.5"
                      checked={on}
                      disabled={!on && multi && picked.length >= choice.maxChoices}
                      onChange={() => togglePick(o.id)}
                    />
                    <span>{o.label}</span>
                  </label>
                );
              })}
            </fieldset>
          ) : (
            <Textarea id={`edit-answer-${turn.order}`} value={value} onChange={(e) => setValue(e.target.value)} rows={3} maxLength={5000} disabled={saving} autoFocus />
          )}
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => open(false)} disabled={saving}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <p className="whitespace-pre-wrap">{turn.answer}</p>
          {(turn.editable !== false || choice) && (
            <Button size="sm" variant="ghost" onClick={() => open(true)} disabled={disabled} aria-label={`Edit your answer to question ${turn.order}`}>
              <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function writeDraft(assessmentId: string, question: string, text: string) {
  try {
    if (text) localStorage.setItem(draftKey(assessmentId), JSON.stringify({ question, text }));
    else localStorage.removeItem(draftKey(assessmentId));
  } catch {
    // Storage unavailable (private mode, blocked) — drafts just aren't kept; sent answers are.
  }
}

export function AssessmentSessionClient({ assessmentId }: { assessmentId: string; framework: 'BIG_FIVE' | 'MBTI' }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('loading');
  // The save confirmation never delays the next question: it is shown alongside it.
  const [savedNotice, setSavedNotice] = useState(false);
  const [history, setHistory] = useState<Turn[]>([]);
  const [question, setQuestion] = useState<QuestionView | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [minRequired, setMinRequired] = useState(15);
  const [textValue, setTextValue] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  // Review-screen answers currently open for editing; Submit waits until they are saved or cancelled.
  const [editingOrders, setEditingOrders] = useState<number[]>([]);
  const answerStartRef = useRef<number>(0);
  const busyRef = useRef(false); // blocks double-send / double-submit before React re-renders
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const chatRef = useRef<HTMLDivElement | null>(null);

  const answeredCount = history.length;
  const questionNumber = answeredCount + 1;

  useEffect(() => {
    setOnline(navigator.onLine);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  // Keep the newest message in view by scrolling the chat panel itself — scrollIntoView would
  // also scroll the whole window and push the answer box off screen.
  useEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [history, question, phase]);

  const showQuestion = useCallback(
    (q: QuestionView) => {
      setQuestion(q);
      setSelected([]);
      setTextValue(readDraft(assessmentId, q.text));
      setPhase('asking');
      answerStartRef.current = Date.now();
      // Choice questions start on the options; only typed answers jump to the text box.
      if (!q.options?.length) setTimeout(() => textareaRef.current?.focus(), 0);
    },
    [assessmentId]
  );

  // Rebuilds the screen from the server: every saved answer, the question currently waiting,
  // and whether the attempt is ready for review. Used on open/refresh and after any hiccup.
  const loadState = useCallback(async () => {
    setPhase('loading');
    setLoadError(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/assessment/${assessmentId}/question`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        checkAccountOn(res);
        throw new Error(data.error);
      }
      if (data.done) {
        router.push('/dashboard');
        return;
      }
      setHistory(data.history ?? []);
      setMinRequired(data.minRequired ?? 15);
      if (data.status === 'PAUSED') void fetch(`${BASE_PATH}/api/assessment/${assessmentId}/resume`, { method: 'POST' });
      if (data.readyToSubmit) {
        setQuestion(null);
        setPhase('review');
      } else {
        showQuestion(data.question);
      }
    } catch {
      setLoadError('We could not load your assessment. Your saved answers are safe — please check your connection and try again.');
      setSavedNotice(false);
      setPhase('load-error');
    }
  }, [assessmentId, router, showQuestion]);

  const initializedRef = useRef(false);
  useEffect(() => {
    // Guards against React StrictMode's dev-only double-invoke.
    if (initializedRef.current) return;
    initializedRef.current = true;
    void loadState();
  }, [loadState]);

  const isChoice = Boolean(question?.options?.length);
  const canSend = isChoice ? selected.length > 0 : Boolean(textValue.trim());

  function toggleOption(id: string) {
    if (!question) return;
    const max = question.maxChoices ?? 1;
    setSelected((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      if (max === 1) return [id];
      return cur.length >= max ? cur : [...cur, id];
    });
  }

  async function sendAnswer() {
    const typed = textValue.trim();
    if (busyRef.current || phase !== 'asking' || !question || !canSend) return;
    busyRef.current = true;
    setPhase('sending');
    setSavedNotice(false);
    setSendError(null);
    const durationMs = Date.now() - answerStartRef.current;
    const answer = isChoice
      ? [
          (question.options ?? []).filter((o) => selected.includes(o.id)).map((o) => o.label).join('; '),
          typed ? `(Added: ${typed})` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : typed;

    try {
      const res = await fetch(`${BASE_PATH}/api/assessment/${assessmentId}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isChoice
            ? { questionId: question.id, optionIds: selected, note: typed || null, durationMs }
            : { questionText: question.text, responseText: typed, inputMethod: 'TEXT', durationMs }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        checkAccountOn(res);
        // The typed answer stays in the box so it can be sent again as-is.
        setSendError(data.error ?? 'This answer may not have been saved. Please send it again.');
        setPhase('asking');
        return;
      }

      writeDraft(assessmentId, question.text, '');
      setHistory((h) => [
        ...h,
        {
          order: data.answeredCount || h.length + 1,
          question: question.text,
          answer,
          editable: !isChoice,
          choice:
            isChoice && question.id && question.options
              ? { questionId: question.id, options: question.options, maxChoices: question.maxChoices ?? 1, selected }
              : undefined,
        },
      ]);
      setTextValue('');
      setSelected([]);

      if (data.done) {
        setQuestion(null);
        setPhase('review');
        return;
      }
      setQuestion(null);
      setPhase('saved');
      setSavedNotice(true);
      if (data.followUp) {
        showQuestion(data.followUp);
      } else {
        await loadState();
      }
    } catch {
      setSendError(
        navigator.onLine
          ? 'The connection dropped before we could confirm this answer. Please send it again — it will not be counted twice.'
          : 'You are offline. Your typed answer is kept here — send it again once you are back online.'
      );
      setPhase('asking');
    } finally {
      busyRef.current = false;
    }
  }

  async function submitAssessment() {
    if (busyRef.current) return;
    busyRef.current = true;
    setPhase('completing');
    setSubmitError(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/assessment/${assessmentId}/complete`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reportId) {
        router.push(`/report/${data.reportId}`);
        return;
      }
      checkAccountOn(res);
      setSubmitError(data.error ?? 'All your answers are saved, but the report could not be built yet. Please press Submit again.');
      setPhase('review');
    } catch {
      setSubmitError('The connection dropped. All your answers are saved — please press Submit again when you are back online.');
      setPhase('review');
    } finally {
      busyRef.current = false;
    }
  }

  async function saveAndExit() {
    if (question) writeDraft(assessmentId, question.text, textValue);
    await fetch(`${BASE_PATH}/api/assessment/${assessmentId}/pause`, { method: 'POST' }).catch(() => undefined);
    router.push('/dashboard');
  }

  const progressValue = Math.min(100, Math.round((answeredCount / minRequired) * 100));

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col px-4 py-6 sm:py-8">
      <div className="mb-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="font-medium">
            {phase === 'review' || phase === 'completing'
              ? `All ${answeredCount} answers saved`
              : isChoice
                ? `Question ${questionNumber} of ${minRequired}`
                : `Question ${questionNumber} · at least ${minRequired} in total`}
          </p>
          <p className="text-xs text-muted-foreground">Attempt ID: {assessmentId.slice(-8)}</p>
        </div>
        <Progress value={progressValue} aria-label={`${answeredCount} of about ${minRequired} questions answered`} />
        <p className="text-xs text-muted-foreground">Each answer is saved as soon as you send it. You can leave and come back to continue.</p>
      </div>

      {!online && (
        <p role="status" className="mb-3 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <WifiOff className="h-4 w-4" aria-hidden /> You are offline. Your saved answers are safe; keep typing and send when the connection returns.
        </p>
      )}

      {phase === 'review' || phase === 'completing' ? (
        <section aria-labelledby="review-heading" className="flex-1 space-y-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <h1 id="review-heading" className="text-lg font-semibold">Review your answers</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              That&apos;s enough to build your report. Read through what you shared — use Edit to change any answer —
              then press Submit. Your report is created only when you submit.
            </p>
          </div>
          <ol className="space-y-3">
            {history.map((t) => (
              <ReviewAnswer
                key={t.order}
                assessmentId={assessmentId}
                turn={t}
                disabled={phase === 'completing'}
                onEditing={(order, editing) =>
                  setEditingOrders((list) => (editing ? [...list.filter((o) => o !== order), order] : list.filter((o) => o !== order)))
                }
                onSaved={(order, answer, selected) =>
                  setHistory((h) =>
                    h.map((x) => (x.order === order ? { ...x, answer, choice: x.choice && selected ? { ...x.choice, selected } : x.choice } : x))
                  )
                }
              />
            ))}
          </ol>
          {submitError && (
            <p role="alert" className="text-sm text-destructive">
              {submitError}
            </p>
          )}
          <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-background py-3 sm:flex-row sm:justify-between">
            <Button variant="ghost" onClick={saveAndExit} disabled={phase === 'completing'}>
              <LogOut className="h-4 w-4" aria-hidden /> Save &amp; exit
            </Button>
            <Button size="lg" onClick={submitAssessment} disabled={phase === 'completing' || editingOrders.length > 0}>
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              {phase === 'completing'
                ? 'Building your report…'
                : editingOrders.length > 0
                  ? 'Save or cancel your edit first'
                  : 'Submit and see my report'}
            </Button>
          </div>
        </section>
      ) : (
        <>
          <div
            ref={chatRef}
            className="max-h-[55vh] min-h-[240px] flex-1 space-y-4 overflow-y-auto rounded-xl border border-border bg-muted/30 p-4"
            aria-live="polite"
            aria-relevant="additions"
          >
            {history.map((t) => (
              <div key={t.order} className="space-y-4">
                <ChatBubble role="ai" text={t.question} />
                <ChatBubble role="user" text={t.answer} />
              </div>
            ))}
            {savedNotice && (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> {question ? SAVED_SHORT_MESSAGE : SAVED_MESSAGE}
              </p>
            )}
            {question && <ChatBubble role="ai" text={question.text} />}
            {phase === 'sending' && !isChoice && <ChatBubble role="user" text={textValue} pending />}
            {phase === 'loading' && !savedNotice && <p className="text-sm text-muted-foreground">Loading your conversation…</p>}
          </div>

          {phase === 'load-error' ? (
            <div className="mt-4 space-y-2 text-center">
              <p role="alert" className="text-sm text-destructive">{loadError}</p>
              <Button onClick={loadState}><RotateCcw className="h-4 w-4" aria-hidden /> Try again</Button>
            </div>
          ) : (
            <form
              className="mt-4 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void sendAnswer();
              }}
            >
              {isChoice && question?.options && (
                <fieldset className="space-y-2" disabled={phase !== 'asking'}>
                  <legend className="mb-1 text-sm font-medium">
                    {(question.maxChoices ?? 1) > 1 ? `Choose up to ${question.maxChoices}` : 'Choose one'}
                  </legend>
                  {question.options.map((o) => {
                    const on = selected.includes(o.id);
                    const multi = (question.maxChoices ?? 1) > 1;
                    return (
                      <label
                        key={o.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${
                          on ? 'border-primary bg-primary/5' : 'border-border'
                        }`}
                      >
                        <input
                          type={multi ? 'checkbox' : 'radio'}
                          name={`q-${question.id}`}
                          className="mt-0.5"
                          checked={on}
                          disabled={!on && multi && selected.length >= (question.maxChoices ?? 1)}
                          onChange={() => toggleOption(o.id)}
                        />
                        <span>{o.label}</span>
                      </label>
                    );
                  })}
                </fieldset>
              )}
              {(!isChoice || question?.noteAllowed) && (
              <>
              <label htmlFor="answer" className={isChoice ? 'block pt-1 text-xs text-muted-foreground' : 'sr-only'}>
                {isChoice
                  ? 'Want to add anything in your own words? (optional — it is kept for your counsellor and does not change your results)'
                  : `Your answer to question ${questionNumber}`}
              </label>
              <Textarea
                id="answer"
                ref={textareaRef}
                rows={isChoice ? 2 : 3}
                placeholder={isChoice ? 'Optional' : 'Type your answer…'}
                value={phase === 'sending' ? '' : textValue}
                aria-invalid={sendError ? true : undefined}
                aria-describedby={sendError ? 'send-error' : undefined}
                onChange={(e) => {
                  setTextValue(e.target.value);
                  if (question) writeDraft(assessmentId, question.text, e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendAnswer();
                  }
                }}
                disabled={phase !== 'asking'}
              />
              </>
              )}
              {sendError && (
                <p id="send-error" role="alert" className="text-sm text-destructive">{sendError}</p>
              )}
              <div className="flex items-center justify-between gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={saveAndExit}>
                  <LogOut className="h-4 w-4" aria-hidden /> Save &amp; exit
                </Button>
                <Button type="submit" size="sm" disabled={phase !== 'asking' || !canSend}>
                  <Send className="h-4 w-4" aria-hidden /> {phase === 'sending' ? 'Saving…' : sendError ? 'Send again' : 'Send'}
                </Button>
              </div>
            </form>
          )}
          <p className="mt-3 text-center text-xs text-muted-foreground">
            <Link href="/dashboard" className="underline">Back to dashboard</Link>
          </p>
        </>
      )}
    </div>
  );
}

function ChatBubble({ role, text, pending }: { role: 'ai' | 'user'; text: string; pending?: boolean }) {
  return (
    <div className={`flex ${role === 'ai' ? 'justify-start' : 'justify-end'}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
          role === 'ai' ? 'bg-secondary text-secondary-foreground' : 'bg-primary text-primary-foreground'
        } ${pending ? 'opacity-60' : ''}`}
      >
        <span className="sr-only">{role === 'ai' ? 'Question: ' : 'Your answer: '}</span>
        {text}
        {pending && <span className="sr-only"> (saving)</span>}
      </div>
    </div>
  );
}
