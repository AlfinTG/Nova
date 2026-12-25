import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { addDays, DAY_INITIALS, formatLong, formatWeekdayLong, todayKey, weekdayMon } from '../lib/date';
import { dayOf, habitDone, streaks } from '../lib/actions';
import { SLEEP_GOAL, STEPS_GOAL, WATER_GOAL } from '../lib/defaults';
import { Card, CheckIcon, EditText, Empty, PageHead, Range } from '../components/ui';

const CHECK_ROWS: { field: 'energy' | 'mood' | 'focus' | 'read'; label: string }[] = [
  { field: 'energy', label: 'Energy' },
  { field: 'mood', label: 'Mood' },
  { field: 'focus', label: 'Focus' },
  { field: 'read', label: 'Read' },
];

export default function Today() {
  const { profile: p, dispatch } = useStore();
  const [newHabit, setNewHabit] = useState('');
  if (!p) return null;

  const today = todayKey();
  const d = dayOf(p, today);
  const first = p.name.split(' ')[0];
  const hour = new Date().getHours();
  const greet = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const water = d.water || 0;
  const sleep = d.sleep || 0;
  const steps = d.steps || 0;
  const st = streaks(p, today);
  const habitCount = p.habits.filter((h) => habitDone(p, h.id, today)).length;
  const checkin = p.checkins[today] || {};
  const slippedToday = p.slipDates.includes(today);

  // sleep: last 7 nights ending today
  const nights = useMemo(() => {
    const out: { key: string; value: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const key = addDays(today, -i);
      out.push({ key, value: dayOf(p, key).sleep || 0 });
    }
    return out;
  }, [p, today]);
  const sleepMax = Math.max(SLEEP_GOAL, ...nights.map((n) => n.value));
  const sleepNights = nights.filter((n) => n.value > 0);
  const sleepAvg = sleepNights.length ? sleepNights.reduce((s, n) => s + n.value, 0) / sleepNights.length : 0;

  // steps ring
  const r = 44;
  const circ = 2 * Math.PI * r;
  const stepPct = Math.min(1, steps / STEPS_GOAL);

  const addHabit = () => {
    const name = newHabit.trim();
    if (!name) return;
    dispatch({ type: 'habit.add', name });
    setNewHabit('');
  };

  return (
    <>
      <PageHead
        title={`${greet}, ${first}.`}
        sub={`${formatWeekdayLong(today)}, ${formatLong(today)}${p.mainGoal ? `. Your year: ${p.mainGoal}.` : '.'}`}
      />
      <div className="grid">
        {/* Water */}
        <Card className="c4" title="Water" note={`${water} of ${WATER_GOAL} glasses`}>
          <div className="metric">
            {water}
            <small>/ {WATER_GOAL}</small>
          </div>
          <div className="glasses" aria-hidden="true">
            {Array.from({ length: WATER_GOAL }, (_, i) => (
              <span key={i} className={`glass ${i < water ? 'full' : ''}`} />
            ))}
          </div>
          <div className="row mt">
            <button className="btn" onClick={() => dispatch({ type: 'water.add', glasses: -1 })} disabled={water <= 0}>
              -1
            </button>
            <button className="btn primary" onClick={() => dispatch({ type: 'water.add', glasses: 1 })}>
              +1 glass
            </button>
          </div>
        </Card>

        {/* Sleep */}
        <Card className="c8" title="Sleep" note={sleepNights.length ? `${sleepAvg.toFixed(1)} h average` : '7 night view'}>
          <div className="row spread">
            <div className="metric">
              {sleep || 0}
              <small>h last night</small>
            </div>
            <div className="row">
              <button className="btn" onClick={() => dispatch({ type: 'sleep.set', hours: Math.max(0, sleep - 0.5) })}>
                -30 min
              </button>
              <button className="btn" onClick={() => dispatch({ type: 'sleep.set', hours: sleep + 0.5 })}>
                +30 min
              </button>
            </div>
          </div>
          <div className="bars" role="img" aria-label="Sleep for the last 7 nights">
            {nights.map((n, i) => (
              <div className="bar-col" key={n.key}>
                <div className="bar-track">
                  <div className={`bar-fill ${n.value ? '' : 'empty'}`} style={{ height: `${Math.max(4, (n.value / sleepMax) * 100)}%` }} />
                </div>
                <span className="bar-day">{n.key === today ? 'Today' : DAY_INITIALS[weekdayMon(n.key)] ?? DAY_INITIALS[i]}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Habits */}
        <Card className="c5" title="Habits" note={`${habitCount} of ${p.habits.length} done`}>
          <div className="streak">
            <div>
              <div className="streak-num">
                {st.current} {st.current === 1 ? 'day' : 'days'}
              </div>
              <div className="card-note">{slippedToday ? 'Fresh start today' : 'Current streak'} · best {st.best}</div>
            </div>
            <button
              className="btn small"
              title="Slipped today? Start the streak again from today."
              onClick={() => {
                if (slippedToday || window.confirm('Start your streak again from today? Your best count stays.')) dispatch({ type: 'slip' });
              }}
            >
              {slippedToday ? 'Slip logged' : 'Slip'}
            </button>
          </div>
          <div className="check-list">
            {p.habits.map((h) => {
              const done = habitDone(p, h.id, today);
              return (
                <div className={`check-row ${done ? 'done' : ''}`} key={h.id}>
                  <button
                    className={`check ${done ? 'on' : ''}`}
                    role="checkbox"
                    aria-checked={done}
                    aria-label={h.name}
                    onClick={() => dispatch({ type: 'habit.set', name: h.name, done: !done })}
                  >
                    <CheckIcon />
                  </button>
                  <button className="check-label" onClick={() => dispatch({ type: 'habit.set', name: h.name, done: !done })}>
                    {h.name}
                  </button>
                  <button className="link-btn" aria-label={`Remove ${h.name}`} onClick={() => dispatch({ type: 'habit.remove', name: h.name })}>
                    ×
                  </button>
                </div>
              );
            })}
            {!p.habits.length && <Empty>No habits yet. Add one small thing you can repeat daily.</Empty>}
          </div>
          <div className="form-row">
            <input
              className="field"
              placeholder="Add a habit, e.g. Jog 15 min"
              aria-label="New habit"
              value={newHabit}
              onChange={(e) => setNewHabit(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addHabit()}
            />
            <button className="btn" onClick={addHabit}>
              Add habit
            </button>
          </div>
        </Card>

        {/* Move ring */}
        <Card className="c3" title="Move" note={`Goal ${STEPS_GOAL.toLocaleString('en-IN')}`}>
          <div className="ring-wrap">
            <svg width="128" height="128" viewBox="0 0 110 110" role="img" aria-label={`${steps} steps today`}>
              <circle cx="55" cy="55" r={r} fill="none" stroke="var(--track)" strokeWidth="9" />
              <circle
                cx="55"
                cy="55"
                r={r}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={circ * (1 - stepPct)}
                transform="rotate(-90 55 55)"
              />
              <text x="55" y="52" textAnchor="middle" className="ring-num">
                {steps >= 1000 ? `${(steps / 1000).toFixed(1)}k` : steps}
              </text>
              <text x="55" y="68" textAnchor="middle" className="ring-sub">
                steps
              </text>
            </svg>
          </div>
          <div className="row center">
            <button className="btn" onClick={() => dispatch({ type: 'steps.add', steps: 500 })}>
              +500
            </button>
            <button className="btn" onClick={() => dispatch({ type: 'steps.add', steps: 1000 })}>
              +1000
            </button>
          </div>
          <div className="small-note center mt">
            {steps === 0 ? 'A short walk counts.' : steps >= STEPS_GOAL ? 'Goal reached.' : `${(STEPS_GOAL - steps).toLocaleString('en-IN')} to go`}
          </div>
        </Card>

        {/* Reading */}
        <Card className="c4" title="Reading" note={p.reading.pages ? `${p.reading.pages} pages in total` : 'Your current book'}>
          <EditText
            value={p.reading.book}
            onCommit={(v) => dispatch({ type: 'reading.setBook', book: v })}
            ariaLabel="Book title"
            placeholder="Book title"
            className="book-input"
            maxLength={80}
          />
          <div className="row spread mt">
            <div className="metric">
              {p.reading.pages}
              <small>pages</small>
            </div>
            <div className="row">
              <button className="btn" onClick={() => dispatch({ type: 'reading.addPages', pages: 5 })}>
                +5
              </button>
              <button className="btn" onClick={() => dispatch({ type: 'reading.addPages', pages: 10 })}>
                +10
              </button>
            </div>
          </div>
          <div className="small-note mt">Ten pages before bed is a good night.</div>
        </Card>

        {/* Check-in */}
        <Card className="c7" title="Daily check-in" note="Move a slider to log it">
          <div className="sliders">
            {CHECK_ROWS.map((row) => {
              const val = checkin[row.field] ?? 5;
              return (
                <div className="slider-row" key={row.field}>
                  <span className="slider-label">{row.label}</span>
                  <Range
                    label={row.label}
                    value={val}
                    onChange={(v) => dispatch({ type: 'checkin.set', field: row.field, value: v })}
                  />
                  <span className="slider-val">{checkin[row.field] ?? '–'}</span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* One line a day */}
        <JournalCard />
      </div>
    </>
  );
}

function JournalCard() {
  const { profile: p, dispatch } = useStore();
  const today = todayKey();
  const stored = p?.journal[today] || '';
  const [draft, setDraft] = useState(stored);

  useEffect(() => setDraft(stored), [stored]);

  useEffect(() => {
    if (draft === stored) return;
    const id = setTimeout(() => dispatch({ type: 'journal.set', text: draft, date: today }), 600);
    return () => clearTimeout(id);
  }, [draft, stored, dispatch, today]);

  if (!p) return null;

  return (
    <Card className="c5" title="One line a day" note={draft.trim() === stored.trim() ? 'Saved' : 'Saving'}>
      <textarea
        className="journal-input"
        aria-label="One line about today"
        placeholder="How did today feel?"
        value={draft}
        maxLength={400}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== stored) dispatch({ type: 'journal.set', text: draft, date: today });
        }}
      />
    </Card>
  );
}
