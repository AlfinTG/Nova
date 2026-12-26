import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useStore } from '../lib/store';
import { askNova } from '../lib/nova';
import { canSpeak, recognitionCtor, stripMarkdown, type RecognitionLike } from '../lib/voice';

const SUGGESTIONS = ['drank 3 glasses of water', 'plan my evening', 'what are my deadlines this week', 'switch to ocean theme', 'add habit jog 15 min', 'what is my weakest area'];

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0" />
      <path d="M12 18v3" />
    </svg>
  );
}

function SpeakerIcon({ off = false }: { off?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      {off ? <path d="m16 9 5 6M21 9l-5 6" /> : <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></>}
    </svg>
  );
}

function listenError(code?: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access is blocked. Allow it in your browser, or type instead.';
    case 'no-speech':
      return 'I did not hear anything. Tap the mic and try again.';
    case 'audio-capture':
      return 'No microphone was found. Type your message instead.';
    case 'network':
      return 'Voice input needs a connection. Type your message instead.';
    case 'aborted':
      return '';
    default:
      return 'Voice input stopped. Tap the mic again, or type.';
  }
}

export default function NovaDock() {
  const { profile: p, dispatch, dispatchMany } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState('');
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('nova.voice') === 'muted';
    } catch {
      return false;
    }
  });
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [micSupported] = useState(() => recognitionCtor() !== null);
  const [ttsSupported] = useState(() => canSpeak());
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<RecognitionLike | null>(null);
  const busyRef = useRef(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const messages = p?.chat ?? [];

  const stopSpeech = () => {
    if (canSpeak()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // nothing to stop
      }
    }
    setSpeaking(null);
  };

  const stopListening = () => {
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // already stopped
      }
    }
    setListening(false);
  };

  const close = () => {
    stopListening();
    stopSpeech();
    setOpen(false);
  };

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 80);
  }, [open]);

  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(
    () => () => {
      recRef.current?.abort();
      if (canSpeak()) window.speechSynthesis.cancel();
    },
    [],
  );

  if (!p) return null;
  const first = p.name.split(' ')[0];

  /** Reads one reply aloud. The spoken text is the shown text with markdown stripped. */
  const speak = (index: number, raw: string) => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;
    const clean = stripMarkdown(raw);
    if (!clean) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = navigator.language || 'en-US';
    const done = () => setSpeaking((cur) => (cur === index ? null : cur));
    u.onend = done;
    u.onerror = done;
    setSpeaking(index);
    synth.speak(u);
  };

  const toggleSpeak = (index: number, raw: string) => {
    if (speaking === index) {
      stopSpeech();
      return;
    }
    speak(index, raw);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    try {
      localStorage.setItem('nova.voice', next ? 'muted' : 'on');
    } catch {
      // preference just does not persist
    }
    if (next) stopSpeech();
  };

  const send = async (raw?: string) => {
    const message = (raw ?? text).trim();
    if (!message || busyRef.current) return;
    busyRef.current = true;
    stopListening();
    const snapshot = p;
    const replyIndex = Math.min(messages.length + 1, 79);
    setText('');
    setVoiceMsg('');
    dispatch({ type: 'chat.push', msg: { role: 'user', text: message, at: Date.now() } });
    setBusy(true);
    const res = await askNova(snapshot, message);
    if (res.actions.length) dispatchMany(res.actions);
    dispatch({ type: 'chat.push', msg: { role: 'nova', text: res.reply, at: Date.now() } });
    busyRef.current = false;
    setBusy(false);
    if (ttsSupported && !mutedRef.current) speak(replyIndex, res.reply);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send();
  };

  const startListening = () => {
    const Ctor = recognitionCtor();
    if (!Ctor || busyRef.current) return;
    setVoiceMsg('');
    stopSpeech();
    try {
      const rec = new Ctor();
      rec.lang = navigator.language || 'en-US';
      rec.interimResults = false;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        const said = (e.results?.[0]?.[0]?.transcript ?? '').trim();
        if (!said) return;
        setText(said);
        // Let the words show in the input for a moment, then send them.
        setTimeout(() => void send(said), 220);
      };
      rec.onerror = (e) => {
        const note = listenError(e?.error);
        if (note) setVoiceMsg(note);
      };
      rec.onend = () => {
        if (recRef.current === rec) {
          recRef.current = null;
          setListening(false);
        }
      };
      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      recRef.current = null;
      setListening(false);
      setVoiceMsg('Voice input could not start. Tap the mic again, or type.');
    }
  };

  return (
    <>
      {!open && (
        <button className="dock" onClick={() => setOpen(true)} aria-label="Open Nova, your assistant">
          <span className="orb" aria-hidden="true" />
          <span className="dock-text">
            <span className="dock-name">Nova</span>
            <span className="dock-sub">Talk to your assistant</span>
          </span>
        </button>
      )}

      {open && (
        <>
          <div className="chat-backdrop" onClick={close} />
          <aside className="chat" role="dialog" aria-modal="true" aria-label="Nova chat">
            <div className="chat-head">
              <span className="orb sm" aria-hidden="true" />
              <div>
                <div className="chat-title">Nova</div>
                <div className="chat-sub">Your partner for the year</div>
              </div>
              <div className="chat-head-actions">
                {ttsSupported && (
                  <button className="chat-mute" type="button" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Unmute spoken replies' : 'Mute spoken replies'} title={muted ? 'Replies are silent. Tap to hear them.' : 'Replies are read aloud. Tap to mute.'}>
                    <SpeakerIcon off={muted} />
                  </button>
                )}
                <button className="chat-close" onClick={close} aria-label="Close Nova chat">
                  ×
                </button>
              </div>
            </div>

            <div className="chat-body" ref={listRef}>
              {messages.length === 0 && (
                <div className="chat-welcome">
                  Hi {first}. Tell me what happened today, or just ask me to change something. I can update your water, sleep, steps, mood, habits, goals, study, exams, notes, life wheel and theme. I keep it short and plain.
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`msg-row ${m.role}`}>
                  <div className={`msg ${m.role}`}>{m.text}</div>
                  {m.role === 'nova' && ttsSupported && (
                    <button
                      className="speak"
                      type="button"
                      onClick={() => toggleSpeak(i, m.text)}
                      aria-pressed={speaking === i}
                      aria-label={speaking === i ? 'Stop reading this reply' : 'Read this reply aloud'}
                      title={speaking === i ? 'Stop' : 'Read aloud'}
                    >
                      <SpeakerIcon off={speaking === i} />
                    </button>
                  )}
                </div>
              ))}
              {busy && <div className="typing">Nova is thinking</div>}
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

            {!micSupported && <p className="voice-note">Voice input is not available in this browser. Type your message instead.</p>}
            {micSupported && voiceMsg && (
              <p className="voice-note" role="status">
                {voiceMsg}
              </p>
            )}

            <form className="chat-form" onSubmit={onSubmit}>
              <input
                ref={inputRef}
                className="field"
                placeholder={listening ? 'Listening' : 'Say something to Nova'}
                aria-label="Message Nova"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={500}
              />
              {micSupported && (
                <button className={`mic ${listening ? 'listening' : ''}`} type="button" onClick={listening ? stopListening : startListening} disabled={busy && !listening} aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Speak to Nova'} title={listening ? 'Stop listening' : 'Speak to Nova'}>
                  <MicIcon />
                </button>
              )}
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
