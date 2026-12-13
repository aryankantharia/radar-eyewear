/** The 10-level Monk Skin Tone (MST) scale, used to classify sampled skin tone
 * into a standardised, bias-aware reference rather than a raw RGB value. */
export interface MonkTone {
  level: number;
  hex: string;
  label: string;
}

export const MONK_SCALE: MonkTone[] = [
{ level: 1, hex: '#F6EDE4', label: 'Monk 1' },
{ level: 2, hex: '#F3E7DB', label: 'Monk 2' },
{ level: 3, hex: '#F7EAD0', label: 'Monk 3' },
{ level: 4, hex: '#EADABA', label: 'Monk 4' },
{ level: 5, hex: '#D7BD96', label: 'Monk 5' },
{ level: 6, hex: '#A07E56', label: 'Monk 6' },
{ level: 7, hex: '#825C43', label: 'Monk 7' },
{ level: 8, hex: '#604134', label: 'Monk 8' },
{ level: 9, hex: '#3A312A', label: 'Monk 9' },
{ level: 10, hex: '#292420', label: 'Monk 10' }];


function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [num >> 16 & 255, num >> 8 & 255, num & 255];
}

/** Finds the nearest Monk scale level to a sampled average RGB colour. */
export function nearestMonkTone(r: number, g: number, b: number): MonkTone {
  let closest = MONK_SCALE[0];
  let closestDist = Infinity;
  for (const tone of MONK_SCALE) {
    const [tr, tg, tb] = hexToRgb(tone.hex);
    const dist = (tr - r) ** 2 + (tg - g) ** 2 + (tb - b) ** 2;
    if (dist < closestDist) {
      closestDist = dist;
      closest = tone;
    }
  }
  return closest;
}