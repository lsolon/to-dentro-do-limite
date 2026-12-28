import type {AppSettings} from '../types';

/** Contas criadas antes desta regra nunca gravaram o último ano visto: todas nasceram em 2026. */
const PRIMEIRO_ANO_DO_APP = 2026;

/**
 * Passa o painel para o ano novo na primeira abertura do ano.
 * Devolve null quando não há nada a mudar. Só acontece uma vez por ano: depois disso, quem
 * voltar para um ano anterior em Configurações continua nele.
 */
export function virarAno(settings: AppSettings, anoAtual: number): AppSettings | null {
  if (anoAtual > 2050) return null; // relógio do aparelho errado
  if (anoAtual <= (settings.lastYearSeen ?? PRIMEIRO_ANO_DO_APP)) return null;
  return {
    ...settings,
    lastYearSeen: anoAtual,
    referenceYear: Math.max(settings.referenceYear, anoAtual),
  };
}
