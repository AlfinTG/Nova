import { useState, type ReactNode } from 'react';
import { useStore } from '../lib/store';
import { formatFull, formatWeekdayLong } from '../lib/date';
import { Card, Empty, PageHead } from '../components/ui';

function highlight(text: string, q: string): ReactNode {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export default function Notes() {
  const { profile: p } = useStore();
  const [query, setQuery] = useState('');
  if (!p) return null;

  const entries = Object.entries(p.journal)
    .filter(([, text]) => text.trim().length > 0)
    .sort((a, b) => b[0].localeCompare(a[0]));
  const q = query.trim();
  const shown = q ? entries.filter(([, text]) => text.toLowerCase().includes(q.toLowerCase())) : entries;

  return (
    <>
      <PageHead title="Notes" sub="Every one line a day, in one quiet place. Search it when you want to remember how far you have come." />
      <div className="search-wrap">
        <input className="field" type="search" placeholder="Search your notes" aria-label="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <Card title="One line a day" note={q ? `${shown.length} of ${entries.length}` : `${entries.length} ${entries.length === 1 ? 'note' : 'notes'}`}>
        {shown.map(([key, text]) => (
          <div className="note-item" key={key}>
            <div className="note-date">
              {formatFull(key).split(' ').slice(0, 2).join(' ')}
              <div className="row-sub" style={{ fontFamily: 'var(--font-body)', fontWeight: 400 }}>
                {formatWeekdayLong(key)}
              </div>
            </div>
            <div className="note-text">{highlight(text, q)}</div>
          </div>
        ))}
        {entries.length === 0 && <Empty>No notes yet. Write one line in Today before bed, or tell Buffy "note: today I finally started."</Empty>}
        {entries.length > 0 && shown.length === 0 && <Empty>Nothing matches "{q}". Try another word.</Empty>}
      </Card>
    </>
  );
}
