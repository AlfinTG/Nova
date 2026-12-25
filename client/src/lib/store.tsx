import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Action, Profile } from './types';
import { applyAction, applyActions } from './actions';
import { hydrateProfile, newId, newProfile } from './defaults';

const KEY = 'nova.v1';

type Persisted = { profiles: Record<string, Profile>; active: string | null };

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { profiles: {}, active: null };
    const data = JSON.parse(raw) as { profiles?: Record<string, unknown>; active?: string | null };
    const profiles: Record<string, Profile> = {};
    for (const [id, p] of Object.entries(data.profiles || {})) {
      const hp = hydrateProfile(p);
      if (hp) profiles[id] = { ...hp, id };
    }
    const active = data.active && profiles[data.active] ? data.active : Object.keys(profiles)[0] ?? null;
    return { profiles, active };
  } catch {
    return { profiles: {}, active: null };
  }
}

type Store = {
  profiles: Record<string, Profile>;
  active: string | null;
  profile: Profile | null;
  dispatch: (a: Action) => void;
  dispatchMany: (actions: Action[]) => void;
  setActive: (id: string) => void;
  createProfile: (name: string, goal: string) => string;
  importProfile: (p: Profile) => string;
  resetProfile: (id: string) => void;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(() => load());
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // storage may be full or blocked; the app still works for this session
    }
  }, [state]);

  const dispatchMany = useCallback((actions: Action[]) => {
    setState((s) => {
      if (!s.active || !s.profiles[s.active] || !actions.length) return s;
      const next = applyActions(s.profiles[s.active], actions);
      return { ...s, profiles: { ...s.profiles, [s.active]: next } };
    });
  }, []);

  const dispatch = useCallback((a: Action) => dispatchMany([a]), [dispatchMany]);

  const setActive = useCallback((id: string) => {
    setState((s) => (s.profiles[id] ? { ...s, active: id } : s));
  }, []);

  const createProfile = useCallback((name: string, goal: string) => {
    const p = newProfile(name, goal);
    setState((s) => ({ profiles: { ...s.profiles, [p.id]: p }, active: p.id }));
    return p.id;
  }, []);

  const importProfile = useCallback((incoming: Profile) => {
    const p: Profile = { ...incoming, id: newId() };
    setState((s) => ({ profiles: { ...s.profiles, [p.id]: p }, active: p.id }));
    return p.id;
  }, []);

  const resetProfile = useCallback((id: string) => {
    setState((s) => {
      const profiles = { ...s.profiles };
      delete profiles[id];
      const keys = Object.keys(profiles);
      return { profiles, active: profiles[s.active ?? ''] ? s.active : keys[0] ?? null };
    });
  }, []);

  const profile = state.active ? state.profiles[state.active] ?? null : null;

  const value = useMemo<Store>(
    () => ({ profiles: state.profiles, active: state.active, profile, dispatch, dispatchMany, setActive, createProfile, importProfile, resetProfile }),
    [state.profiles, state.active, profile, dispatch, dispatchMany, setActive, createProfile, importProfile, resetProfile],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider is missing');
  return s;
}

// re-export so screens only import from one place
export { applyAction };
