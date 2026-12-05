import React, { useMemo, useRef, useState } from 'react';
import { Award, Calendar, Download, Play, Share2, ShieldCheck, Trophy } from 'lucide-react';
import { DIFFICULTY_CONFIG } from '../data/rhythmTracks';
import { Championship, PlayerProgress, RankingEntry, StoreConfig } from '../types/game';
import { buildWhatsappUrl } from '../utils/securityAndStorage';

interface ChampionshipViewProps {
  championships: Championship[];
  rankings: RankingEntry[];
  progress: PlayerProgress;
  config: StoreConfig;
  serverAvailable: boolean;
  onRetryConnection: () => void;
  onJoinChampionship: (champ: Championship) => void;
}

export const ChampionshipView: React.FC<ChampionshipViewProps> = ({
  championships,
  rankings,
  progress,
  config,
  serverAvailable,
  onRetryConnection,
  onJoinChampionship,
}) => {
  const activeList = useMemo(() => championships.filter((c) => c.active), [championships]);
  const [selectedId, setSelectedId] = useState<string>(activeList[0]?.id || championships[0]?.id || '');
  const certCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const selectedChamp = useMemo(
    () => championships.find((c) => c.id === selectedId) || activeList[0] || championships[0],
    [activeList, championships, selectedId]
  );

  const champRankings = useMemo(() => {
    if (!selectedChamp) return [];
    return rankings
      .filter((r) => r.championshipId === selectedChamp.id)
      .sort((a, b) => b.score - a.score);
  }, [rankings, selectedChamp]);

  const myBestEntry = useMemo(
    () => champRankings.find((r) => r.nickname === progress.nickname),
    [champRankings, progress.nickname]
  );

  const myPosition = myBestEntry ? champRankings.findIndex((r) => r.id === myBestEntry.id) + 1 : null;

  const generateCertificatePng = () => {
    if (!selectedChamp) return;
    const canvas = certCanvasRef.current || document.createElement('canvas');
    canvas.width = 1120;
    canvas.height = 760;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Obsidian & Gold Certificate Canvas
    ctx.fillStyle = '#08080A';
    ctx.fillRect(0, 0, 1120, 760);

    const glow = ctx.createRadialGradient(560, 120, 40, 560, 180, 520);
    glow.addColorStop(0, 'rgba(212, 175, 55, 0.2)');
    glow.addColorStop(1, 'rgba(8, 8, 10, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1120, 760);

    // Double ornamental frame
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, 1056, 696);
    ctx.strokeStyle = 'rgba(212, 215, 222, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(46, 46, 1028, 668);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#D4AF37';
    ctx.font = '700 24px Oswald, sans-serif';
    ctx.fillText(config.storeName || 'JM DRUMS ABC', 560, 108);

    ctx.fillStyle = '#F4F4F6';
    ctx.font = '700 46px Oswald, sans-serif';
    ctx.fillText('CERTIFICADO DIGITAL DE CAMPEONATO', 560, 172);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Certificamos a participação oficial no torneio', 560, 232);

    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 30px Oswald, sans-serif';
    ctx.fillText(selectedChamp.title.toUpperCase(), 560, 278);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 56px Oswald, sans-serif';
    ctx.fillText(progress.nickname.toUpperCase(), 560, 382);

    const scoreTxt = myBestEntry
      ? `${myBestEntry.score.toLocaleString('pt-BR')} pontos · ${myBestEntry.accuracy}% precisão · ${myPosition}º lugar`
      : `Recorde pessoal: ${progress.bestRhythmScore.toLocaleString('pt-BR')} pontos`;

    ctx.fillStyle = '#E4E4E7';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(scoreTxt, 560, 456);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `Período: ${selectedChamp.startDate} a ${selectedChamp.endDate} · Estilo ${selectedChamp.style} (${DIFFICULTY_CONFIG[selectedChamp.difficulty].label})`,
      560,
      534
    );

    ctx.fillStyle = '#D4AF37';
    ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`JM DRUMS CHALLENGE · ${config.instagramHandle}`, 560, 646);

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `certificado-jm-drums-${progress.nickname.toLowerCase().replace(/\s+/g, '-')}.png`;
    link.click();
  };

  const handleShareWhatsapp = () => {
    if (!selectedChamp) return;
    const msg = `Participei do ${selectedChamp.title} no JM DRUMS CHALLENGE (${config.storeName})! ${
      myBestEntry
        ? `Minha pontuação: ${myBestEntry.score.toLocaleString('pt-BR')} pts (${myBestEntry.accuracy}% precisão).`
        : ''
    } ${config.slogan}`;
    const url = buildWhatsappUrl(config, msg);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleShareInstagram = async () => {
    if (!selectedChamp) return;
    generateCertificatePng();
    const txt = `Certificado gerado! Marque ${config.instagramHandle} nos Stories com seu certificado do ${selectedChamp.title}.`;
    try {
      await navigator.clipboard.writeText(
        `Participei do ${selectedChamp.title} no JM DRUMS CHALLENGE (${config.instagramHandle})!`
      );
    } catch {
      // Ignore clipboard failure
    }
    setShareNote(txt);
    window.setTimeout(() => setShareNote(null), 5000);
  };

  return (
    <div className="space-y-8 pb-14">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
          Campeonato JM DRUMS ABC
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Torneios oficiais com regulamento, ranking exclusivo e certificado digital oficial.
        </p>
      </div>

      {championships.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111216] p-8 text-center text-sm text-zinc-400">
          Nenhum campeonato configurado no momento. Novos torneios são criados pelo administrador no Painel Administrativo.
        </div>
      ) : (
        <>
          {championships.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {championships.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    selectedChamp?.id === c.id
                      ? 'bg-[#D4AF37] text-[#08080A] border-[#D4AF37]'
                      : 'bg-[#111216] text-zinc-300 border-white/10'
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </div>
          )}

          {selectedChamp && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Tournament Info */}
              <div className="lg:col-span-7 rounded-2xl border border-[#D4AF37]/40 bg-[#111216] p-6 sm:p-8 space-y-6">
                <div className="space-y-2 border-b border-white/10 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#D4AF37] font-semibold">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-4 h-4" />
                      <span>{selectedChamp.startDate} até {selectedChamp.endDate}</span>
                    </span>
                    <span>
                      {selectedChamp.style} · {DIFFICULTY_CONFIG[selectedChamp.difficulty].label}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    {selectedChamp.title}
                  </h2>
                  <p className="text-sm text-zinc-300">{selectedChamp.description}</p>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10">
                    <p className="text-xs uppercase tracking-wider text-zinc-400 mb-1">Regulamento</p>
                    <p className="text-zinc-200 leading-relaxed">{selectedChamp.rules}</p>
                  </div>

                  {selectedChamp.prizeAuthorized && (
                    <div className="p-4 rounded-xl bg-[#17150E] border border-[#D4AF37]/35 flex items-start gap-3">
                      <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs uppercase tracking-wider text-[#D4AF37] font-semibold">
                          Premiação Autorizada pela Administração
                        </p>
                        <p className="text-zinc-200 mt-1">{selectedChamp.prizeDescription}</p>
                      </div>
                    </div>
                  )}
                </div>

                {shareNote && (
                  <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200">
                    {shareNote}
                  </div>
                )}

                {!serverAvailable && (
                  <div className="p-3.5 rounded-xl bg-amber-950/45 border border-amber-500/35 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Campeonatos oficiais exigem conexão validada com o servidor para registrar pontuações oficiais.
                    </span>
                    <button
                      type="button"
                      onClick={onRetryConnection}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-100 font-medium cursor-pointer"
                    >
                      Reconectar
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    disabled={!selectedChamp.active || !serverAvailable}
                    onClick={() => onJoinChampionship(selectedChamp)}
                    className="flex-1 min-w-[200px] py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-[#08080A] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {!serverAvailable
                        ? 'Requer Servidor Online'
                        : selectedChamp.active
                          ? 'Jogar Rodada Oficial'
                          : 'Torneio Encerrado'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={generateCertificatePng}
                    className="py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#D4AF37]" />
                    <span>Certificado Digital</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={handleShareWhatsapp}
                    className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Compartilhar no WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareInstagram}
                    className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Baixar para Instagram ({config.instagramHandle})</span>
                  </button>
                </div>
              </div>

              {/* Exclusive Tournament Ranking */}
              <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#111216] overflow-hidden">
                <div className="p-4 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[#D4AF37]" />
                    <h3 className="font-display text-lg font-semibold text-white">
                      Ranking Exclusivo do Torneio
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-zinc-400 tabular-nums">
                    {champRankings.length} inscritos
                  </span>
                </div>

                {champRankings.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-400">
                    Nenhuma pontuação oficial registrada neste campeonato ainda. Clique em "Jogar Rodada Oficial" para liderar o placar.
                  </div>
                ) : (
                  <div className="divide-y divide-white/5 text-xs tabular-nums">
                    {champRankings.map((entry, idx) => (
                      <div key={entry.id} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-zinc-400 w-6">{idx + 1}º</span>
                          <div className="truncate">
                            <p className="font-semibold text-white truncate">{entry.nickname}</p>
                            <p className="text-[11px] text-zinc-400">{entry.accuracy}% precisão</p>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-[#FDE68A]">
                          {entry.score.toLocaleString('pt-BR')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
      <canvas ref={certCanvasRef} className="hidden" />
    </div>
  );
};
