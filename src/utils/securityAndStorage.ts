import {
  AppCatalogAndGameData,
  PlayerProgress,
  RankingEntry,
  StoreConfig,
} from '../types/game';
import {
  DEFAULT_STORE_CONFIG,
  INITIAL_CHALLENGES,
  INITIAL_DRUMS,
  INITIAL_GUESS_QUESTIONS,
  INITIAL_STORE_PRODUCTS,
} from '../data/drumsData';
import { INITIAL_CHAMPIONSHIPS, getLegendRankForXp, getNextLegendRank } from '../data/progressionData';
import { INITIAL_QUIZ_QUESTIONS } from '../data/quizData';

const PROGRESS_KEY = 'jm_drums_player_progress_v1';
const LOCAL_DATA_KEY = 'jm_drums_app_data_v1';
const LOCAL_RANKINGS_KEY = 'jm_drums_local_rankings_v1';

export function sanitizeImageOrLinkUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/') || trimmed.startsWith('/assets/')) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeAudioDataUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^data:audio\/(mpeg|mp3|wav|ogg|webm|x-wav);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function buildWhatsappUrl(config: StoreConfig, message: string): string {
  const digits = (config.whatsappNumber || '').replace(/\D/g, '');
  const encoded = encodeURIComponent(message);
  if (digits.length >= 10) {
    const fullNumber = digits.startsWith('55') ? digits : `55${digits}`;
    return `https://wa.me/${fullNumber}?text=${encoded}`;
  }
  return '';
}

export function getDefaultAppData(): AppCatalogAndGameData {
  return {
    config: DEFAULT_STORE_CONFIG,
    drums: INITIAL_DRUMS,
    guessQuestions: INITIAL_GUESS_QUESTIONS,
    quizQuestions: INITIAL_QUIZ_QUESTIONS,
    products: INITIAL_STORE_PRODUCTS,
    campaigns: [],
    challenges: INITIAL_CHALLENGES,
    championships: INITIAL_CHAMPIONSHIPS,
    customSamples: {},
    firebaseConfig: {
      enabled: false,
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
    },
  };
}

export function getDefaultProgress(): PlayerProgress {
  const today = new Date().toISOString().slice(0, 10);
  return {
    nickname: 'Baterista Visitante',
    xp: 0,
    virtualPoints: 0,
    totalHits: 0,
    rhythmGamesPlayed: 0,
    bestRhythmScore: 0,
    bestCombo: 0,
    quizCorrectTotal: 0,
    guessCorrectTotal: 0,
    unlockedDrumIds: ['pearl-reference'],
    unlockedBadges: [],
    activeStageId: 'garagem',
    latencyOffsetMs: 0,
    personalRecords: {},
    dailyProgress: {},
    lastActiveDate: today,
  };
}

export function loadPlayerProgress(): PlayerProgress {
  const def = getDefaultProgress();
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    if (!parsed || typeof parsed !== 'object') return def;
    const today = new Date().toISOString().slice(0, 10);
    const sameDay = parsed.lastActiveDate === today;
    return {
      ...def,
      ...parsed,
      nickname: typeof parsed.nickname === 'string' && parsed.nickname.trim() ? parsed.nickname : def.nickname,
      xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? parsed.xp : 0,
      virtualPoints:
        typeof parsed.virtualPoints === 'number' && Number.isFinite(parsed.virtualPoints)
          ? parsed.virtualPoints
          : 0,
      unlockedDrumIds: Array.isArray(parsed.unlockedDrumIds) ? parsed.unlockedDrumIds : def.unlockedDrumIds,
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      personalRecords:
        parsed.personalRecords && typeof parsed.personalRecords === 'object' ? parsed.personalRecords : {},
      dailyProgress:
        sameDay && parsed.dailyProgress && typeof parsed.dailyProgress === 'object'
          ? parsed.dailyProgress
          : {},
      lastActiveDate: today,
    };
  } catch {
    return def;
  }
}

