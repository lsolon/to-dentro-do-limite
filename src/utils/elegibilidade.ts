import type {UserProfile} from '../types';

/**
 * Quem pode ser nanoempreendedor, segundo o Guia da Receita "CNPJ para Pessoas Físicas"
 * (pergunta 16, versão 1.2, dez/2026): não ser MEI; receita bruta anual abaixo da metade
 * do limite do MEI; não ter impedimentos do MEI; e exercer ocupação permitida ao MEI
 * (Anexo XI da Resolução CGSN nº 140/2018).
 *
 * O app só consegue checar com segurança o que o usuário informa (profissão). O resto é
 * lembrete: a confirmação final é da Receita ou de um contador.
 */
export const URL_RECEITA_CNPJ_PF =
  'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/programas-e-atividades/cnpj-da-pessoa-fisica';

export const URL_GUIA_RECEITA_CNPJ_PF =
  'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/programas-e-atividades/cnpj-da-pessoa-fisica/cnpj_para_pessoas_fisicas_guia_perguntas_respostas_1.2.pdf';

/** Os quatro requisitos, em linguagem simples (a ordem segue o guia da Receita). */
export const REQUISITOS_NANO: string[] = [
  'Não ser MEI.',
  'Receber, no ano, menos da metade do limite do MEI.',
  'Não ter nenhum impedimento do MEI.',
  'Trabalhar numa ocupação que o MEI pode exercer.',
];

export type NivelElegibilidade = 'ok' | 'confirmar' | 'improvavel';

export interface AvaliacaoElegibilidade {
  nivel: NivelElegibilidade;
  /** Frases curtas para mostrar ao usuário. Vazio quando o nível é 'ok'. */
  linhas: string[];
}

/**
 * Profissões que têm conselho profissional (as 18 do art. 127 da LC 214/2025, mais as da saúde).
 * Cada padrão roda sobre o texto sem acento e em minúsculas.
 */
const PROFISSOES_COM_CONSELHO: RegExp[] = [
  /\badvogad[oa]s?\b|\badvocacia\b/,
  /\bmedic[oa]s?\b|\bmedicina\b/,
  /\bdentistas?\b|\bodontolog/,
  /\bengenheir[oa]s?\b|\bengenharia\b/,
  /\barquitet[oa]s?\b|\barquitetura\b|\burbanistas?\b/,
  /\bcontador(a|es|as)?\b|\bcontabilista/,
  /\bpsicolog/,
  /\benfermeir[oa]s?\b|\benfermagem\b/,
  /\bfisioterap/,
  /\bnutricionistas?\b/,
  /\bfonoaudiolog/,
  /\bfarmaceutic/,
  /\bterapeutas? ocupaciona/,
  /\bveterinari/,
  /\bzootecnist/,
  /\bbiolog[oa]s?\b|\bbiomedic/,
  /\badministrador(a|es|as)? de empresas\b/,
  /\bassistentes? sociais?\b/,
  /\beconomistas?\b/,
  /\bestatistic[oa]s?\b/,
  /\bquimic[oa]s?\b/,
  /\bbibliotecari/,
  /\bmuseolog/,
  /\brelacoes publicas\b/,
  /\btecnic[oa]s? (industrial|agricola)/,
  /\bagronom/,
  /\beducacao fisica\b|\beducador(a|es|as)? fisic/,
];

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Diz se o texto digitado parece ser de uma profissão com conselho profissional. */
export function pareceProfissaoComConselho(texto: string): boolean {
  const limpo = normalizar(texto ?? '');
  if (!limpo) return false;
  return PROFISSOES_COM_CONSELHO.some((padrao) => padrao.test(limpo));
}

/**
 * Avisa quando a profissão informada pode impedir o enquadramento como nanoempreendedor.
 * Quem já é MEI não precisa dessa checagem.
 */
export function avaliarElegibilidadeNano(
  profile: Pick<UserProfile, 'profession' | 'customProfession' | 'isMEI'>
): AvaliacaoElegibilidade {
  if (profile.isMEI) return {nivel: 'ok', linhas: []};

  if (profile.profession === 'outra' && pareceProfissaoComConselho(profile.customProfession)) {
    return {
      nivel: 'improvavel',
      linhas: [
        'Parece que a sua profissão tem conselho (como OAB, CRM ou CREA).',
        'Para ser nano, a Receita pede uma ocupação que o MEI pode exercer, e profissões com conselho em geral ficam de fora.',
        'Se for o seu caso, a partir de 1º/1/2027 você pode precisar do CNPJ de pessoa física, mesmo ganhando pouco.',
      ],
    };
  }

  if (profile.profession === 'personal') {
    return {
      nivel: 'confirmar',
      linhas: [
        'Educação física tem conselho (CREF).',
        'Confira se a sua ocupação está entre as que o MEI pode exercer antes de contar com o nano.',
        'Se não estiver, a partir de 1º/1/2027 você pode precisar do CNPJ de pessoa física.',
      ],
    };
  }

  return {nivel: 'ok', linhas: []};
}
