export type AppView =
  | 'home'
  | 'free-drums'
  | 'rhythm'
  | 'guess'
  | 'quiz'
  | 'collection'
  | 'legend'
  | 'championship'
  | 'ranking'
  | 'catalog'
  | 'showroom'
  | 'admin';

export type DrumPieceId =
  | 'kick'
  | 'snare'
  | 'tom1'
  | 'tom2'
  | 'floor'
  | 'hihat'
  | 'crash'
  | 'ride';

export type DrumKitPresetId = 'rock-studio' | 'vintage-60s' | 'metal-arena' | 'jazz-bossa';

export type DifficultyLevel =
  | 'iniciante'
  | 'intermediario'
  | 'avancado'
  | 'profissional'
  | 'lenda';

export type RhythmSubMode =
  | 'classic'
  | 'training'
  | 'fills'
  | 'endurance'
  | 'battle';

export type MusicStyle =
  | 'Rock'
  | 'Metal'
  | 'Blues'
  | 'Jazz'
  | 'Funk'
  | 'Samba'
  | 'Pop';

export type CollectionCategory =
  | 'Clássicas'
  | 'Vintage'
  | 'Profissionais'
  | 'Raridades'
  | 'Edições Especiais'
  | 'Lendárias';

export type RarityTier = 'Comum' | 'Rara' | 'Épica' | 'Lendária';

export type StageScenarioId =
  | 'garagem'
  | 'pub-rock'
  | 'showroom-jm'
  | 'palco-70s'
  | 'estudio-pro'
  | 'palco-80s'
  | 'festival'
  | 'grande-arena';

export interface StageScenario {
  id: StageScenarioId;
  name: string;
  description: string;
  requiredRankIndex: number; // 0..9 in LEGEND_RANKS
  ambientColor: string;
  spotlightColor: string;
  floorAccent: string;
  useAdminShowroomPhoto?: boolean;
  defaultImageUrl?: string;
}

export interface LegendRank {
  index: number;
  title: string;
  minXp: number;
  unlocksText: string;
  unlockedStageId?: StageScenarioId;
}

export interface DrumInstrument {
  id: string;
  brand: string;
  model: string;
  category: CollectionCategory;
  rarity: RarityTier;
  decade: string;
  finish: string;
  shellMaterial: string;
  constructionFeatures: string;
  soundProfile: string;
  history: string;
  unlockCostXp: number;
  imageUrl?: string;
  catalogProductUrl?: string;
  isFeatured?: boolean;
  finishHex: string;
}

export interface GuessQuestion {
  id: string;
  drumId: string;
  brand: string;
  model: string;
  imageUrl?: string;
  finishHex: string;
  focusAttribute: 'Marca' | 'Modelo' | 'Década' | 'Acabamento' | 'Material dos Cascos' | 'Construção';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
}

export type QuizCategory =
  | 'História das baterias'
  | 'Baterias vintage'
  | 'Grandes bateristas'
  | 'Afinação'
  | 'Tipos de madeira'
  | 'Peles'
  | 'Pratos'
  | 'Ferragens'
  | 'Técnicas de bateria'
  | 'Manutenção e conservação';

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type CatalogCategory =
  | 'Baterias Acústicas'
  | 'Baterias Eletrônicas'
  | 'Caixas'
  | 'Pratos'
  | 'Ferragens'
  | 'Peles'
  | 'Acessórios'
  | 'Baterias Vintage e Raridades';

export interface StoreProduct {
  id: string;
  name: string;
  brand: string;
  category: CatalogCategory;
  description: string;
  specs: string;
  priceLabel?: string;
  availabilityLabel: string;
  imageUrl?: string;
  productUrl?: string;
  accentHex?: string;
  featured?: boolean;
  syncToCollection?: boolean;
}

export interface PromoCampaign {
  id: string;
  title: string;
  description: string;
  couponCode?: string;
  rules: string;
  validUntil: string;
  minLevel: number;
  active: boolean;
}

export interface ChallengeGoal {
  id: string;
  title: string;
  description: string;
  period: 'Diário' | 'Semanal';
  targetType: 'rhythm_score' | 'rhythm_combo' | 'quiz_correct' | 'guess_correct' | 'free_hits';
  targetValue: number;
  rewardXp: number;
}

export interface Championship {
  id: string;
  title: string;
  description: string;
  rules: string;
  startDate: string;
  endDate: string;
  style: MusicStyle;
  difficulty: DifficultyLevel;
  prizeDescription: string;
  prizeAuthorized: boolean;
  active: boolean;
}

export interface RankingEntry {
  id: string;
  nickname: string;
  score: number;
  mode: 'Desafio Rítmico' | 'Adivinhe a Bateria' | 'Quiz do Baterista' | 'Campeonato';
  detail: string;
  accuracy: number;
  maxCombo: number;
  stars?: number;
  championshipId?: string;
  createdAt: string;
  verifiedServer?: boolean;
}

export interface StoreConfig {
  storeName: string;
  slogan: string;
  logoUrl: string;
  showroomBannerUrl: string;
  whatsappNumber: string;
  instagramHandle: string;
  instagramUrl: string;
  catalogUrl: string;
  catalogFeedUrl: string;
  showroomAddress: string;
  showroomHours: string;
  showroomMapUrl: string;
  showroomDescription: string;
}

export interface FirebaseOptionalConfig {
  enabled: boolean;
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface PlayerProgress {
  nickname: string;
  xp: number;
  virtualPoints: number;
  totalHits: number;
  rhythmGamesPlayed: number;
  bestRhythmScore: number;
  bestCombo: number;
  quizCorrectTotal: number;
  guessCorrectTotal: number;
  unlockedDrumIds: string[];
  unlockedBadges: string[];
  activeStageId: StageScenarioId;
  latencyOffsetMs: number;
  personalRecords: Record<string, { score: number; accuracy: number; rank: string; stars?: number }>;
  dailyProgress: Record<string, number>;
  lastActiveDate: string;
}

export interface AppCatalogAndGameData {
  config: StoreConfig;
  drums: DrumInstrument[];
  guessQuestions: GuessQuestion[];
  quizQuestions: QuizQuestion[];
  products: StoreProduct[];
  campaigns: PromoCampaign[];
  challenges: ChallengeGoal[];
  championships: Championship[];
  customSamples: Partial<Record<DrumPieceId, { name: string; dataUrl: string }>>;
  firebaseConfig: FirebaseOptionalConfig;
}
