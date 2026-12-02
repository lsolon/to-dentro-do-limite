// Valores injetados pelo Vite no build (vite.config.ts → define).
// Nos testes (tsx) eles não existem, por isso o typeof.
declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;
declare const __APP_BUILD_DATE__: string;

export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '';
export const APP_COMMIT = typeof __APP_COMMIT__ === 'string' ? __APP_COMMIT__ : '';
export const APP_BUILD_DATE = typeof __APP_BUILD_DATE__ === 'string' ? __APP_BUILD_DATE__ : '';

/** Ex.: "Versão 1.1.0 · 854d8bc · 02/12/2026" (partes vazias são omitidas). */
export function formatVersionLabel(
  version: string = APP_VERSION,
  commit: string = APP_COMMIT,
  buildDate: string = APP_BUILD_DATE
): string {
  const parts = [version ? `Versão ${version}` : 'Versão de teste', commit, buildDate].filter(Boolean);
  return parts.join(' · ');
}
