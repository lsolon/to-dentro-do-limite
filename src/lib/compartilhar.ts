// Compartilhar o app: só convite + link, nunca dados do usuário.

export const APP_PUBLIC_URL = 'https://approutinetech.com.br/todentrodolimite/';

export const SHARE_TITLE = 'Tô Dentro do Limite';

export const SHARE_TEXT =
  'Trabalha por conta própria? Eu uso o app Tô Dentro do Limite para saber se continuo ' +
  'dentro do limite do nanoempreendedor e não pagar imposto à toa. É grátis:';

/** Mensagem completa (texto + link), usada no WhatsApp e ao copiar. */
export function buildShareMessage(url: string = APP_PUBLIC_URL): string {
  return `${SHARE_TEXT} ${url}`;
}

export function buildWhatsAppShareUrl(url: string = APP_PUBLIC_URL): string {
  return `https://wa.me/?text=${encodeURIComponent(buildShareMessage(url))}`;
}

export type ShareResult = 'shared' | 'cancelled' | 'unsupported';

interface ShareNavigator {
  share?: (data: {title?: string; text?: string; url?: string}) => Promise<void>;
  canShare?: (data: {title?: string; text?: string; url?: string}) => boolean;
}

/**
 * Abre a janela de compartilhar do celular (WhatsApp, Instagram, SMS...).
 * Sem suporte (a maioria dos computadores), devolve 'unsupported' para a tela mostrar
 * as opções WhatsApp / copiar link.
 */
export async function shareApp(nav: ShareNavigator | undefined = globalThis.navigator): Promise<ShareResult> {
  const data = {title: SHARE_TITLE, text: SHARE_TEXT, url: APP_PUBLIC_URL};
  if (!nav || typeof nav.share !== 'function') return 'unsupported';
  if (typeof nav.canShare === 'function' && !nav.canShare(data)) return 'unsupported';
  try {
    await nav.share(data);
    return 'shared';
  } catch (err) {
    // Fechar a janela sem escolher nada não é erro
    if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}

/** Copia a mensagem com o link. Devolve false se o navegador não deixar. */
export async function copyShareMessage(): Promise<boolean> {
  const text = buildShareMessage();
  try {
    if (globalThis.navigator?.clipboard?.writeText) {
      await globalThis.navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // cai no método antigo abaixo
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
