import React from 'react';
import { Check, Lock, Sparkles, Trophy } from 'lucide-react';
import {
  LEGEND_RANKS,
  STAGE_SCENARIOS,
  getLegendRankForXp,
  getNextLegendRank,
  isStageUnlocked,
} from '../data/progressionData';
import { PlayerProgress, StageScenarioId, StoreConfig } from '../types/game';
import { sanitizeImageOrLinkUrl } from '../utils/securityAndStorage';

interface LegendAndStagesViewProps {
  progress: PlayerProgress;
  config: StoreConfig;
  onSelectStage: (stageId: StageScenarioId) => void;
}

export const LegendAndStagesView: React.FC<LegendAndStagesViewProps> = ({
  progress,
  config,
  onSelectStage,
}) => {
  const currentRank = getLegendRankForXp(progress.xp);
  const nextRank = getNextLegendRank(progress.xp);

  const pctToNext = nextRank
    ? Math.min(
        100,
        Math.round(((progress.xp - currentRank.minXp) / Math.max(1, nextRank.minXp - currentRank.minXp)) * 100)
      )
    : 100;

  return (
    <div className="space-y-10 pb-16">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
          Modo Lenda do Baterista & Cenários de Palco
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Evolua pelas 10 classificações oficiais e desbloqueie novos ambientes de apresentação para tocar.
        </p>
      </div>

      {/* Current Legend Rank Summary */}
      <section className="rounded-2xl border border-[#D4AF37]/40 bg-[#14120B] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
            Classificação Atual · {currentRank.index + 1} de {LEGEND_RANKS.length}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
            {currentRank.title}
          </h2>
          <p className="text-sm text-zinc-300">
            {currentRank.unlocksText}
          </p>
        </div>

        <div className="w-full lg:w-80 space-y-2">
          <div className="flex justify-between text-xs font-mono tabular-nums text-zinc-300">
            <span>{progress.xp.toLocaleString('pt-BR')} XP</span>
            <span>
              {nextRank ? `Próximo: ${nextRank.title} (${nextRank.minXp.toLocaleString('pt-BR')} XP)` : 'Título Máximo Alcançado'}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#B45309] via-[#D4AF37] to-[#FDE68A]"
              style={{ width: `${pctToNext}%` }}
            />
          </div>
        </div>
      </section>

      {/* 8 Unlockable Stage Scenarios */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">
            Cenários Desbloqueáveis (Palco Ativo)
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            O cenário selecionado é aplicado automaticamente na Bateria Livre e no Desafio Rítmico.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STAGE_SCENARIOS.map((stage) => {
            const unlocked = isStageUnlocked(stage, progress.xp);
            const active = progress.activeStageId === stage.id;
            const reqRank = LEGEND_RANKS[stage.requiredRankIndex];
            const showroomImg = stage.useAdminShowroomPhoto
              ? sanitizeImageOrLinkUrl(config.showroomBannerUrl) || stage.defaultImageUrl
              : stage.defaultImageUrl;

            return (
              <div
                key={stage.id}
                className={`rounded-xl border overflow-hidden flex flex-col justify-between transition-colors ${
                  active
                    ? 'border-[#D4AF37] bg-[#17150E]'
                    : unlocked
                    ? 'border-white/15 bg-[#111216]'
                    : 'border-white/5 bg-[#0C0D11] opacity-70'
                }`}
              >
                <div>
                  <div
                    className="h-32 relative flex items-end p-3 overflow-hidden"
                    style={{
                      background: `radial-gradient(ellipse 80% 70% at 50% 0%, ${stage.ambientColor}, #08080A 90%)`,
                    }}
                  >
                    {showroomImg && (
                      <img
                        src={showroomImg}
                        alt={stage.name}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-55"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#08080A] via-[#08080A]/40 to-transparent" />
                    <div className="relative z-10 flex items-center justify-between w-full">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: stage.spotlightColor }}
                      />
                      {!unlocked && (
                        <span className="text-[11px] font-mono text-zinc-300 bg-black/75 px-2 py-0.5 rounded">
                          {reqRank?.title}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-4 space-y-1.5">
                    <h3 className="font-display text-lg font-semibold text-white">
                      {stage.name}
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {stage.description}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4">
                  {active ? (
                    <div className="w-full py-2 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-semibold flex items-center justify-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      <span>Palco Selecionado</span>
                    </div>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectStage(stage.id)}
                      className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-medium cursor-pointer"
                    >
                      Equipar Cenário
                    </button>
                  ) : (
                    <div className="w-full py-2 rounded-lg border border-white/10 text-zinc-500 text-xs flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Requer {reqRank?.minXp.toLocaleString('pt-BR')} XP</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10-Step Progression Ladder */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#D4AF37]" />
          <h2 className="font-display text-2xl font-semibold text-white">
            Trajetória das 10 Classificações
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {LEGEND_RANKS.map((rank) => {
            const reached = progress.xp >= rank.minXp;
            const isCurrent = currentRank.index === rank.index;
            return (
              <div
                key={rank.index}
                className={`p-4 rounded-xl border flex items-start justify-between gap-4 ${
                  isCurrent
                    ? 'border-[#D4AF37] bg-[#19160D]'
                    : reached
                    ? 'border-emerald-500/30 bg-[#0F1412]'
                    : 'border-white/10 bg-[#111216] opacity-70'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#D4AF37] tabular-nums">
                      {String(rank.index + 1).padStart(2, '0')}.
                    </span>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {rank.title}
                    </h3>
                  </div>
                  <p className="text-xs text-zinc-400">{rank.unlocksText}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-xs text-zinc-300 tabular-nums block">
                    {rank.minXp.toLocaleString('pt-BR')} XP
                  </span>
                  <span className={`text-[11px] font-semibold mt-1 inline-flex items-center gap-1 ${
                    isCurrent ? 'text-[#FDE68A]' : reached ? 'text-emerald-400' : 'text-zinc-500'
                  }`}>
                    {isCurrent ? (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>Atual</span>
                      </>
                    ) : reached ? (
                      'Conquistado'
                    ) : (
                      'Bloqueado'
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
