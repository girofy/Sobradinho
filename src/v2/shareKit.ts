// Um jeito só de compartilhar: imagem + texto + link com rastro. Conta cada envio.
import { track } from './track';

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

export async function nativeShare(o: { text: string; url: string; file?: File; surface: string; hood?: string }): Promise<ShareResult> {
  const full = `${o.text} ${o.url}`.trim();
  try {
    if (o.file && navigator.canShare?.({ files: [o.file] })) {
      await navigator.share({ files: [o.file], text: full });
    } else if (navigator.share) {
      await navigator.share({ title: 'Sobradinho Online', text: o.text, url: o.url });
    } else {
      await navigator.clipboard.writeText(full);
      track('share', { surface: o.surface, via: 'copy' }, o.hood);
      return 'copied';
    }
    track('share', { surface: o.surface, via: 'native' }, o.hood);
    return 'shared';
  } catch (e: any) {
    return e?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

/** Abre o WhatsApp direto com o texto pronto (funciona até no computador). */
export function openWhatsApp(text: string, url: string, surface: string, hood?: string) {
  track('share', { surface, via: 'whatsapp' }, hood);
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`.trim())}`, '_blank', 'noopener');
}