export function savePlayerProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadLocalAppData(): AppCatalogAndGameData {
  const def = getDefaultAppData();
  try {
    const raw = localStorage.getItem(LOCAL_DATA_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<AppCatalogAndGameData>;
    if (!parsed || typeof parsed !== 'object') return def;
    return {
      config: { ...def.config, ...(parsed.config && typeof parsed.config === 'object' ? parsed.config : {}) },
      drums: Array.isArray(parsed.drums) && parsed.drums.length > 0 ? parsed.drums : def.drums,
      guessQuestions:
        Array.isArray(parsed.guessQuestions) && parsed.guessQuestions.length > 0
          ? parsed.guessQuestions
          : def.guessQuestions,
      quizQuestions:
        Array.isArray(parsed.quizQuestions) && parsed.quizQuestions.length > 0
          ? parsed.quizQuestions
          : def.quizQuestions,
      products: Array.isArray(parsed.products) && parsed.products.length > 0 ? parsed.products : def.products,
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : def.campaigns,
      challenges:
        Array.isArray(parsed.challenges) && parsed.challenges.length > 0 ? parsed.challenges : def.challenges,
      championships:
        Array.isArray(parsed.championships) && parsed.championships.length > 0
          ? parsed.championships
          : def.championships,
      customSamples:
        parsed.customSamples && typeof parsed.customSamples === 'object' ? parsed.customSamples : {},
      firebaseConfig: {
        ...def.firebaseConfig,
        ...(parsed.firebaseConfig && typeof parsed.firebaseConfig === 'object' ? parsed.firebaseConfig : {}),
      },
    };
  } catch {
    return def;
  }
}

export function saveLocalAppData(data: AppCatalogAndGameData): void {
  try {
    localStorage.setItem(LOCAL_DATA_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalRankings(): RankingEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_RANKINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RankingEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalRanking(entry: RankingEntry): RankingEntry[] {
  const existing = loadLocalRankings();
  const next = [entry, ...existing]
    .sort((a, b) => b.score - a.score)
    .slice(0, 100);
  try {
    localStorage.setItem(LOCAL_RANKINGS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function calculateLevelFromXp(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  percent: number;
} {
  const rank = getLegendRankForXp(xp);
  const nextRank = getNextLegendRank(xp);
  const level = rank.index + 1;
  if (!nextRank) {
    return {
      level,
      title: rank.title,
      currentLevelXp: xp,
      nextLevelXp: rank.minXp,
      percent: 100,
    };
  }
  const span = Math.max(1, nextRank.minXp - rank.minXp);
  const gained = Math.max(0, xp - rank.minXp);
  return {
    level,
    title: rank.title,
    currentLevelXp: gained,
    nextLevelXp: span,
    percent: Math.min(100, Math.round((gained / span) * 100)),
  };
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  tier: 'Bronze' | 'Prata' | 'Ouro' | 'Platina';
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  { id: 'first-groove', title: 'Primeiro Groove', description: 'Complete sua primeira música no Desafio Rítmico.', tier: 'Bronze' },
  { id: 'combo-25', title: 'Mão Firme 25x', description: 'Atinja um combo de 25 acertos consecutivos.', tier: 'Prata' },
  { id: 'combo-60', title: 'Precisão Cirúrgica 60x', description: 'Atinja um combo de 60 acertos consecutivos.', tier: 'Ouro' },
  { id: 'score-8000', title: 'Show de Arena', description: 'Marque 8.000+ pontos em uma única música.', tier: 'Ouro' },
  { id: 'drum-historian', title: 'Conhecedor de Cascos', description: 'Acerte 5 perguntas no modo Adivinhe a Bateria.', tier: 'Prata' },
  { id: 'quiz-scholar', title: 'Técnico de Estúdio', description: 'Acerte 8 perguntas no Quiz do Baterista.', tier: 'Prata' },
  { id: 'collector-4', title: 'Curador JM DRUMS', description: 'Desbloqueie 4 baterias na sua Coleção Virtual.', tier: 'Ouro' },
  { id: 'stage-legend', title: 'Lenda JM Drums', description: 'Alcance a classificação Lenda JM Drums (10.000 XP) ou 2.000 XP de palco.', tier: 'Platina' },
];

export function evaluateUnlockedBadges(p: PlayerProgress): string[] {
  const badges = new Set<string>(p.unlockedBadges);
  if (p.rhythmGamesPlayed >= 1) badges.add('first-groove');
  if (p.bestCombo >= 25) badges.add('combo-25');
  if (p.bestCombo >= 60) badges.add('combo-60');
  if (p.bestRhythmScore >= 8000) badges.add('score-8000');
  if (p.guessCorrectTotal >= 5) badges.add('drum-historian');
  if (p.quizCorrectTotal >= 8) badges.add('quiz-scholar');
  if (p.unlockedDrumIds.length >= 4) badges.add('collector-4');
  if (p.xp >= 2000) badges.add('stage-legend');
  return Array.from(badges);
}
