import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { drumEngine } from './audio/drumEngine';
import { AdminView } from './components/AdminView';
import { CatalogView, ShowroomView } from './components/CatalogAndShowroomView';
import { ChampionshipView } from './components/ChampionshipView';
import { CollectionView } from './components/CollectionView';
import { FreeDrumsView } from './components/FreeDrumsView';
import { GuessDrumView } from './components/GuessDrumView';
import { HomeView } from './components/HomeView';
import { LegendAndStagesView } from './components/LegendAndStagesView';
import { QuizView } from './components/QuizView';
import { RankingView } from './components/RankingView';
import { RhythmGameView } from './components/RhythmGameView';
import { StageIntroOverlay } from './components/StageIntroOverlay';
import { TopBar } from './components/TopBar';
import { DIFFICULTY_CONFIG } from './data/rhythmTracks';
import {
  AppCatalogAndGameData,
  AppView,
  Championship,
  DifficultyLevel,
  DrumInstrument,
  DrumPieceId,
  MusicStyle,
  PlayerProgress,
  RankingEntry,
  RhythmSubMode,
  StageScenarioId,
} from './types/game';
import {
  evaluateUnlockedBadges,
  getDefaultAppData,
  loadLocalAppData,
  loadLocalRankings,
  loadPlayerProgress,
  saveLocalAppData,
  saveLocalRanking,
  savePlayerProgress,
} from './utils/securityAndStorage';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [showIntro, setShowIntro] = useState(true);
  const [appData, setAppData] = useState<AppCatalogAndGameData>(() => loadLocalAppData());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadPlayerProgress());
  const [rankings, setRankings] = useState<RankingEntry[]>(() => loadLocalRankings());
  const [serverAvailable, setServerAvailable] = useState(false);
  const [activeChampionship, setActiveChampionship] = useState<Championship | null>(null);
  const shouldReduceMotion = useReducedMotion();

  // Sync with backend if running full-stack server or Netlify Function
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const res = await fetch('/api/bootstrap');
        if (!res.ok) return;
        const json = (await res.json()) as {
          appData?: Partial<AppCatalogAndGameData> | null;
          rankings?: RankingEntry[];
          serverAvailable?: boolean;
        };
        if (!active) return;
        if (json.serverAvailable) setServerAvailable(true);
        if (json.appData) {
          const def = getDefaultAppData();
          const merged: AppCatalogAndGameData = {
            ...def,
            ...json.appData,
            config: { ...def.config, ...(json.appData.config || {}) },
            firebaseConfig: { ...def.firebaseConfig, ...(json.appData.firebaseConfig || {}) },
          };
          setAppData(merged);
          saveLocalAppData(merged);
        }
        if (Array.isArray(json.rankings) && json.rankings.length > 0) {
          setRankings(json.rankings);
        }
        void fetch('/api/stats/visit', { method: 'POST' });
      } catch {
        // Static/offline mode uses LocalStorage seamlessly
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Load any custom drum samples registered by admin into Web Audio buffers
  useEffect(() => {
    const entries = Object.entries(appData.customSamples || {}) as Array<
      [DrumPieceId, { name: string; dataUrl: string }]
    >;
    entries.forEach(([piece, sample]) => {
      if (sample?.dataUrl) {
        void drumEngine.loadCustomSample(piece, sample.dataUrl);
      }
    });
  }, [appData.customSamples]);

  const updateProgress = useCallback((updater: (prev: PlayerProgress) => PlayerProgress) => {
    setProgress((prev) => {
      const updated = updater(prev);
      const withBadges: PlayerProgress = {
        ...updated,
        unlockedBadges: evaluateUnlockedBadges(updated),
      };
      savePlayerProgress(withBadges);
      return withBadges;
    });
  }, []);

  const submitRankingEntry = useCallback(
    async (payload: {
      mode: RankingEntry['mode'];
      detail: string;
      score: number;
      accuracy: number;
      maxCombo: number;
      stars?: number;
      championshipId?: string;
      totalNotes?: number;
      difficulty?: DifficultyLevel;
    }) => {
      const localEntry: RankingEntry = {
        id: `rk-local-${Date.now()}`,
        nickname: progress.nickname,
        score: Math.round(payload.score),
        mode: payload.mode,
        detail: payload.detail,
        accuracy: Math.round(payload.accuracy),
        maxCombo: Math.round(payload.maxCombo),
        stars: payload.stars,
        championshipId: payload.championshipId,
        createdAt: new Date().toISOString(),
      };

      const nextLocal = saveLocalRanking(localEntry);
      setRankings(nextLocal);

      if (serverAvailable) {
        try {
          const res = await fetch('/api/rankings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nickname: progress.nickname,
              ...payload,
            }),
          });
          if (res.ok) {
            const json = (await res.json()) as { rankings?: RankingEntry[] };
            if (Array.isArray(json.rankings)) {
              setRankings(json.rankings);
            }
          }
        } catch {
          // Keep local ranking
        }
      }
    },
    [progress.nickname, serverAvailable]
  );

  const handleRecordFreeHit = useCallback(() => {
    updateProgress((prev) => ({
      ...prev,
      totalHits: prev.totalHits + 1,
      xp: prev.xp + (prev.totalHits % 10 === 0 ? 5 : 0),
      dailyProgress: {
        ...prev.dailyProgress,
        free_hits: (prev.dailyProgress.free_hits || 0) + 1,
      },
    }));
  }, [updateProgress]);

  const handleRhythmComplete = useCallback(
    (result: {
      style: MusicStyle;
      difficulty: DifficultyLevel;
      subMode: RhythmSubMode;
      score: number;
      accuracy: number;
      maxCombo: number;
      rank: string;
      stars: number;
      totalNotes: number;
      xpEarned: number;
      championshipId?: string;
      beatRival?: boolean;
    }) => {
      const recKey = `${result.style}-${result.difficulty}`;
      updateProgress((prev) => {
        const existingRec = prev.personalRecords[recKey];
        const isBest = !existingRec || result.score > existingRec.score;
        return {
          ...prev,
          xp: prev.xp + result.xpEarned,
          virtualPoints: prev.virtualPoints + Math.round(result.score / 10),
          rhythmGamesPlayed: prev.rhythmGamesPlayed + 1,
          bestRhythmScore: Math.max(prev.bestRhythmScore, result.score),
          bestCombo: Math.max(prev.bestCombo, result.maxCombo),
          personalRecords: {
            ...prev.personalRecords,
            [recKey]: isBest
              ? {
                  score: result.score,
                  accuracy: result.accuracy,
                  rank: result.rank,
                  stars: result.stars,
                }
              : existingRec,
          },
        };
      });

      if (result.subMode === 'training') return;

      const champTitle = result.championshipId
        ? appData.championships.find((c) => c.id === result.championshipId)?.title
        : undefined;

      void submitRankingEntry({
        mode: result.championshipId ? 'Campeonato' : 'Desafio Rítmico',
        detail: champTitle
          ? `${champTitle} · ${result.style}`
          : `${result.style} · ${DIFFICULTY_CONFIG[result.difficulty].label}`,
        score: result.score,
        accuracy: result.accuracy,
        maxCombo: result.maxCombo,
        stars: result.stars,
        championshipId: result.championshipId,
        totalNotes: result.totalNotes,
        difficulty: result.difficulty,
      });
    },
    [appData.championships, submitRankingEntry, updateProgress]
  );

  const handleUnlockDrum = (drum: DrumInstrument) => {
    updateProgress((prev) => {
      if (prev.unlockedDrumIds.includes(drum.id) || prev.xp < drum.unlockCostXp) {
        return prev;
      }
      return {
        ...prev,
        xp: prev.xp - drum.unlockCostXp,
        unlockedDrumIds: [...prev.unlockedDrumIds, drum.id],
      };
    });
  };

  const handleSelectStage = (stageId: StageScenarioId) => {
    updateProgress((prev) => ({ ...prev, activeStageId: stageId }));
  };

  const handleChangeLatencyOffset = (ms: number) => {
    const clamped = Math.max(-120, Math.min(120, Math.round(ms)));
    updateProgress((prev) => ({ ...prev, latencyOffsetMs: clamped }));
  };

  const handleSaveAdminData = async (
    next: AppCatalogAndGameData,
    adminToken: string | null
  ): Promise<boolean> => {
    setAppData(next);
    saveLocalAppData(next);

    if (!serverAvailable || !adminToken) return !serverAvailable;
    try {
      const res = await fetch('/api/admin/data', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ appData: next }),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const handleDeleteRanking = async (id: string, adminToken: string | null) => {
    if (serverAvailable && adminToken) {
      const res = await fetch(`/api/admin/rankings/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.ok) {
        const json = (await res.json()) as { rankings?: RankingEntry[] };
        if (Array.isArray(json.rankings)) setRankings(json.rankings);
        return;
      }
    }
    setRankings((prev) => prev.filter((r) => r.id !== id));
  };

  const handleResetRankings = async (adminToken: string | null) => {
    if (serverAvailable && adminToken) {
      const res = await fetch('/api/admin/rankings/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.ok) {
        setRankings([]);
        return;
      }
    }
    setRankings([]);
  };

  const navigate = (view: AppView) => {
    if (view !== 'rhythm') {
      setActiveChampionship(null);
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJoinChampionship = (champ: Championship) => {
    setActiveChampionship(champ);
    setActiveView('rhythm');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#08080A] text-[#F4F4F6] stage-spotlight">
      <AnimatePresence>
        {showIntro && (
          <StageIntroOverlay config={appData.config} onEnterStage={() => setShowIntro(false)} />
        )}
      </AnimatePresence>

      <TopBar activeView={activeView} onNavigate={navigate} config={appData.config} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: 'easeOut' }}
          >
            {activeView === 'home' && (
              <HomeView
                config={appData.config}
                progress={progress}
                onUpdateNickname={(nickname) => updateProgress((p) => ({ ...p, nickname }))}
                onNavigate={navigate}
                onReplayIntro={() => setShowIntro(true)}
              />
            )}

            {activeView === 'free-drums' && (
              <FreeDrumsView
                activeStageId={progress.activeStageId}
                config={appData.config}
                latencyOffsetMs={progress.latencyOffsetMs}
                onChangeLatencyOffset={handleChangeLatencyOffset}
                onRecordHit={handleRecordFreeHit}
              />
            )}

            {activeView === 'rhythm' && (
              <RhythmGameView
                progress={progress}
                config={appData.config}
                activeChampionship={activeChampionship}
                onClearChampionship={() => setActiveChampionship(null)}
                onCompleteGame={handleRhythmComplete}
              />
            )}

            {activeView === 'guess' && (
              <GuessDrumView
                questions={appData.guessQuestions}
                onRecordResult={(correct, pts, xp) =>
                  updateProgress((p) => ({
                    ...p,
                    xp: p.xp + xp,
                    virtualPoints: p.virtualPoints + pts,
                    guessCorrectTotal: p.guessCorrectTotal + (correct ? 1 : 0),
                  }))
                }
                onSubmitRanking={(score, accuracy) =>
                  void submitRankingEntry({
                    mode: 'Adivinhe a Bateria',
                    detail: 'Identificação por Foto',
                    score,
                    accuracy,
                    maxCombo: 0,
                  })
                }
              />
            )}

            {activeView === 'quiz' && (
              <QuizView
                questions={appData.quizQuestions}
                onRecordResult={(correct, pts, xp) =>
                  updateProgress((p) => ({
                    ...p,
                    xp: p.xp + xp,
                    virtualPoints: p.virtualPoints + pts,
                    quizCorrectTotal: p.quizCorrectTotal + (correct ? 1 : 0),
                  }))
                }
                onSubmitRanking={(score, accuracy) =>
                  void submitRankingEntry({
                    mode: 'Quiz do Baterista',
                    detail: 'Conhecimento Técnico',
                    score,
                    accuracy,
                    maxCombo: 0,
                  })
                }
              />
            )}

            {activeView === 'collection' && (
              <CollectionView
                drums={appData.drums}
                challenges={appData.challenges}
                campaigns={appData.campaigns}
                progress={progress}
                config={appData.config}
                onUnlockDrum={handleUnlockDrum}
                onNavigateCatalog={() => navigate('catalog')}
              />
            )}

            {activeView === 'legend' && (
              <LegendAndStagesView
                progress={progress}
                config={appData.config}
                onSelectStage={handleSelectStage}
              />
            )}

            {activeView === 'championship' && (
              <ChampionshipView
                championships={appData.championships}
                rankings={rankings}
                progress={progress}
                config={appData.config}
                onJoinChampionship={handleJoinChampionship}
              />
            )}

            {activeView === 'ranking' && (
              <RankingView
                rankings={rankings}
                progress={progress}
                config={appData.config}
                serverAvailable={serverAvailable}
              />
            )}

            {activeView === 'catalog' && (
              <CatalogView
                products={appData.products}
                config={appData.config}
                onNavigateShowroom={() => navigate('showroom')}
              />
            )}

            {activeView === 'showroom' && (
              <ShowroomView
                config={appData.config}
                onNavigateCatalog={() => navigate('catalog')}
              />
            )}

            {activeView === 'admin' && (
              <AdminView
                appData={appData}
                rankings={rankings}
                serverAvailable={serverAvailable}
                onSaveAppData={handleSaveAdminData}
                onDeleteRanking={handleDeleteRanking}
                onResetRankings={handleResetRankings}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-white/10 bg-[#060608] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-zinc-200">{appData.config.storeName}</span>
            <span aria-hidden="true">·</span>
            <span>JM DRUMS CHALLENGE</span>
            <span aria-hidden="true">·</span>
            <span>Instagram {appData.config.instagramHandle}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={() => navigate('legend')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Modo Lenda & Cenários
            </button>
            <button
              type="button"
              onClick={() => navigate('championship')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Campeonato
            </button>
            <button
              type="button"
              onClick={() => navigate('ranking')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Ranking
            </button>
            <button
              type="button"
              onClick={() => navigate('guess')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Adivinhe a Bateria
            </button>
            <button
              type="button"
              onClick={() => navigate('quiz')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Quiz
            </button>
            <button
              type="button"
              onClick={() => navigate('showroom')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Showroom
            </button>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="text-[#D4AF37] hover:text-[#FDE68A] transition-colors cursor-pointer"
            >
              Painel Administrativo
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
