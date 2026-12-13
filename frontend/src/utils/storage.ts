export function readStored<T>(key: string, fallback: T, valid: (value: unknown) => boolean): T {
  try {
    const raw = localStorage.getItem(key);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return valid(value) ? value as T : fallback;
  } catch { return fallback; }
}
export function writeStored(key: string, value: unknown): boolean {
  try {
    if(value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch { return false; }
}
export function clampQuantity(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.min(5, Math.floor(value))) : 1;
}
