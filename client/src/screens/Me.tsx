import { useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { THEMES, type ThemeId } from '../lib/types';
import { exportProfile, readProfileFile } from '../lib/exportImport';
import { Card, EditText, PageHead } from '../components/ui';

const PREVIEW: Record<ThemeId, { bg: string; card: string; accent: string; highlight: string; text: string }> = {
  lavender: { bg: '#0b0a13', card: '#1c1a2f', accent: '#b9a3ff', highlight: '#f2c879', text: '#f2effc' },
  ocean: { bg: '#05161f', card: '#0c2836', accent: '#5cd9cc', highlight: '#ffd58f', text: '#e9f6fb' },
  paper: { bg: '#f5f6fb', card: '#ffffff', accent: '#5644d4', highlight: '#855600', text: '#14141f' },
  stone: { bg: '#eeece9', card: '#fbfaf8', accent: '#97482b', highlight: '#765410', text: '#221f1c' },
  forest: { bg: '#07150e', card: '#10281c', accent: '#74d59e', highlight: '#f0ca6c', text: '#eaf5ee' },
  ember: { bg: '#150d09', card: '#261811', accent: '#f5a15f', highlight: '#ffd27d', text: '#fbefe5' },
};

export default function Me() {
  const { profile: p, profiles, dispatch, setActive, createProfile, importProfile, resetProfile } = useStore();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGoal, setNewGoal] = useState('');
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!p) return null;
  const others = Object.values(profiles).filter((x) => x.id !== p.id);

  const addProfile = () => {
    const name = newName.trim();
    if (!name) return;
    createProfile(name, newGoal.trim());
    setNewName('');
    setNewGoal('');
    setAdding(false);
    setNotice(`Switched to ${name}.`);
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const incoming = await readProfileFile(file);
      importProfile(incoming);
      setNotice(`Imported ${incoming.name}. It is now your active profile.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'That file could not be imported.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const onReset = () => {
    if (!window.confirm(`Reset all data for ${p.name}? This cannot be undone. Export first if you want a backup.`)) return;
    resetProfile(p.id);
    setNotice('');
  };

  return (
    <>
      <PageHead title="Me" sub="Your profile, your theme, your data. Nova is yours to shape." />
      <div className="grid">
        <Card className="c6" title="You" note="Saved on this device">
          <div className="stack">
            <div>
              <label className="setup-label" htmlFor="me-name">
                Name
              </label>
              <EditText value={p.name} onCommit={(v) => dispatch({ type: 'profile.setName', name: v })} ariaLabel="Your name" placeholder="Your name" maxLength={40} />
            </div>
            <div>
              <label className="setup-label" htmlFor="me-goal">
                Main goal for the year
              </label>
              <EditText value={p.mainGoal} onCommit={(v) => dispatch({ type: 'profile.setGoal', goal: v })} ariaLabel="Main goal for the year" placeholder="What do you want this year to be about?" maxLength={140} />
            </div>
          </div>

          <div style={{ marginTop: 22 }}>
            <div className="card-head">
              <h2 className="card-title">Profiles</h2>
              <div className="card-note">Sharing a laptop? Each profile keeps its own data and Nova chat.</div>
            </div>
            <div className="chips">
              <button className="chip-btn on" aria-current="true">
                <span className="avatar" style={{ width: 22, height: 22, fontSize: 11 }}>
                  {p.name.charAt(0).toUpperCase()}
                </span>
                {p.name}
              </button>
              {others.map((o) => (
                <button key={o.id} className="chip-btn" onClick={() => setActive(o.id)}>
                  <span className="avatar" style={{ width: 22, height: 22, fontSize: 11 }}>
                    {o.name.charAt(0).toUpperCase()}
                  </span>
                  {o.name}
                </button>
              ))}
              {!adding && (
                <button className="chip-btn" onClick={() => setAdding(true)}>
                  + Add profile
                </button>
              )}
            </div>
            {adding && (
              <div className="stack mt" style={{ gap: 8 }}>
                <div className="form-row">
                  <input className="field" placeholder="Name" aria-label="New profile name" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addProfile()} />
                  <input className="field" placeholder="Main goal (optional)" aria-label="New profile goal" value={newGoal} onChange={(e) => setNewGoal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addProfile()} />
                </div>
                <div className="row">
                  <button className="btn primary small" onClick={addProfile}>
                    Create and switch
                  </button>
                  <button className="link-btn" onClick={() => setAdding(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card className="c6" title="Theme" note="Also works by chat: say switch to ocean theme">
          <div className="theme-grid">
            {THEMES.map((t) => {
              const c = PREVIEW[t.id];
              const on = p.theme === t.id;
              return (
                <button key={t.id} className={`theme-tile ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => dispatch({ type: 'theme.set', theme: t.id })}>
                  <span className="theme-swatch" style={{ background: c.bg }}>
                    <i style={{ background: c.card, width: 26, height: 26, borderRadius: 8 }} />
                    <i style={{ background: c.accent, width: 30 }} />
                    <i style={{ background: c.highlight, width: 12 }} />
                    <i style={{ background: c.text, width: 12, opacity: 0.85 }} />
                  </span>
                  <span>
                    <span className="theme-name" style={{ display: 'block' }}>
                      {t.name}
                    </span>
                    <span className="theme-hint">{t.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="c6" title="Your data" note="Yours to keep">
          <div className="row">
            <button className="btn" onClick={() => exportProfile(p)}>
              Export data
            </button>
            <button className="btn" onClick={() => fileRef.current?.click()}>
              Import data
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
            <button className="btn" style={{ color: 'var(--highlight)' }} onClick={onReset}>
              Reset profile
            </button>
          </div>
          {notice && (
            <p className="small-note mt" role="status">
              {notice}
            </p>
          )}
          <p className="me-line mt">Everything you add stays in this browser on this device. Nova has no account and no server that stores your data. Export a backup before you clear your browser.</p>
        </Card>

        <Card className="c6" title="About Nova">
          <p className="me-line" style={{ fontSize: 14, color: 'var(--text)' }}>
            Your data stays on this device. The assistant runs on a small private server and never shows your data to anyone.
          </p>
          <p className="me-line mt">Nova reads your day and changes the app for you: water, sleep, habits, goals, study, exams, notes, your wheel and your theme. Just talk in plain words.</p>
        </Card>
      </div>
    </>
  );
}
