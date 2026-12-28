/**
 * Categorias da página "Escolha sua profissão" (link da bio do Instagram).
 * O `id` vira a primeira parte da origem medida no Admin (beleza-instagram, obras-instagram…),
 * então é o mesmo código dos links dos anúncios. `motoristas` leva à página própria dos motoristas.
 */
export interface CategoriaEscolha {
  id: string;
  rotulo: string;
  emoji: string;
  exemplos: string;
}

export const CATEGORIAS_ESCOLHA: CategoriaEscolha[] = [
  {
    id: 'beleza',
    rotulo: 'Beleza',
    emoji: '💅',
    exemplos: 'Manicure, cabeleireira, barbeiro, maquiadora',
  },
  {
    id: 'obras',
    rotulo: 'Obras e reparos',
    emoji: '🔧',
    exemplos: 'Pedreiro, eletricista, encanador, pintor',
  },
  {
    id: 'aulas',
    rotulo: 'Aulas',
    emoji: '📚',
    exemplos: 'Professor particular, aulas de idiomas ou de música',
  },
  {
    id: 'motoristas',
    rotulo: 'Motorista ou entregador de aplicativo',
    emoji: '🚗',
    exemplos: 'Corrida e entrega por aplicativo',
  },
  {
    id: 'outros',
    rotulo: 'Outro trabalho',
    emoji: '✨',
    exemplos: 'Qualquer outro serviço por conta própria',
  },
];
