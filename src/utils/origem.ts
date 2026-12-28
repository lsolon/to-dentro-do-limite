import type {ProfessionId} from '../types';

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

/** Origem da página "Escolha sua profissão" (ex.: escolha-instagram), usada no link da bio. */
export function ehOrigemEscolha(origem: string | null): boolean {
  return origem === 'escolha' || (origem?.startsWith('escolha-') ?? false);
}

/** A primeira parte da origem é a categoria (ex.: beleza-facebook → beleza). */
export function categoriaDaOrigem(origem: string | null): string | null {
  return origem ? origem.split('-')[0] : null;
}

/** O que vem depois da categoria é o canal (ex.: beleza-facebook → facebook). */
export function canalDaOrigem(origem: string | null): string | null {
  if (!origem) return null;
  return origem.split('-').slice(1).join('-') || null;
}

/**
 * Origem de quem escolheu uma categoria na página de escolha. Mantém o canal de onde veio
 * (escolha-instagram → beleza-instagram) para o Admin continuar separando por canal.
 * Sem canal, ou se o código passar de 30 caracteres, usa "bio".
 */
export function origemDaCategoria(categoria: string, origemDaEscolha: string | null): string {
  const canal = canalDaOrigem(origemDaEscolha) ?? 'bio';
  const origem = `${categoria}-${canal}`;
  return lerOrigem(`?origem=${origem}`) ?? `${categoria}-bio`;
}

/** Profissões que o onboarding já marca quando a categoria não deixa dúvida. */
const PROFISSAO_POR_CATEGORIA: Record<string, ProfessionId> = {
  motoristas: 'motorista',
  aulas: 'professor',
};

export function profissaoDaOrigem(origem: string | null): ProfessionId | null {
  const categoria = categoriaDaOrigem(origem);
  return categoria ? (PROFISSAO_POR_CATEGORIA[categoria] ?? null) : null;
}

/** O Google recusa login dentro do navegador do Instagram e do Facebook. */
export function ehNavegadorDeRedeSocial(userAgent: string): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB/i.test(userAgent);
}
