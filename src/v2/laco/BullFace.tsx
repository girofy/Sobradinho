import React from 'react';
import type { BullDef } from './daily';
import { COATS } from './coats';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
/** Carinha do boi na pelagem dele: a mesma cor que corre na pista. "hidden" vira silhueta (ainda não laçado). */
export const BullFace: React.FC<{ b: BullDef; size?: number; hidden?: boolean; className?: string }> = ({ b, size = 56, hidden, className = '' }) => {
  const c = COATS[b.id]; const body = hidden ? '#CBD5E1' : hex(c.body), light = hidden ? '#CBD5E1' : hex(c.light), horn = hidden ? '#CBD5E1' : hex(c.horn ?? 0xe6dbc0);
  const spot = c.spot !== undefined && !hidden ? hex(c.spot) : null; const dark = hidden ? '#94A3B8' : '#1B1512';
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label={hidden ? 'boi ainda não laçado' : b.name}>
      <path d="M30 34C10 32 6 18 11 6c4 12 12 16 25 17zM70 34c20-2 24-16 19-28-4 12-12 16-25 17z" fill={horn} />
      <path d="M27 38C15 34 6 38 4 46c8 7 18 6 25 0zM73 38c12-4 21 0 23 8-8 7-18 6-25 0z" fill={body} />
      <path d="M28 30c6-9 38-9 44 0 4 12 0 26-5 38-2 8-6 14-17 14s-15-6-17-14c-5-12-9-26-5-38z" fill={body} />
      {spot && <path d="M29 30c5-7 17-8 21-6 2 10-2 20-10 22-6 1-11-6-11-16zM60 52c6-2 9 2 7 9-2 6-6 9-9 6-3-4-3-12 2-15z" fill={spot} />}
      <path d="M34 66c4-5 28-5 32 0 4 8 1 24-16 24S30 74 34 66z" fill={light} />
      <ellipse cx="43" cy="76" rx="3.4" ry="4.4" fill={dark} /><ellipse cx="57" cy="76" rx="3.4" ry="4.4" fill={dark} />
      {hidden ? <text x="50" y="57" textAnchor="middle" fontSize="26" fontWeight="800" fill="#64748B">?</text> : <><circle cx="38" cy="48" r="4.6" fill={dark} /><circle cx="62" cy="48" r="4.6" fill={dark} /><circle cx="39.5" cy="46.4" r="1.5" fill="#fff" /><circle cx="63.5" cy="46.4" r="1.5" fill="#fff" /></>}
      {c.gold && !hidden && <path d="M84 60l2.6 6.4L93 69l-6.4 2.6L84 78l-2.6-6.4L75 69l6.4-2.6z" fill="#FFD84D" />}
    </svg>
  );
};
