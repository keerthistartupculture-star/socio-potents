'use client';

// "Come, check how it works": visitors tap one sample answer and watch it travel through the
// three steps. Fixed examples only: nothing is scored, saved or sent.
import { useState } from 'react';

const QUESTION = 'Your class is planning a farewell party. What do you do first?';

const CHOICES = [
  {
    answer: 'Make a list of who does what',
    strength: 'Planning & Organising',
    pattern: 'Likes clear plans and getting things done.',
    explore: 'Event Manager',
    tryThis: 'Plan one small family outing, start to finish.',
  },
  {
    answer: 'Get everyone excited about it',
    strength: 'Confidence with People',
    pattern: 'Gains energy from friends, groups and conversation.',
    explore: 'HR Manager',
    tryThis: 'Invite a quiet classmate into a group activity.',
  },
  {
    answer: 'Dream up a theme nobody has done',
    strength: 'Big-Picture Imagination',
    pattern: 'Spots patterns and dreams up ideas.',
    explore: 'Graphic Designer',
    tryThis: 'Design a poster for an event you like.',
  },
];

function Step({ n, title, active, accentColor, children }: { n: number; title: string; active: boolean; accentColor: string; children: React.ReactNode }) {
  return (
    <li className="relative flex gap-4 pb-10 last:pb-0">
      {n < 3 && <span aria-hidden className={`absolute bottom-0 left-[19px] top-10 w-0.5 transition-colors duration-500 ${active ? '' : 'bg-border'}`} style={active ? { backgroundColor: accentColor } : undefined} />}
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 font-serif text-lg font-semibold transition-colors duration-500 ${
          active ? 'border-foreground text-black' : 'border-border bg-background text-muted-foreground'
        }`}
        style={active ? { backgroundColor: accentColor } : undefined}
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 pt-1.5">
        <h2 className="font-semibold">{title}</h2>
        {children}
      </div>
    </li>
  );
}

export function TryItDemo({ accentColor }: { accentColor: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const choice = picked === null ? null : CHOICES[picked];
  const reveal = 'mt-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 motion-safe:duration-500';

  return (
    <ol>
      <Step n={1} title="You answer" active accentColor={accentColor}>
        <p id="demo-question" className="mt-2 text-lg">{QUESTION}</p>
        <div role="group" aria-labelledby="demo-question" className="mt-4 grid gap-2">
          {CHOICES.map((c, i) => (
            <button
              key={c.answer}
              type="button"
              aria-pressed={picked === i}
              onClick={() => setPicked(i)}
              className={`rounded-lg border-2 px-4 py-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 ${
                picked === i ? 'border-foreground text-black' : 'border-border bg-card hover:border-foreground'
              }`}
              style={picked === i ? { backgroundColor: accentColor } : undefined}
            >
              {c.answer}
            </button>
          ))}
        </div>
      </Step>

      <Step n={2} title="We find the pattern" active={choice !== null} accentColor={accentColor}>
        <div aria-live="polite">
          {choice ? (
            <div key={choice.strength} className={reveal}>
              <p className="font-serif text-2xl font-semibold">{choice.strength}</p>
              <p className="mt-1 text-sm text-muted-foreground">{choice.pattern}</p>
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Tap an answer above to see.</p>
          )}
        </div>
      </Step>

      <Step n={3} title="You get your report" active={choice !== null} accentColor={accentColor}>
        <div aria-live="polite">
          {choice ? (
            <dl key={choice.explore} className={`${reveal} grid gap-4 sm:grid-cols-2`}>
              <div>
                <dt className="text-sm text-muted-foreground">A career to explore</dt>
                <dd className="font-medium">{choice.explore}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">One thing to try this week</dt>
                <dd className="font-medium">{choice.tryThis}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Careers to explore, and one thing to try this week.</p>
          )}
        </div>
      </Step>
    </ol>
  );
}
