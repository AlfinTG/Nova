import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import type { Bubble } from '../lib/types';
import { PageHead } from '../components/ui';

export default function MapScreen() {
  const { profile: p, dispatch } = useStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [rename, setRename] = useState('');
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ label: string; startX: number; startY: number; bx: number; by: number; moved: boolean } | null>(null);
  const sel = p?.bubbles.find((b) => b.id === selected);

  useEffect(() => {
    setRename(sel?.label ?? '');
  }, [selected, sel?.label]);

  if (!p) return null;

  const onDown = (e: React.PointerEvent<HTMLDivElement>, b: Bubble) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { label: b.label, startX: e.clientX, startY: e.clientY, bx: b.x, by: b.y, moved: false };
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !stageRef.current) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 5) d.moved = true;
    if (!d.moved) return;
    const rect = stageRef.current.getBoundingClientRect();
    dispatch({ type: 'map.move', label: d.label, x: d.bx + (dx / rect.width) * 100, y: d.by + (dy / rect.height) * 100 });
  };
  const onUp = (b: Bubble) => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) setSelected(b.id);
  };

  const addBubble = () => {
    const label = newLabel.trim();
    if (!label) return;
    dispatch({ type: 'map.add', label });
    setNewLabel('');
  };
  const saveRename = () => {
    if (!sel) return;
    const to = rename.trim();
    if (to && to !== sel.label) dispatch({ type: 'map.rename', from: sel.label, to });
  };
  const removeSel = () => {
    if (!sel) return;
    dispatch({ type: 'map.remove', label: sel.label });
    setSelected(null);
  };

  return (
    <>
      <PageHead
        title={`${p.name}'s 2027 focus`}
        sub="The things that matter this year. Drag a bubble to move it. Tap a bubble to rename or remove it."
      />
      <div className="map-tools">
        <input
          className="field"
          style={{ flex: '1 1 200px', maxWidth: 280 }}
          placeholder="Add a bubble, e.g. Internships"
          aria-label="New bubble label"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addBubble()}
        />
        <button className="btn" onClick={addBubble}>
          Add bubble
        </button>
      </div>

      <div className="map-stage" ref={stageRef}>
        <svg className="map-rings" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {[17, 30, 43].map((r) => (
            <ellipse key={r} cx="50" cy="50" rx={r} ry={r * 0.82} fill="none" stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {p.bubbles.map((b) => (
          <div
            key={b.id}
            className={`bubble ${selected === b.id ? 'sel' : ''}`}
            style={{ left: `${b.x}%`, top: `${b.y}%` }}
            role="button"
            tabIndex={0}
            aria-label={`${b.label} bubble`}
            onPointerDown={(e) => onDown(e, b)}
            onPointerMove={onMove}
            onPointerUp={() => onUp(b)}
            onPointerCancel={() => (drag.current = null)}
          >
            <i aria-hidden="true" />
            {b.label}
          </div>
        ))}
        {!p.bubbles.length && (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: 'var(--muted)', fontSize: 14 }}>
            No bubbles yet. Add the first thing you want to focus on.
          </div>
        )}
      </div>

      {sel && (
        <div className="map-edit">
          <input
            className="field"
            aria-label="Rename bubble"
            value={rename}
            maxLength={28}
            onChange={(e) => setRename(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && saveRename()}
          />
          <button className="btn primary" onClick={saveRename}>
            Rename
          </button>
          <button className="btn" onClick={removeSel}>
            Remove
          </button>
          <button className="link-btn" onClick={() => setSelected(null)}>
            Close
          </button>
        </div>
      )}
    </>
  );
}
