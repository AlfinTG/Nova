import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

export function Card({
  title,
  note,
  children,
  className = '',
  style,
}: {
  title?: string;
  note?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <section className={`card ${className}`} style={style}>
      {(title || note) && (
        <div className="card-head">
          {title && <h2 className="card-title">{title}</h2>}
          {note && <div className="card-note">{note}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="screen-head">
      <div>
        <h1 className="screen-title">{title}</h1>
        {sub && <p className="screen-sub">{sub}</p>}
      </div>
      {children}
    </header>
  );
}

export function Range({
  value,
  min = 1,
  max = 10,
  step = 1,
  onChange,
  label,
}: {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const p = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <input
      className="range"
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      style={{ ['--p' as string]: `${p}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

/** Text field that keeps a local draft and commits on blur or Enter. */
export function EditText({
  value,
  onCommit,
  placeholder,
  ariaLabel,
  className = 'field',
  type = 'text',
  maxLength,
}: {
  value: string;
  onCommit: (v: string) => void;
  placeholder?: string;
  ariaLabel: string;
  className?: string;
  type?: string;
  maxLength?: number;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      className={className}
      type={type}
      value={draft}
      maxLength={maxLength}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft.trim() !== value) onCommit(draft);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

export function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8.5l3.2 3L13 4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
