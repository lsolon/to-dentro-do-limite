/** De onde a pessoa veio (link do anúncio, ex.: ?origem=motoristas-video1). */
const CHAVE = 'to_dentro_do_limite_origem';

export function lerOrigem(search: string): string | null {
  const valor = new URLSearchParams(search).get('origem')?.trim().toLowerCase() ?? '';
  return /^[a-z0-9-]{1,30}$/.test(valor) ? valor : null;
}

/** Guarda a origem ao abrir o app, porque o login pode sair da página e voltar sem ela. */
export function guardarOrigem(): void {
  try {
    const origem = lerOrigem(window.location.search);
    if (origem) window.localStorage.setItem(CHAVE, origem);
  } catch {
    // sem armazenamento: só perde a medição
  }
}

export function origemGuardada(): string | null {
  try {
    return lerOrigem(`?origem=${window.localStorage.getItem(CHAVE) ?? ''}`);
  } catch {
    return null;
  }
}

export function ehOrigemMotorista(origem: string | null): boolean {
  return origem?.startsWith('motoristas') ?? false;
}

/** O Google recusa login dentro do navegador do Instagram e do Facebook. */
export function ehNavegadorDeRedeSocial(userAgent: string): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB/i.test(userAgent);
}
