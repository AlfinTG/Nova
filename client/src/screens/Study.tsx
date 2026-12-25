import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { WEEKDAYS } from '../lib/types';
import { addDays, DAY_INITIALS, daysBetween, formatDay, formatMinutes, relativeDays, todayKey, weekdayMon } from '../lib/date';
import { allDeadlines, attendancePct, todayClasses, weekStudy } from '../lib/actions';
import { Card, Empty, PageHead } from '../components/ui';

export default function Study() {
  const { profile: p, dispatch } = useStore();
  if (!p) return null;
  const today = todayKey();

  const classes = todayClasses(p, today);
  const deadlines = allDeadlines(p);
  const week = weekStudy(p, today);
  const weekTotal = week.reduce((s, d) => s + d.minutes, 0);
  const weekMax = Math.max(60, ...week.map((d) => d.minutes));

  return (
    <>
      <PageHead title="Study" sub="Classes, attendance, deadlines and focused time. One calm place for the academic side of your year." />
      <div className="grid">
        <TimetableCard classes={classes} />
        <AttendanceCard />
        <DeadlinesCard deadlines={deadlines} today={today} />

        <Card className="c5" title="Focus timer" note="25 minutes on, 5 minutes off">
          <FocusTimer />
          <div className="card-head" style={{ marginTop: 22 }}>
            <h2 className="card-title">Study this week</h2>
            <div className="card-note">{weekTotal ? formatMinutes(weekTotal) : 'No sessions yet'}</div>
          </div>
          <div className="bars" role="img" aria-label="Study minutes for this week">
            {week.map((d, i) => (
              <div className="bar-col" key={d.key}>
                <div className="bar-track">
                  <div className={`bar-fill ${d.minutes ? '' : 'empty'}`} style={{ height: `${Math.max(4, (d.minutes / weekMax) * 100)}%` }} />
                </div>
                <span className="bar-day">{d.key === today ? 'Today' : DAY_INITIALS[i]}</span>
              </div>
            ))}
          </div>
          {weekTotal === 0 && <Empty>Finish one focus round and it will show up here.</Empty>}

          {p.sessions.length > 0 && (
            <>
              <div className="card-head" style={{ marginTop: 22 }}>
                <h2 className="card-title">Recent sessions</h2>
                <div className="card-note">{p.sessions.length} logged</div>
              </div>
              <div className="list">
                {[...p.sessions]
                  .slice(-5)
                  .reverse()
                  .map((s) => (
                    <div className="row-item" key={s.id}>
                      <div className="row-main">
                        <div className="row-title">{s.subject}</div>
                        <div className="row-sub">
                          {s.date === today ? 'Today' : formatDay(s.date)} · {formatMinutes(s.minutes)}
                        </div>
                      </div>
                      <button className="link-btn" aria-label={`Remove ${s.subject} session`} onClick={() => dispatch({ type: 'session.remove', id: s.id })}>
                        ×
                      </button>
                    </div>
                  ))}
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  );
}

function TimetableCard({ classes }: { classes: { id: string; start: string; end: string; subject: string }[] }) {
  const { profile: p, dispatch } = useStore();
  const today = todayKey();
  const [subject, setSubject] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [day, setDay] = useState(weekdayMon(today));
  if (!p) return null;

  const add = () => {
    if (!subject.trim() || !start || !end) return;
    dispatch({ type: 'timetable.add', day, start, end, subject: subject.trim() });
    setSubject('');
  };

  return (
    <Card className="c5" title="Today's classes" note={`${classes.length} ${classes.length === 1 ? 'class' : 'classes'}`}>
      <div className="list">
        {classes.map((c) => (
          <div className="row-item" key={c.id}>
            <span className="time-col">
              {c.start} – {c.end}
            </span>
            <div className="row-main">
              <div className="row-title">{c.subject}</div>
            </div>
            <button className="link-btn" aria-label={`Remove ${c.subject}`} onClick={() => dispatch({ type: 'timetable.remove', id: c.id })}>
              ×
            </button>
          </div>
        ))}
        {!classes.length && <Empty>No classes today. A good day to get ahead on one small thing.</Empty>}
      </div>

      <div className="stack mt" style={{ gap: 8 }}>
        <div className="form-row">
          <input className="field" placeholder="Subject, e.g. DBMS" aria-label="Class subject" value={subject} onChange={(e) => setSubject(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <select className="field" style={{ flex: '0 1 128px' }} aria-label="Class day" value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {WEEKDAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="form-row">
          <input className="field" type="time" aria-label="Class start time" value={start} onChange={(e) => setStart(e.target.value)} />
          <input className="field" type="time" aria-label="Class end time" value={end} onChange={(e) => setEnd(e.target.value)} />
          <button className="btn" onClick={add}>
            Add class
          </button>
        </div>
      </div>
    </Card>
  );
}

function AttendanceCard() {
  const { profile: p, dispatch } = useStore();
  const [subject, setSubject] = useState('');
  if (!p) return null;
  const entries = Object.entries(p.attendance);

  const addSubject = () => {
    const s = subject.trim();
    if (!s) return;
    dispatch({ type: 'attendance.add', subject: s, status: 'attended' });
    setSubject('');
  };

  return (
    <Card className="c7" title="Attendance" note="Keep each subject above 75%">
      <div className="list">
        {entries.map(([name, a]) => {
          const pct = attendancePct(a);
          const low = pct !== null && pct < 75;
          return (
            <div className="row-item" key={name}>
              <div className="row-main">
                <div className="row-title">{name}</div>
                <div className="row-sub">
                  {a.attended} attended · {a.missed} missed
                </div>
              </div>
              <div className={`att-pct ${pct === null ? '' : low ? 'low' : 'ok'}`} title="Attendance percentage">
                {pct === null ? '–' : `${pct}%`}
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                <button className="btn small" title={`Mark ${name} attended`} onClick={() => dispatch({ type: 'attendance.add', subject: name, status: 'attended' })}>
                  Attended
                </button>
                <button className="btn small" title={`Mark ${name} missed`} onClick={() => dispatch({ type: 'attendance.add', subject: name, status: 'missed' })}>
                  Missed
                </button>
              </div>
            </div>
          );
        })}
        {!entries.length && <Empty>Add a subject, then mark each class attended or missed. The percentage does the math.</Empty>}
      </div>
      <div className="form-row mt">
        <input className="field" placeholder="Add subject, e.g. Maths" aria-label="New subject" value={subject} onChange={(e) => setSubject(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addSubject()} />
        <button className="btn" onClick={addSubject}>
          Add subject
        </button>
      </div>
    </Card>
  );
}

type DeadlineRow = ReturnType<typeof allDeadlines>[number];

function DeadlinesCard({ deadlines, today }: { deadlines: DeadlineRow[]; today: string }) {
  const { dispatch } = useStore();
  const [kind, setKind] = useState<'assignment' | 'exam'>('assignment');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [date, setDate] = useState(addDays(today, 7));

  const add = () => {
    const t = title.trim();
    if (!t || !date) return;
    if (kind === 'assignment') dispatch({ type: 'assignment.add', title: t, subject: subject.trim(), due: date });
    else dispatch({ type: 'exam.add', title: t, subject: subject.trim() || t, date });
    setTitle('');
    setSubject('');
  };

  return (
    <Card className="c7" title="Deadlines" note={`${deadlines.filter((d) => !d.done).length} open`}>
      <div className="list">
        {deadlines.map((d) => {
          const left = daysBetween(today, d.date);
          const soon = !d.done && left <= 3;
          return (
            <div className="row-item" key={`${d.kind}-${d.id}`} style={d.done ? { opacity: 0.55 } : undefined}>
              <div className="date-tile">
                <b>{Number(d.date.slice(8, 10))}</b>
                <span>{formatDay(d.date).split(' ')[1]}</span>
              </div>
              <div className="row-main">
                <div className="row-title" style={d.done ? { textDecoration: 'line-through' } : undefined}>
                  {d.title}
                </div>
                <div className="row-sub">
                  {d.kind === 'exam' ? 'Exam' : 'Assignment'}
                  {d.subject && d.kind === 'assignment' ? ` · ${d.subject}` : ''}
                </div>
              </div>
              <span className={`due-badge ${soon ? 'soon' : ''}`}>{d.done ? 'Done' : left < 0 ? `${Math.abs(left)}d late` : relativeDays(left)}</span>
              {d.kind === 'assignment' && !d.done && (
                <button className="btn small" onClick={() => dispatch({ type: 'assignment.done', title: d.title })}>
                  Done
                </button>
              )}
              <button
                className="link-btn"
                aria-label={`Remove ${d.title}`}
                onClick={() => dispatch(d.kind === 'exam' ? { type: 'exam.remove', title: d.title } : { type: 'assignment.remove', title: d.title })}
              >
                ×
              </button>
            </div>
          );
        })}
        {!deadlines.length && <Empty>No deadlines yet. Add an assignment or an exam and Nova counts the days for you.</Empty>}
      </div>

      <div className="map-edit" style={{ marginTop: 16 }}>
        <div className="seg" role="tablist" aria-label="Deadline type">
          <button className={kind === 'assignment' ? 'on' : ''} onClick={() => setKind('assignment')}>
            Assignment
          </button>
          <button className={kind === 'exam' ? 'on' : ''} onClick={() => setKind('exam')}>
            Exam
          </button>
        </div>
      </div>
      <div className="form-row mt" style={{ marginTop: 10 }}>
        <input className="field" placeholder={kind === 'exam' ? 'Exam, e.g. DBMS' : 'Assignment, e.g. DBMS record'} aria-label="Deadline title" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        {kind === 'assignment' && <input className="field" placeholder="Subject (optional)" aria-label="Deadline subject" value={subject} onChange={(e) => setSubject(e.target.value)} style={{ flex: '0 1 150px' }} />}
        <input className="field" type="date" aria-label={kind === 'exam' ? 'Exam date' : 'Due date'} value={date} onChange={(e) => setDate(e.target.value)} style={{ flex: '0 1 150px' }} />
        <button className="btn" onClick={add}>
          Add {kind}
        </button>
      </div>
    </Card>
  );
}

function FocusTimer() {
  const { dispatch } = useStore();
  const [mode, setMode] = useState<'study' | 'break'>('study');
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [subject, setSubject] = useState('Study');
  const [note, setNote] = useState('Press start and stay with one thing.');
  const subjectRef = useRef(subject);
  subjectRef.current = subject;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLeft((prev) => {
        if (prev > 1) return prev - 1;
        if (mode === 'study') {
          dispatch({ type: 'study.log', subject: subjectRef.current.trim() || 'Study', minutes: 25 });
          setNote(`Logged 25 minutes of ${subjectRef.current.trim() || 'Study'}. Take a 5 minute break.`);
          setMode('break');
          setRunning(false);
          return 5 * 60;
        }
        setNote('Break done. Ready for another round?');
        setMode('study');
        setRunning(false);
        return 25 * 60;
      });
      return;
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode, dispatch]);

  const switchMode = (m: 'study' | 'break') => {
    setMode(m);
    setRunning(false);
    setLeft((m === 'study' ? 25 : 5) * 60);
    setNote(m === 'study' ? 'Press start and stay with one thing.' : 'Step away from the screen for five minutes.');
  };

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');

  return (
    <>
      <div className="row center">
        <div className="seg" role="tablist" aria-label="Timer mode">
          <button className={mode === 'study' ? 'on' : ''} onClick={() => switchMode('study')}>
            Study 25
          </button>
          <button className={mode === 'break' ? 'on' : ''} onClick={() => switchMode('break')}>
            Break 5
          </button>
        </div>
      </div>
      <div className="timer" role="timer" aria-live="off">
        {mm}:{ss}
      </div>
      <div className="timer-note">{note}</div>
      <div className="form-row">
        <input className="field" placeholder="Subject, e.g. DSA" aria-label="Timer subject" value={subject} onChange={(e) => setSubject(e.target.value)} style={{ flex: '1 1 100px' }} />
        <button className="btn primary" onClick={() => setRunning((r) => !r)}>
          {running ? 'Pause' : left === (mode === 'study' ? 25 : 5) * 60 ? 'Start' : 'Resume'}
        </button>
        <button
          className="btn"
          onClick={() => {
            setRunning(false);
            setLeft((mode === 'study' ? 25 : 5) * 60);
            setNote('Press start and stay with one thing.');
          }}
        >
          Reset
        </button>
      </div>
    </>
  );
}
