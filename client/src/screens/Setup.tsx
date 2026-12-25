import { useState, type FormEvent } from 'react';
import { useStore } from '../lib/store';

export default function Setup() {
  const { createProfile } = useStore();
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createProfile(name, goal);
  };

  return (
    <div className="setup">
      <form className="setup-card" onSubmit={submit}>
        <span className="orb" aria-hidden="true" />
        <h1 className="setup-title">A calm home for your year.</h1>
        <p className="setup-sub">Habits, study, health, notes and Buffy, your personal assistant. Set up takes about 30 seconds. Everything stays on this device.</p>
        <label className="setup-label" htmlFor="setup-name">
          What should Buffy call you?
        </label>
        <input id="setup-name" className="field" placeholder="Your name" value={name} maxLength={40} autoComplete="given-name" autoFocus onChange={(e) => setName(e.target.value)} />
        <label className="setup-label" htmlFor="setup-goal">
          Your main goal for the year
        </label>
        <input id="setup-goal" className="field" placeholder="For example: finish second year with strong grades" value={goal} maxLength={140} onChange={(e) => setGoal(e.target.value)} />
        <button className="btn primary" type="submit" disabled={!name.trim()}>
          Start my year
        </button>
        <p className="setup-foot">Free and open source. No login, no ads. You can add another profile later in Me.</p>
      </form>
    </div>
  );
}
