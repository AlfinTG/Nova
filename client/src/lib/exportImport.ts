import type { Profile } from './types';
import { hydrateProfile } from './defaults';

/** Downloads one profile as a readable JSON file. */
export function exportProfile(p: Profile): void {
  const data = JSON.stringify({ app: 'nova', version: 1, exportedAt: new Date().toISOString(), profile: p }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nova-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profile'}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Reads an exported file (raw profile or the wrapped export) into a safe Profile. */
export async function readProfileFile(file: File): Promise<Profile> {
  const text = await file.text();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const candidate = obj && obj.profile && typeof obj.profile === 'object' ? obj.profile : raw;
  const profile = hydrateProfile(candidate);
  if (!profile) throw new Error('That file does not look like a Nova backup.');
  return profile;
}
