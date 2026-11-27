// Comprueba colores de soporte; no reemplaza una revisión visual.
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
function variables(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = css.match(new RegExp(escaped + '\\s*\\{([^}]+)\\}'))?.[1];
  if (!body) throw Error(`No se encontró ${selector}`);
  return Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*(#[\da-fA-F]{3,8})\s*(?=;|$)/g)].map(match => [match[1], match[2]]));
}
function luminance(hex) {
  let digits = hex.slice(1);
  if (digits.length === 3) digits = [...digits].map(char => char + char).join('');
  if (digits.length !== 6) throw Error(`Se requiere color opaco: ${hex}`);
  const rgb = [0, 2, 4].map(offset => parseInt(digits.slice(offset, offset + 2), 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
const pairs = [
  ['Texto', '--ink', '--surface'], ['Texto secundario', '--ink-soft', '--surface'],
  ['Campos y ayudas', '--ink-soft', '--surface-muted'], ['Pestañas inactivas', '--ink-soft', '--surface-muted'],
  ['Botón/pestaña activa', '--ticket-action-ink', '--ticket-action-bg'],
  ['Botón activo hover', '--ticket-action-ink', '--ticket-action-hover'],
  ['Botón secundario hover', '--ink', '--brand-soft'], ['Enlace', '--brand-ink', '--surface'],
  ['Resuelto', '--ok-ink', '--ok-bg'], ['En curso', '--warn', '--warn-bg'],
  ['Esperando/alta', '--serious', '--serious-bg'], ['Crítica', '--crit', '--crit-bg'],
  ['Neutro', '--ink-soft', '--neutral-bg'], ['Nota interna', '--ink', '--warn-bg'],
];
const base = variables(':root');
for (const theme of ['light', 'dark']) {
  const palette = { ...base, ...(theme === 'dark' ? variables(':root[data-theme="dark"]') : {}),
    ...variables('.ticket-scope'), ...variables(theme === 'light'
      ? ':root:not([data-theme="dark"]) .ticket-scope' : ':root[data-theme="dark"] .ticket-scope') };
  let minimum = Infinity;
  for (const [name, foreground, background] of pairs) {
    if (!palette[foreground] || !palette[background]) throw Error(`Falta color para ${name}`);
    const a = luminance(palette[foreground]), b = luminance(palette[background]);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) throw Error(`${theme}: ${name} tiene contraste ${ratio.toFixed(2)}:1, inferior a 4.5:1`);
    minimum = Math.min(minimum, ratio);
  }
  console.log(`${theme}: ${pairs.length} combinaciones correctas. Contraste mínimo ${minimum.toFixed(2)}:1.`);
}
