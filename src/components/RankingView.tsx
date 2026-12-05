import React, { useMemo, useRef, useState } from 'react';
import { Download, Share2, Trophy, Copy, Check } from 'lucide-react';
import { PlayerProgress, RankingEntry, StoreConfig } from '../types/game';
import { calculateLevelFromXp } from '../utils/securityAndStorage';

interface RankingViewProps {
  rankings: RankingEntry[];
  progress: PlayerProgress;
  config: StoreConfig;
  serverAvailable: boolean;
  onRetryConnection?: () => void;
}

type PeriodFilter = 'Diário' | 'Semanal' | 'Mensal' | 'Geral';

export const RankingView: React.FC<RankingViewProps> = ({
  rankings,
  progress,
  config,
  serverAvailable,
  onRetryConnection,
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('Geral');
  const [modeFilter, setModeFilter] = useState<'Todos' | RankingEntry['mode']>('Todos');
  const [copiedText, setCopiedText] = useState(false);
  const shareCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const levelInfo = calculateLevelFromXp(progress.xp);

  const filteredRankings = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    return rankings.filter((entry) => {
      if (modeFilter !== 'Todos' && entry.mode !== modeFilter) return false;
      if (period === 'Geral') return true;
      const ts = Date.parse(entry.createdAt);
      if (Number.isNaN(ts)) return true;
      const diff = now - ts;
      if (period === 'Diário') return diff <= dayMs;
      if (period === 'Semanal') return diff <= 7 * dayMs;
      if (period === 'Mensal') return diff <= 30 * dayMs;
      return true;
    });
  }, [modeFilter, period, rankings]);

  const generateShareCardDataUrl = (): string => {
    const canvas = shareCanvasRef.current || document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // Dark Stage Background
    const bgGrad = ctx.createLinearGradient(0, 0, 960, 540);
    bgGrad.addColorStop(0, '#08080A');
    bgGrad.addColorStop(0.5, '#121319');
    bgGrad.addColorStop(1, '#08080A');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 960, 540);

    // Stage Gold Spotlight Glow
    const rad = ctx.createRadialGradient(480, 60, 20, 480, 120, 460);
    rad.addColorStop(0, 'rgba(212, 175, 55, 0.25)');
    rad.addColorStop(1, 'rgba(212, 175, 55, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 960, 540);

    // Border Frame
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 912, 492);

    // Brand Header
    ctx.fillStyle = '#D4AF37';
    ctx.font = '700 22px Oswald, sans-serif';
    ctx.fillText(config.storeName || 'JM DRUMS ABC', 56, 76);

    ctx.fillStyle = '#E4E4E7';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('JM DRUMS CHALLENGE · CARTÃO OFICIAL DE PONTUAÇÃO', 56, 106);

    // Player Name
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 54px Oswald, sans-serif';
    ctx.fillText(progress.nickname.toUpperCase(), 56, 196);

    ctx.fillStyle = '#FDE68A';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Nível ${levelInfo.level} · ${levelInfo.title}`, 56, 234);

    // Metrics Cards
    const metrics = [
      { label: 'RECORDE RÍTMICO', value: progress.bestRhythmScore.toLocaleString('pt-BR') },
      { label: 'COMBO MÁXIMO', value: `${progress.bestCombo}x` },
      { label: 'EXPERIÊNCIA', value: `${progress.xp} XP` },
      { label: 'BATERIAS', value: `${progress.unlockedDrumIds.length} Kits` },
    ];

    metrics.forEach((m, i) => {
      const x = 56 + i * 218;
      const y = 285;
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(x, y, 200, 120);
      ctx.strokeStyle = 'rgba(212,175,55,0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 200, 120);

      ctx.fillStyle = '#A1A1AA';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(m.label, x + 18, y + 36);

      ctx.fillStyle = i === 0 ? '#FDE68A' : '#FFFFFF';
      ctx.font = '700 32px "JetBrains Mono", monospace';
      ctx.fillText(m.value, x + 18, y + 84);
    });

    // Footer Slogan
    ctx.fillStyle = '#D4AF37';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${config.slogan} · Instagram: ${config.instagramHandle}`, 56, 474);

    return canvas.toDataURL('image/png');
  };

  const handleDownloadCard = () => {
    const dataUrl = generateShareCardDataUrl();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `jm-drums-challenge-${progress.nickname.toLowerCase().replace(/\s+/g, '-')}.png`;
    link.click();
  };

  const handleShareText = async () => {
    const summary = `Alcancei ${progress.bestRhythmScore.toLocaleString('pt-BR')} pontos e combo máximo de ${progress.bestCombo}x no JM DRUMS CHALLENGE (${config.storeName} · ${config.instagramHandle})! ${config.slogan}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'JM DRUMS CHALLENGE',
          text: summary,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 2400);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-8 pb-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            Ranking de Bateristas
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {serverAvailable
              ? 'Classificações oficiais por período com validação no servidor.'
              : 'Exibindo pontuações de prática local (offline). Conecte-se ao servidor para o placar oficial.'}
          </p>
          {!serverAvailable && onRetryConnection && (
            <button
              type="button"
              onClick={onRetryConnection}
              className="mt-2 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 cursor-pointer"
            >
              Tentar conectar ao ranking oficial
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#14151A] rounded-lg border border-white/10">
          {(['Diário', 'Semanal', 'Mensal', 'Geral'] as PeriodFilter[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                period === p ? 'bg-[#D4AF37] text-[#08080A]' : 'text-zinc-300 hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Leaderboard Table */}
        <div className="lg:col-span-8 rounded-xl border border-white/10 bg-[#111216] overflow-hidden">
          <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#D4AF37]" />
              <h2 className="font-display text-lg font-semibold text-white">
                Placar {period}
              </h2>
            </div>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'Todos' | RankingEntry['mode'])}
              aria-label="Filtrar modo do ranking"
              className="bg-[#0B0C10] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="Todos">Todos os Modos</option>
              <option value="Desafio Rítmico">Desafio Rítmico</option>
              <option value="Campeonato">Campeonato</option>
              <option value="Adivinhe a Bateria">Adivinhe a Bateria</option>
              <option value="Quiz do Baterista">Quiz do Baterista</option>
            </select>
          </div>

          {filteredRankings.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-400">
              Nenhuma pontuação registrada neste período ainda. Jogue uma partida no Desafio Rítmico, Campeonato, Quiz ou Adivinhe a Bateria para inaugurar o placar!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0B0C10] text-xs uppercase text-zinc-400 border-b border-white/10">
                  <tr>
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Baterista</th>
                    <th className="py-3 px-4">Modo / Estilo</th>
                    <th className="py-3 px-4 text-right">Precisão</th>
                    <th className="py-3 px-4 text-right">Pontos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 tabular-nums">
                  {filteredRankings.map((entry, idx) => (
                    <tr key={entry.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-mono text-xs text-zinc-400">
                        {idx + 1}º
                      </td>
                      <td className="py-3 px-4 font-semibold text-white">
                        {entry.nickname}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-400">
                        <span>{entry.detail}</span>
                        {typeof entry.stars === 'number' && entry.stars > 0 && (
                          <span className="ml-2 text-[#D4AF37] font-mono">★ {entry.stars}/5</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-emerald-400">
                        {entry.accuracy}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#FDE68A]">
                        {entry.score.toLocaleString('pt-BR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Visual Share Card Generator */}
        <div className="lg:col-span-4 rounded-xl border border-[#D4AF37]/35 bg-[#111216] p-5 space-y-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#D4AF37] font-semibold">
              Cartão de Compartilhamento
            </p>
            <h2 className="font-display text-xl font-semibold text-white mt-0.5">
              Seu Desempenho Oficial
            </h2>
          </div>

          <div className="rounded-xl border border-[#D4AF37]/40 bg-[#08080A] p-4 space-y-3">
            <div className="flex items-center justify-between text-[11px] text-[#D4AF37] font-semibold">
              <span>{config.storeName}</span>
              <span>{config.instagramHandle}</span>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-white truncate">
                {progress.nickname}
              </p>
              <p className="text-xs text-zinc-400">
                Nível {levelInfo.level} · {levelInfo.title}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10 font-mono tabular-nums">
              <div>
                <span className="text-[10px] text-zinc-400 block">Recorde Rítmico</span>
                <span className="text-base font-bold text-[#FDE68A]">
                  {progress.bestRhythmScore.toLocaleString('pt-BR')}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-zinc-400 block">Combo Máximo</span>
                <span className="text-base font-bold text-white">{progress.bestCombo}x</span>
              </div>
            </div>
          </div>

          <canvas ref={shareCanvasRef} className="hidden" />

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleDownloadCard}
              className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Baixar Cartão PNG</span>
            </button>
            <button
              type="button"
              onClick={handleShareText}
              className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedText ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              <span>{copiedText ? 'Resumo Copiado!' : 'Compartilhar Resultado'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareText}
              className="w-full py-2 px-3 rounded-lg text-xs text-zinc-400 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copiar texto para Instagram / WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
