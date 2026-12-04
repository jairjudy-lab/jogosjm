import React, { useMemo, useState } from 'react';
import { Award, Check, Lock, MessageCircle, ShieldCheck, Tag, Trophy } from 'lucide-react';
import {
  ChallengeGoal,
  CollectionCategory,
  DrumInstrument,
  PlayerProgress,
  PromoCampaign,
  StoreConfig,
} from '../types/game';
import {
  BADGE_CATALOG,
  buildWhatsappUrl,
  calculateLevelFromXp,
} from '../utils/securityAndStorage';
import { DrumVisualCard } from './BrandLogo';

interface CollectionViewProps {
  drums: DrumInstrument[];
  challenges: ChallengeGoal[];
  campaigns: PromoCampaign[];
  progress: PlayerProgress;
  config: StoreConfig;
  onUnlockDrum: (drum: DrumInstrument) => void;
  onNavigateCatalog: () => void;
}

const CATEGORIES: Array<'Todas' | CollectionCategory> = [
  'Todas',
  'Clássicas',
  'Vintage',
  'Profissionais',
  'Raridades',
  'Edições Especiais',
  'Lendárias',
];

export const CollectionView: React.FC<CollectionViewProps> = ({
  drums,
  challenges,
  campaigns,
  progress,
  config,
  onUnlockDrum,
  onNavigateCatalog,
}) => {
  const [tab, setTab] = useState<'garage' | 'rewards'>('garage');
  const [categoryFilter, setCategoryFilter] = useState<'Todas' | CollectionCategory>('Todas');
  const [selectedDrum, setSelectedDrum] = useState<DrumInstrument | null>(null);
  const [availabilityNotice, setAvailabilityNotice] = useState<string | null>(null);

  const levelInfo = calculateLevelFromXp(progress.xp);

  const filteredDrums = useMemo(() => {
    if (categoryFilter === 'Todas') return drums;
    return drums.filter((d) => d.category === categoryFilter);
  }, [categoryFilter, drums]);

  const activeCampaigns = useMemo(
    () => campaigns.filter((c) => c.active),
    [campaigns]
  );

  const handleCheckAvailability = (drum: DrumInstrument) => {
    const wa = buildWhatsappUrl(
      config,
      `Olá equipe ${config.storeName}! Estou jogando o JM DRUMS CHALLENGE e gostaria de consultar a disponibilidade da bateria ${drum.brand} ${drum.model}.`
    );
    if (wa) {
      window.open(wa, '_blank', 'noopener,noreferrer');
    } else {
      setAvailabilityNotice(
        `Para consultar a disponibilidade de "${drum.brand} ${drum.model}", configure o número de WhatsApp no Painel Administrativo ou visite o Catálogo / Instagram ${config.instagramHandle}.`
      );
    }
  };

  const getChallengeProgressValue = (ch: ChallengeGoal): number => {
    switch (ch.targetType) {
      case 'free_hits':
        return progress.dailyProgress.free_hits || 0;
      case 'rhythm_score':
        return progress.bestRhythmScore;
      case 'rhythm_combo':
        return progress.bestCombo;
      case 'quiz_correct':
        return progress.quizCorrectTotal + progress.guessCorrectTotal;
      case 'guess_correct':
        return progress.guessCorrectTotal;
      default:
        return 0;
    }
  };

  return (
    <div className="space-y-6 pb-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            Minha Coleção & Recompensas
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Desbloqueie baterias históricas com seu XP acumulado, acompanhe desafios e conquiste medalhas.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#14151A] rounded-lg border border-white/10">
          <button
            type="button"
            onClick={() => setTab('garage')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              tab === 'garage' ? 'bg-[#D4AF37] text-[#08080A]' : 'text-zinc-300 hover:text-white'
            }`}
          >
            Garagem Virtual ({progress.unlockedDrumIds.length}/{drums.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('rewards')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              tab === 'rewards' ? 'bg-[#D4AF37] text-[#08080A]' : 'text-zinc-300 hover:text-white'
            }`}
          >
            Conquistas & Desafios
          </button>
        </div>
      </div>

      {/* Player XP Banner */}
      <div className="rounded-xl border border-white/10 bg-[#111216] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">
            {progress.nickname} · Nível {levelInfo.level} ({levelInfo.title})
          </p>
          <p className="font-mono text-lg font-bold text-[#FDE68A] tabular-nums mt-0.5">
            {progress.xp.toLocaleString('pt-BR')} XP disponíveis para desbloqueios
          </p>
        </div>
        <div className="flex items-center gap-6 text-xs text-zinc-300 tabular-nums">
          <div>
            <span className="text-zinc-400 block">Pontos Virtuais</span>
            <span className="font-mono text-base font-bold text-white">
              {progress.virtualPoints.toLocaleString('pt-BR')}
            </span>
          </div>
          <div>
            <span className="text-zinc-400 block">Troféus</span>
            <span className="font-mono text-base font-bold text-white">
              {progress.unlockedBadges.length}/{BADGE_CATALOG.length}
            </span>
          </div>
        </div>
      </div>

      {availabilityNotice && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#17150E] p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-200">
          <span>{availabilityNotice}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateCatalog}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-semibold cursor-pointer"
            >
              Ir para o Catálogo
            </button>
            <button
              type="button"
              onClick={() => setAvailabilityNotice(null)}
              className="px-2.5 py-1.5 rounded-lg border border-white/15 text-xs text-zinc-300 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {tab === 'garage' ? (
        <div className="space-y-6">
          {/* Category Filter */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#D4AF37]/20 text-[#FDE68A] border-[#D4AF37]'
                    : 'bg-[#111216] text-zinc-300 border-white/10 hover:border-white/25'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDrums.map((drum) => {
              const unlocked = progress.unlockedDrumIds.includes(drum.id);
              const canUnlock = !unlocked && progress.xp >= drum.unlockCostXp;

              return (
                <article
                  key={drum.id}
                  className="rounded-xl border border-white/10 bg-[#111216] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className={!unlocked ? 'opacity-65 grayscale-[40%]' : ''}>
                      <DrumVisualCard
                        imageUrl={drum.imageUrl}
                        brand={drum.brand}
                        model={drum.model}
                        finishHex={drum.finishHex}
                      />
                    </div>
                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>{drum.category} · {drum.decade}</span>
                        <span className="font-semibold text-[#D4AF37]">{drum.rarity}</span>
                      </div>
                      <h2 className="font-display text-xl font-semibold text-white">
                        {drum.brand} {drum.model}
                      </h2>
                      <p className="text-xs text-zinc-400 line-clamp-2">{drum.shellMaterial}</p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDrum(drum)}
                      className="flex-1 py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white cursor-pointer"
                    >
                      Ficha Técnica
                    </button>
                    {unlocked ? (
                      <span className="px-3 py-2 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>Na Garagem</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canUnlock}
                        onClick={() => onUnlockDrum(drum)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed ${
                          canUnlock
                            ? 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A]'
                            : 'bg-[#0B0C10] border border-white/10 text-zinc-500'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{drum.unlockCostXp} XP</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Challenges */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">
              Desafios Diários e Semanais
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {challenges.map((ch) => {
                const currentVal = getChallengeProgressValue(ch);
                const pct = Math.min(100, Math.round((currentVal / ch.targetValue) * 100));
                const done = currentVal >= ch.targetValue;
                return (
                  <div
                    key={ch.id}
                    className="p-5 rounded-xl border border-white/10 bg-[#111216] space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#D4AF37] font-semibold uppercase tracking-wider">
                        Desafio {ch.period}
                      </span>
                      <span className="font-mono text-zinc-300 tabular-nums">
                        Recompensa: +{ch.rewardXp} XP
                      </span>
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-semibold text-white">{ch.title}</h3>
                      <p className="text-xs text-zinc-400 mt-0.5">{ch.description}</p>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-mono tabular-nums text-zinc-300">
                        <span>{done ? 'Concluído' : 'Em andamento'}</span>
                        <span>
                          {Math.min(currentVal, ch.targetValue)} / {ch.targetValue}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full ${done ? 'bg-emerald-400' : 'bg-[#D4AF37]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Badges & Trophies */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">
              Medalhas, Troféus e Conquistas
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {BADGE_CATALOG.map((badge) => {
                const unlocked = progress.unlockedBadges.includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`p-4 rounded-xl border ${
                      unlocked
                        ? 'bg-[#17150E] border-[#D4AF37]/45'
                        : 'bg-[#111216] border-white/10 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      {badge.tier === 'Platina' || badge.tier === 'Ouro' ? (
                        <Trophy className={`w-5 h-5 ${unlocked ? 'text-[#D4AF37]' : 'text-zinc-500'}`} />
                      ) : (
                        <Award className={`w-5 h-5 ${unlocked ? 'text-[#FDE68A]' : 'text-zinc-500'}`} />
                      )}
                      <span className="text-[11px] font-mono text-zinc-400">{badge.tier}</span>
                    </div>
                    <h3 className="font-semibold text-sm text-white">{badge.title}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{badge.description}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Authorized Admin Promotional Campaigns */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
              <h2 className="font-display text-2xl font-semibold text-white">
                Campanhas Promocionais Oficiais JM DRUMS ABC
              </h2>
            </div>

            {activeCampaigns.length === 0 ? (
              <div className="p-6 rounded-xl border border-white/10 bg-[#111216] text-sm text-zinc-400">
                Nenhuma campanha promocional ativa no momento. Cupons e premiações comerciais são divulgados exclusivamente após autorização da administração da JM DRUMS ABC.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {activeCampaigns.map((camp) => {
                  const eligible = levelInfo.level >= camp.minLevel;
                  return (
                    <div
                      key={camp.id}
                      className="p-5 rounded-xl border border-[#D4AF37]/40 bg-[#17150E] space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs text-zinc-300">
                        <span className="flex items-center gap-1.5 text-[#D4AF37] font-semibold">
                          <Tag className="w-3.5 h-3.5" />
                          <span>Campanha Oficial</span>
                        </span>
                        <span>Validade: {camp.validUntil}</span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-white">{camp.title}</h3>
                      <p className="text-sm text-zinc-300">{camp.description}</p>
                      <p className="text-xs text-zinc-400">Regras: {camp.rules}</p>
                      {camp.couponCode && (
                        <div className="p-3 rounded-lg bg-[#08080A] border border-white/10 flex items-center justify-between text-xs">
                          <span className="text-zinc-400">Código autorizado (Nível mín. {camp.minLevel})</span>
                          <span className="font-mono font-bold text-[#FDE68A]">
                            {eligible ? camp.couponCode : `Requer Nível ${camp.minLevel}`}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Drum Detail Modal */}
      {selectedDrum && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedDrum(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#111216] overflow-hidden my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <DrumVisualCard
              imageUrl={selectedDrum.imageUrl}
              brand={selectedDrum.brand}
              model={selectedDrum.model}
              finishHex={selectedDrum.finishHex}
              aspectClass="aspect-[16/9]"
            />
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
                <div>
                  <p className="text-xs text-[#D4AF37] font-semibold uppercase tracking-wider">
                    {selectedDrum.category} · Raridade {selectedDrum.rarity} · {selectedDrum.decade}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                    {selectedDrum.brand} {selectedDrum.model}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDrum(null)}
                  className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-zinc-300 hover:text-white cursor-pointer"
                >
                  Fechar
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="p-3.5 rounded-lg bg-[#0B0C10] border border-white/10">
                  <p className="text-xs text-zinc-400">Material dos Cascos</p>
                  <p className="text-zinc-200 mt-1">{selectedDrum.shellMaterial}</p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#0B0C10] border border-white/10">
                  <p className="text-xs text-zinc-400">Acabamento</p>
                  <p className="text-zinc-200 mt-1">{selectedDrum.finish}</p>
                </div>
              </div>

              <div className="space-y-2 text-sm text-zinc-300">
                <p>
                  <strong className="text-white">Construção:</strong> {selectedDrum.constructionFeatures}
                </p>
                <p>
                  <strong className="text-white">Características Sonoras:</strong> {selectedDrum.soundProfile}
                </p>
                <p>
                  <strong className="text-white">História:</strong> {selectedDrum.history}
                </p>
              </div>

              <div className="pt-3 border-t border-white/10 grid sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleCheckAvailability(selectedDrum)}
                  className="py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Consulte disponibilidade</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const wa = buildWhatsappUrl(
                      config,
                      `Olá ${config.storeName}! Gostaria de negociar diretamente a bateria ${selectedDrum.brand} ${selectedDrum.model}.`
                    );
                    if (wa) window.open(wa, '_blank', 'noopener,noreferrer');
                    else handleCheckAvailability(selectedDrum);
                  }}
                  className="py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs sm:text-sm cursor-pointer"
                >
                  Negocie com a JM DRUMS ABC
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
