import { useState } from 'react';
import { useStore } from '../lib/store';
import { AREAS } from '../lib/types';
import { addDays, daysBetween, formatDay, formatFull, keyOf, MONTHS, parseKey, relativeDays, startOfWeek, todayKey } from '../lib/date';
import { dayOf, loggedDates, weakestArea } from '../lib/actions';
import { Card, CheckIcon, EditText, Empty, PageHead, Range } from '../components/ui';

export default function Year() {
  const { profile: p, dispatch } = useStore();
  const [newGoal, setNewGoal] = useState('');
  const [goalDue, setGoalDue] = useState('');
  if (!p) return null;
  const today = todayKey();
  const lowest = weakestArea(p);

  const addGoal = () => {
    const title = newGoal.trim();
    if (!title) return;
    dispatch({ type: 'goal.add', title, due: goalDue || undefined });
    setNewGoal('');
    setGoalDue('');
  };

  return (
    <>
      <PageHead title="Your year" sub="Zoom out for five minutes. Where are you strong, where is the gap, and what is the one word that sets the tone?" />
      <div className="grid">
        <Card className="c7" title="Life wheel" note="Rate each area from 1 to 10">
          <LifeRadar values={p.lifeWheel} />
          <div className="callout">
            <b>Lowest right now: {lowest.area}</b> ({lowest.value} of 10). Start there. One small step: {stepFor(lowest.area)}
          </div>
          <div className="areas">
            {AREAS.map((a) => {
              const v = p.lifeWheel[a] ?? 5;
              return (
                <div className="area" key={a}>
                  <div className="area-top">
                    <span className="area-name">{a}</span>
                    <span className="area-val">{v}</span>
                  </div>
                  <Range label={`${a} score`} value={v} onChange={(val) => dispatch({ type: 'lifewheel.set', area: a, value: val })} />
                  <EditText
                    className="area-goal"
                    value={p.areaGoals[a] || ''}
                    onCommit={(text) => dispatch({ type: 'areagoal.set', area: a, text })}
                    ariaLabel={`${a} goal line`}
                    placeholder={`One line goal for ${a.toLowerCase()}`}
                    maxLength={90}
                  />
                </div>
              );
            })}
          </div>
        </Card>

        <div className="c5 stack" style={{ gap: 18 }}>
          <Card title="Word for 2027" note="Tap to edit">
            <EditText
              className="word-field"
              value={p.yearTheme}
              onCommit={(word) => dispatch({ type: 'year.setWord', word })}
              ariaLabel="Word for the year"
              placeholder="Steady"
              maxLength={24}
            />
            <p className="small-note mt">One word that sets the tone for the way you want to move this year.</p>
          </Card>

          <Card title="Goals" note={`${p.goals.filter((g) => !g.done).length} open`}>
            <div className="list">
              {p.goals.map((g) => (
                <div className="row-item" key={g.id}>
                  <button className={`check ${g.done ? 'on' : ''}`} role="checkbox" aria-checked={g.done} aria-label={g.title} onClick={() => dispatch({ type: 'goal.done', title: g.title, done: !g.done })}>
                    <CheckIcon />
                  </button>
                  <div className="row-main">
                    <div className="row-title" style={g.done ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>
                      {g.title}
                    </div>
                    {g.due && <div className="row-sub">{g.done ? 'Done' : `${formatDay(g.due)} · ${relativeDays(daysBetween(today, g.due))}`}</div>}
                  </div>
                  <button className="link-btn" aria-label={`Remove goal ${g.title}`} onClick={() => dispatch({ type: 'goal.remove', title: g.title })}>
                    ×
                  </button>
                </div>
              ))}
              {!p.goals.length && <Empty>No goals yet. Try one clear goal for the month. You can also tell Buffy: "set a goal to finish GATE maths by March".</Empty>}
            </div>
            <div className="form-row mt">
              <input className="field" placeholder="Add a goal" aria-label="New goal" value={newGoal} onChange={(e) => setNewGoal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addGoal()} />
              <input className="field" type="date" aria-label="Goal due date" value={goalDue} onChange={(e) => setGoalDue(e.target.value)} style={{ flex: '0 1 150px' }} />
              <button className="btn" onClick={addGoal}>
                Add goal
              </button>
            </div>
          </Card>
        </div>

        <HeatmapCard />
      </div>
    </>
  );
}

function stepFor(area: string): string {
  const steps: Record<string, string> = {
    Body: 'a 10 minute walk after class and two extra glasses of water.',
    Mind: 'ten quiet minutes with no screen before bed.',
    Work: 'one 25 minute focus block on the task you keep avoiding.',
    Money: 'write down what you spent today and set aside a small amount.',
    Love: 'send one honest message to someone you care about.',
    Family: 'call home for five minutes tonight.',
    Fun: 'put one small thing you enjoy on this week.',
    Growth: 'read five pages of your book tonight.',
  };
  return steps[area] || 'one small step today.';
}

function LifeRadar({ values }: { values: Record<string, number> }) {
  const cx = 140;
  const cy = 140;
  const R = 92;
  const angle = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / 8;
  const pt = (i: number, v: number): [number, number] => [cx + Math.cos(angle(i)) * R * (v / 10), cy + Math.sin(angle(i)) * R * (v / 10)];
  const ring = (v: number) =>
    AREAS.map((_, i) => pt(i, v).map((x) => x.toFixed(1)).join(',')).join(' ');
  const dataPts = AREAS.map((a, i) => pt(i, values[a] ?? 5));
  const data = dataPts.map((q) => q.map((x) => x.toFixed(1)).join(',')).join(' ');

  return (
    <div className="radar-wrap">
      <svg viewBox="0 0 280 280" role="img" aria-label="Life wheel radar chart">
        {[2.5, 5, 7.5, 10].map((v) => (
          <polygon key={v} points={ring(v)} fill="none" stroke="var(--border)" strokeWidth="1" />
        ))}
        {AREAS.map((a, i) => {
          const [x, y] = pt(i, 10);
          return <line key={a} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" strokeWidth="1" />;
        })}
        <polygon points={data} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
        {dataPts.map(([x, y], i) => (
          <circle key={AREAS[i]} cx={x} cy={y} r="3.4" fill="var(--accent)" />
        ))}
        {AREAS.map((a, i) => {
          const lx = cx + Math.cos(angle(i)) * (R + 22);
          const ly = cy + Math.sin(angle(i)) * (R + 22);
          return (
            <text key={a} x={lx} y={ly + 4} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--muted)">
              {a}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

function HeatmapCard() {
  const { profile: p } = useStore();
  if (!p) return null;
  const today = todayKey();
  const start = startOfWeek(addDays(today, -364));
  const totalDays = daysBetween(start, today) + 1;
  const weeks = Math.ceil(totalDays / 7);
  const logged = loggedDates(p);

  const cells: { key: string; level: number }[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const key = addDays(start, i);
    if (key > today) {
      cells.push({ key, level: -1 });
      continue;
    }
    const d = dayOf(p, key);
    let n = 0;
    if ((d.water || 0) > 0) n++;
    if ((d.sleep || 0) > 0) n++;
    if ((d.steps || 0) > 0) n++;
    if (d.habits && Object.values(d.habits).some(Boolean)) n++;
    if ((p.journal[key] || '').trim()) n++;
    if (p.sessions.some((s) => s.date === key)) n++;
    const c = p.checkins[key];
    if (c && (c.energy || c.mood || c.focus || c.read)) n++;
    cells.push({ key, level: n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0 });
  }

  const months: { label: string; col: number }[] = [];
  const startDate = parseKey(start);
  const first = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
  if (keyOf(first) < start) first.setMonth(first.getMonth() + 1);
  for (let m = 0; m < 13; m++) {
    const key = keyOf(first);
    if (key > today) break;
    const col = Math.floor(daysBetween(start, key) / 7);
    months.push({ label: MONTHS[first.getMonth()] + (first.getMonth() === 0 ? ` ${first.getFullYear()}` : ''), col });
    first.setMonth(first.getMonth() + 1);
  }

  const loggedInRange = [...logged].filter((k) => k >= start && k <= today).length;

  return (
    <Card className="c12" title="Logged days" note={`${loggedInRange} ${loggedInRange === 1 ? 'day' : 'days'} in the last year`}>
      <div className="heat-scroll">
        <div className="heat-wrap">
          <div className="heat-months" style={{ width: weeks * 14 - 3 }}>
            {months.map((m) => (
              <span key={m.label} style={{ left: m.col * 14 }}>
                {m.label}
              </span>
            ))}
          </div>
          <div className="heat" role="img" aria-label="Calendar heatmap of logged days">
            {cells.map((c) => (
              <span
                key={c.key}
                className={`heat-cell ${c.level > 0 ? 'lit' : ''}`}
                title={c.level >= 0 ? `${formatFull(c.key)}${c.level > 0 ? ' · logged' : ''}` : ''}
                style={c.level > 0 ? { background: 'var(--accent)', opacity: c.level === 1 ? 0.4 : c.level === 2 ? 0.68 : 0.98, boxShadow: 'none' } : c.level < 0 ? { opacity: 0.35 } : undefined}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="heat-legend">
        <span>Quiet</span>
        <span className="heat-cell" />
        <span className="heat-cell" style={{ background: 'var(--accent)', opacity: 0.4, boxShadow: 'none' }} />
        <span className="heat-cell" style={{ background: 'var(--accent)', opacity: 0.68, boxShadow: 'none' }} />
        <span className="heat-cell" style={{ background: 'var(--accent)', opacity: 0.98, boxShadow: 'none' }} />
        <span>Full day</span>
      </div>
    </Card>
  );
}
