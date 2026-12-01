import { useEffect, useState } from 'react';
import { HOUSE } from './data';
import { api } from './remote';
import { slugHandle } from './store';

export type HandleState = 'short' | 'house' | 'checking' | 'free' | 'taken';

/** Confere em tempo real se o @ está livre (contas da equipe + banco de dados). */
export function useHandleCheck(raw: string, mine: string, uid: string): HandleState {
  const h = slugHandle(raw);
  const [st, setSt] = useState<HandleState>('checking');
  useEffect(() => {
    if (h.length < 3) { setSt('short'); return; }
    if (h === slugHandle(mine)) { setSt('free'); return; }
    if (HOUSE.some((x) => slugHandle(x.handle) === h)) { setSt('house'); return; }
    setSt('checking');
    let alive = true;
    const t = window.setTimeout(async () => {
      const free = await api.handleFree(h, uid);
      if (alive) setSt(free ? 'free' : 'taken');
    }, 350);
    return () => { alive = false; window.clearTimeout(t); };
  }, [h, mine, uid]);
  return st;
}

export const HANDLE_HINT: Record<HandleState, string> = {
  short: 'Mínimo de 3 caracteres. Use letras, números, ponto e _.',
  house: 'Esse @ é de uma conta da equipe. Tenta outro.',
  checking: 'Conferindo se está livre…',
  free: 'Livre! Escolha com carinho: é o seu nome na cidade.',
  taken: 'Já tem alguém com esse @. Tenta outro.',
};
