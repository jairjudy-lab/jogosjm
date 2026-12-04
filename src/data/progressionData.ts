import { Championship, LegendRank, StageScenario } from '../types/game';

export const LEGEND_RANKS: LegendRank[] = [
  {
    index: 0,
    title: 'Aprendiz',
    minXp: 0,
    unlocksText: 'Cenário Garagem de Ensaio e Bateria Livre completa',
    unlockedStageId: 'garagem',
  },
  {
    index: 1,
    title: 'Iniciante',
    minXp: 300,
    unlocksText: 'Desafios de Viradas e Modo Treinamento avançado',
  },
  {
    index: 2,
    title: 'Baterista de garagem',
    minXp: 700,
    unlocksText: 'Cenário Pub de Rock',
    unlockedStageId: 'pub-rock',
  },
  {
    index: 3,
    title: 'Baterista de banda',
    minXp: 1200,
    unlocksText: 'Cenário Showroom JM DRUMS ABC e Batalha contra Rival de Banda',
    unlockedStageId: 'showroom-jm',
  },
  {
    index: 4,
    title: 'Baterista de palco',
    minXp: 1900,
    unlocksText: 'Cenário Palco Vintage dos Anos 70',
    unlockedStageId: 'palco-70s',
  },
  {
    index: 5,
    title: 'Profissional',
    minXp: 2800,
    unlocksText: 'Cenário Estúdio Profissional e kits de estúdio',
    unlockedStageId: 'estudio-pro',
  },
  {
    index: 6,
    title: 'Mestre do ritmo',
    minXp: 4000,
    unlocksText: 'Cenário Palco de Rock dos Anos 80',
    unlockedStageId: 'palco-80s',
  },
  {
    index: 7,
    title: 'Virtuoso',
    minXp: 5500,
    unlocksText: 'Cenário Festival de Música e Desafio de Resistência',
    unlockedStageId: 'festival',
  },
  {
    index: 8,
    title: 'Rock Star',
    minXp: 7500,
    unlocksText: 'Batalha contra Lenda Virtual e acesso a raridades',
  },
  {
    index: 9,
    title: 'Lenda JM Drums',
    minXp: 10000,
    unlocksText: 'Cenário Grande Arena e título máximo JM DRUMS ABC',
    unlockedStageId: 'grande-arena',
  },
];

export const STAGE_SCENARIOS: StageScenario[] = [
  {
    id: 'garagem',
    name: 'Garagem de ensaio',
    description: 'Ambiente intimista com iluminação quente, tapete de ensaio e acústica direta.',
    requiredRankIndex: 0,
    ambientColor: 'rgba(217, 119, 6, 0.14)',
    spotlightColor: '#F59E0B',
    floorAccent: '#78350F',
  },
  {
    id: 'pub-rock',
    name: 'Pub de rock',
    description: 'Palco compacto com refletores âmbar e plateia próxima vibrando a cada virada.',
    requiredRankIndex: 2,
    ambientColor: 'rgba(220, 38, 38, 0.15)',
    spotlightColor: '#EF4444',
    floorAccent: '#7F1D1D',
  },
  {
    id: 'showroom-jm',
    name: 'Showroom JM DRUMS ABC',
    description: 'O espaço oficial da JM DRUMS ABC cercado por caixas, pratos B20 e baterias reais.',
    requiredRankIndex: 3,
    ambientColor: 'rgba(212, 175, 55, 0.2)',
    spotlightColor: '#D4AF37',
    floorAccent: '#92400E',
    useAdminShowroomPhoto: true,
    defaultImageUrl: '/src/assets/images/showroom_jm_drums_1796414193672.jpg',
  },
  {
    id: 'palco-70s',
    name: 'Palco vintage dos anos 70',
    description: 'Luzes de tungstênio clássicas, madeira natural e clima analógico setentista.',
    requiredRankIndex: 4,
    ambientColor: 'rgba(234, 88, 12, 0.18)',
    spotlightColor: '#FB923C',
    floorAccent: '#9A3412',
  },
  {
    id: 'estudio-pro',
    name: 'Estúdio profissional',
    description: 'Sala tratada acusticamente com painéis difusores, iluminação precisa e foco total.',
    requiredRankIndex: 5,
    ambientColor: 'rgba(148, 163, 184, 0.14)',
    spotlightColor: '#E2E8F0',
    floorAccent: '#334155',
  },
  {
    id: 'palco-80s',
    name: 'Palco de rock dos anos 80',
    description: 'Feixes contrastantes de aço e ouro com energia de grandes turnês de hard rock.',
    requiredRankIndex: 6,
    ambientColor: 'rgba(234, 179, 8, 0.18)',
    spotlightColor: '#FACC15',
    floorAccent: '#854D0E',
  },
  {
    id: 'festival',
    name: 'Festival de música',
    description: 'Palco aberto de grande porte com torres de iluminação e plateia vibrante.',
    requiredRankIndex: 7,
    ambientColor: 'rgba(16, 185, 129, 0.15)',
    spotlightColor: '#34D399',
    floorAccent: '#065F46',
  },
  {
    id: 'grande-arena',
    name: 'Grande arena',
    description: 'Estádio lotado, refletores dourados monumentais e acústica de espetáculo.',
    requiredRankIndex: 9,
    ambientColor: 'rgba(253, 230, 138, 0.22)',
    spotlightColor: '#FDE68A',
    floorAccent: '#B45309',
    defaultImageUrl: '/src/assets/images/hero_rock_stage_drums_1796414192754.jpg',
  },
];

export const INITIAL_CHAMPIONSHIPS: Championship[] = [
  {
    id: 'champ-abertura-abc',
    title: 'Copa JM DRUMS ABC — Edição Rock Stage',
    description: 'Torneio classificatório oficial aberto aos jogadores do JM DRUMS CHALLENGE para testar precisão e consistência.',
    rules: 'Válida a maior pontuação obtida na dificuldade Intermediário com estilo Rock. Ranking verificado pelo servidor.',
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    style: 'Rock',
    difficulty: 'intermediario',
    prizeDescription: 'Certificado Digital Oficial de Classificação JM DRUMS ABC (premiações físicas somente quando divulgadas pela administração).',
    prizeAuthorized: true,
    active: true,
  },
];

export function getLegendRankForXp(xp: number): LegendRank {
  let current = LEGEND_RANKS[0];
  for (const rank of LEGEND_RANKS) {
    if (xp >= rank.minXp) {
      current = rank;
    }
  }
  return current;
}

export function getNextLegendRank(xp: number): LegendRank | null {
  for (const rank of LEGEND_RANKS) {
    if (xp < rank.minXp) return rank;
  }
  return null;
}

export function isStageUnlocked(stage: StageScenario, xp: number): boolean {
  const rank = getLegendRankForXp(xp);
  return rank.index >= stage.requiredRankIndex;
}
