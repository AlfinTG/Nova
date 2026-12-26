import { useEffect, useState } from 'react';
import { useStore } from './lib/store';
import type { ThemeId } from './lib/types';
import Setup from './screens/Setup';
import Today from './screens/Today';
import Study from './screens/Study';
import Year from './screens/Year';
import MapScreen from './screens/MapScreen';
import Notes from './screens/Notes';
import Me from './screens/Me';
import NovaDock from './components/NovaDock';

type TabId = 'today' | 'study' | 'year' | 'map' | 'notes' | 'me';
const TABS: { id: TabId; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'study', label: 'Study' },
  { id: 'year', label: 'Year' },
  { id: 'map', label: 'Map' },
  { id: 'notes', label: 'Notes' },
  { id: 'me', label: 'Me' },
];

// One quiet motion style per screen. Both are short and calm, made for daily use.
const TAB_MOTION: Record<TabId, 'fade' | 'clip'> = {
  today: 'fade',
  study: 'clip',
  year: 'fade',
  map: 'clip',
  notes: 'fade',
  me: 'clip',
};

const THEME_COLOR: Record<ThemeId, string> = {
  lavender: '#0b0a13',
  ocean: '#05161f',
  paper: '#f5f6fb',
  stone: '#eeece9',
  forest: '#07150e',
  ember: '#150d09',
};

export default function App() {
  const { profile: p } = useStore();
  const [view, setView] = useState<{ tab: TabId; n: number }>({ tab: 'today', n: 0 });
  const tab = view.tab;
  const setTab = (next: TabId) => setView((v) => (v.tab === next ? v : { tab: next, n: v.n + 1 }));
  const theme = p?.theme ?? 'lavender';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
  }, [theme]);

  if (!p) {
    return (
      <>
        <div className="bg" />
        <Setup />
      </>
    );
  }

  return (
    <>
      <div className="bg" />
      <div className="app">
        <header className="topbar">
          <button className="wordmark" onClick={() => setTab('today')} aria-label="Nova, back to Today">
            <span className="wordmark-mark" aria-hidden="true" />
            nova
          </button>
          <nav className="tabs" aria-label="Sections">
            {TABS.map((t) => (
              <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
          <button className="profile-chip" onClick={() => setTab('me')} aria-label={`Open Me for ${p.name}`}>
            <span className="avatar" aria-hidden="true">
              {p.name.charAt(0).toUpperCase()}
            </span>
            <span>{p.name}</span>
          </button>
        </header>

        <main className="main">
          <div key={view.n} className={`screen-stage motion-${TAB_MOTION[tab]}`}>
            {tab === 'today' && <Today />}
            {tab === 'study' && <Study />}
            {tab === 'year' && <Year />}
            {tab === 'map' && <MapScreen />}
            {tab === 'notes' && <Notes />}
            {tab === 'me' && <Me />}
          </div>
          {TAB_MOTION[tab] === 'fade' && <span key={`sweep-${view.n}`} className="sweep" aria-hidden="true" />}
        </main>

        <nav className="bottom-nav" aria-label="Sections">
          <div className="bottom-nav-inner">
            {TABS.map((t) => (
              <button key={t.id} className={`bnav ${tab === t.id ? 'active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
                <span className="bnav-mark" aria-hidden="true" />
                {t.label}
              </button>
            ))}
          </div>
        </nav>

        <NovaDock />
      </div>
    </>
  );
}
