import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useStore } from '../lib/store';
import { askBuffy } from '../lib/buffy';

const SUGGESTIONS = ['drank 3 glasses of water', 'plan my evening', 'what are my deadlines this week', 'switch to ocean theme', 'add habit jog 15 min', 'what is my weakest area'];

export default function BuffyDock() {
  const { profile: p, dispatch, dispatchMany } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messages = p?.chat ?? [];

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 80);
  }, [open]);

  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!p) return null;
  const first = p.name.split(' ')[0];

  const send = async (raw?: string) => {
    const message = (raw ?? text).trim();
    if (!message || busy) return;
    const snapshot = p;
    setText('');
    dispatch({ type: 'chat.push', msg: { role: 'user', text: message, at: Date.now() } });
    setBusy(true);
    const res = await askBuffy(snapshot, message);
    if (res.actions.length) dispatchMany(res.actions);
    dispatch({ type: 'chat.push', msg: { role: 'buffy', text: res.reply, at: Date.now() } });
    setBusy(false);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send();
  };

  return (
    <>
      {!open && (
        <button className="dock" onClick={() => setOpen(true)} aria-label="Open Buffy, your assistant">
          <span className="orb" aria-hidden="true" />
          <span className="dock-text">
            <span className="dock-name">Buffy</span>
            <span className="dock-sub">Talk to your assistant</span>
          </span>
        </button>
      )}

      {open && (
        <>
          <div className="chat-backdrop" onClick={() => setOpen(false)} />
          <aside className="chat" role="dialog" aria-modal="true" aria-label="Buffy chat">
            <div className="chat-head">
              <span className="orb sm" aria-hidden="true" />
              <div>
                <div className="chat-title">Buffy</div>
                <div className="chat-sub">Your partner for the year</div>
              </div>
              <button className="chat-close" onClick={() => setOpen(false)} aria-label="Close Buffy chat">
                ×
              </button>
            </div>

            <div className="chat-body" ref={listRef}>
              {messages.length === 0 && (
                <div className="chat-welcome">
                  Hi {first}. Tell me what happened today, or just ask me to change something. I can update your water, sleep, steps, mood, habits, goals, study, exams, notes, life wheel and theme. I keep it short and plain.
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`msg ${m.role}`}>
                  {m.text}
                </div>
              ))}
              {busy && <div className="typing">Buffy is thinking</div>}
            </div>

            {messages.length < 3 && (
              <div className="chat-suggest">
                {SUGGESTIONS.map((s) => (
                  <button key={s} className="suggest" onClick={() => void send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}

            <form className="chat-form" onSubmit={onSubmit}>
              <input ref={inputRef} className="field" placeholder="Say something to Buffy" aria-label="Message Buffy" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
              <button className="btn primary" type="submit" disabled={busy || !text.trim()}>
                Send
              </button>
            </form>
          </aside>
        </>
      )}
    </>
  );
}
