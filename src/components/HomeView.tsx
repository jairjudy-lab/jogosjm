import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  Drum,
  Flame,
  HelpCircle,
  Music,
  Play,
  ShoppingBag,
  Sparkles,
  Trophy,
  Edit3,
  Check,
} from 'lucide-react';
import { AppView, PlayerProgress, StoreConfig } from '../types/game';
import { calculateLevelFromXp } from '../utils/securityAndStorage';

interface HomeViewProps {
  config: StoreConfig;
  progress: PlayerProgress;
  onUpdateNickname: (nick: string) => void;
  onNavigate: (view: AppView) => void;
  onReplayIntro: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  config,
  progress,
  onUpdateNickname,
  onNavigate,
  onReplayIntro,
}) => {
  const [editingNick, setEditingNick] = useState(false);
  const [nickDraft, setNickDraft] = useState(progress.nickname);
  const levelInfo = calculateLevelFromXp(progress.xp);

  const commitNickname = () => {
    const clean = nickDraft.trim().slice(0, 28);
    if (clean.length >= 2) {
      onUpdateNickname(clean);
    } else {
      setNickDraft(progress.nickname);
    }
    setEditingNick(false);
  };

  const menuModes: {
    view: AppView;
    title: string;
    subtitle: string;
    cta: string;
    icon: React.ReactNode;
    accent?: boolean;
  }[] = [
    {
      view: 'rhythm',
      title: 'Jogar Agora',
      subtitle: 'Entre direto no palco com notas sincronizadas, estrelas, treinamento e batalha virtual.',
      cta: 'Iniciar Desafio',
      icon: <Play className="w-5 h-5" />,
      accent: true,
    },
    {
      view: 'free-drums',
      title: 'Bateria Livre',
      subtitle: 'Kit acústico virtual com baquetas animadas, sensibilidade dinâmica, mixer e suporte MIDI.',
      cta: 'Tocar Bateria',
      icon: <Drum className="w-5 h-5" />,
    },
    {
      view: 'rhythm',
      title: 'Desafio Rítmico',
      subtitle: 'Rock, Metal, Blues, Jazz, Funk, Samba e Pop com plateia reativa, viradas e metrônomo.',
      cta: 'Escolher Estilo',
      icon: <Music className="w-5 h-5" />,
    },
    {
      view: 'legend',
      title: 'Modo Lenda & Cenários',
      subtitle: 'Evolua de Aprendiz a Lenda JM Drums e desbloqueie 8 cenários de apresentação.',
      cta: 'Ver Progressão',
      icon: <Flame className="w-5 h-5" />,
    },
    {
      view: 'championship',
      title: 'Campeonato JM DRUMS ABC',
      subtitle: 'Torneios oficiais com regulamento, ranking exclusivo e certificado digital.',
      cta: 'Acessar Torneio',
      icon: <Trophy className="w-5 h-5" />,
    },
    {
      view: 'guess',
      title: 'Adivinhe a Bateria',
      subtitle: 'Identifique marcas, décadas, madeiras e acabamentos por fotos reais.',
      cta: 'Testar Olhar',
      icon: <HelpCircle className="w-5 h-5" />,
    },
    {
      view: 'quiz',
      title: 'Quiz do Baterista',
      subtitle: '10 categorias técnicas: afinação, pratos, peles, história e grandes bateristas.',
      cta: 'Responder Quiz',
      icon: <BookOpen className="w-5 h-5" />,
    },
    {
      view: 'collection',
      title: 'Minha Coleção',
      subtitle: 'Garagem virtual com fichas técnicas, raridades, medalhas e desafios ativos.',
      cta: 'Abrir Garagem',
      icon: <Award className="w-5 h-5" />,
    },
    {
      view: 'ranking',
      title: 'Ranking',
      subtitle: 'Placar diário, semanal, mensal e geral com cartão oficial compartilhável.',
      cta: 'Ver Classificação',
      icon: <Trophy className="w-5 h-5" />,
    },
    {
      view: 'catalog',
      title: 'Catálogo JM DRUMS ABC',
      subtitle: 'Integrado a jmdrumsdd.netlify.app com baterias, caixas, pratos, ferragens e raridades.',
      cta: 'Explorar Catálogo',
      icon: <ShoppingBag className="w-5 h-5" />,
    },
    {
      view: 'showroom',
      title: 'Conheça Nosso Showroom',
      subtitle: 'Visite o espaço JM DRUMS ABC no Grande ABC e agende um teste presencial.',
      cta: 'Ver Showroom',
      icon: <Compass className="w-5 h-5" />,
    },
  ];

  return (
    <div className="space-y-12 pb-16">
      {/* Stage Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0D0E12]">
        <div className="grid lg:grid-cols-12 items-stretch">
          {/* Left Stage Visual */}
          <div className="lg:col-span-7 relative min-h-[300px] sm:min-h-[380px] lg:min-h-[440px]">
            <img
              src="/src/assets/images/hero_rock_stage_drums_1796414192754.jpg"
              alt="Palco JM DRUMS CHALLENGE com bateria acústica iluminada"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#08080A]/90 via-[#08080A]/45 to-transparent lg:bg-gradient-to-t lg:from-[#08080A]/85 lg:via-[#08080A]/25 lg:to-transparent" />
            <div className="absolute bottom-6 left-6 right-6">
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#D4AF37] mb-2">
                {config.storeName} · Experiência Interativa Oficial
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.02] text-balance">
                JM DRUMS CHALLENGE
              </h1>
              <p className="mt-3 text-base sm:text-lg text-zinc-200 max-w-xl">
                {config.slogan}
              </p>
            </div>
          </div>

          {/* Right Action & Player Profile Panel */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between bg-[#111217] border-t lg:border-t-0 lg:border-l border-white/10">
            <div className="space-y-6">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-zinc-400">Perfil do Baterista</p>
                <div className="mt-2 flex items-center gap-2">
                  {editingNick ? (
                    <div className="flex items-center gap-2 w-full">
                      <input
                        type="text"
                        value={nickDraft}
                        onChange={(e) => setNickDraft(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && commitNickname()}
                        maxLength={28}
                        aria-label="Apelido do jogador"
                        className="flex-1 bg-[#08080A] border border-[#D4AF37]/50 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={commitNickname}
                        className="p-2 rounded-lg bg-[#D4AF37] text-[#08080A] hover:bg-[#E5C158] cursor-pointer"
                        aria-label="Salvar apelido"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <h2 className="font-display text-2xl font-semibold text-white truncate">
                        {progress.nickname}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setNickDraft(progress.nickname);
                          setEditingNick(true);
                        }}
                        className="p-1.5 text-zinc-400 hover:text-[#D4AF37] rounded-md transition-colors cursor-pointer"
                        title="Alterar apelido"
                        aria-label="Alterar apelido"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  Nível {levelInfo.level} · {levelInfo.title}
                </p>
              </div>

              {/* XP Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-zinc-400 tabular-nums">
                  <span>Experiência</span>
                  <span className="font-mono text-[#FDE68A]">
                    {progress.xp} XP ({levelInfo.currentLevelXp}/{levelInfo.nextLevelXp})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#B45309] via-[#D4AF37] to-[#FDE68A] transition-all duration-300"
                    style={{ width: `${levelInfo.percent}%` }}
                  />
                </div>
              </div>

              {/* Tabular Career Metrics */}
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10">
                <div>
                  <p className="text-[11px] text-zinc-400">Recorde</p>
                  <p className="font-mono text-lg font-bold text-white tabular-nums">
                    {progress.bestRhythmScore.toLocaleString('pt-BR')}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Baterias</p>
                  <p className="font-mono text-lg font-bold text-[#FDE68A] tabular-nums">
                    {progress.unlockedDrumIds.length}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Conquistas</p>
                  <p className="font-mono text-lg font-bold text-white tabular-nums">
                    {progress.unlockedBadges.length}
                  </p>
                </div>
              </div>
            </div>

            {/* Primary Stage Actions */}
            <div className="mt-8 space-y-3">
              <button
                type="button"
                onClick={() => onNavigate('rhythm')}
                className="w-full py-3.5 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Jogar Agora — Desafio Rítmico</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('free-drums')}
                className="w-full py-3 px-5 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/15 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Drum className="w-4 h-4 text-[#D4AF37]" />
                <span>Abrir Bateria Livre (8 Peças)</span>
              </button>
              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => onNavigate('legend')}
                  className="text-[#D4AF37] hover:text-[#FDE68A] font-medium cursor-pointer"
                >
                  Ver Modo Lenda & Cenários →
                </button>
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Rever Abertura</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Command Grid */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              Menu Principal
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Selecione um modo de jogo, pratique na bateria virtual ou explore o acervo da JM DRUMS ABC.
            </p>
          </div>
          <p className="text-xs text-zinc-400">
            Salvamento local automático · Sem necessidade de cadastro
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {menuModes.map((mode, idx) => (
            <button
              key={`${mode.title}-${idx}`}
              type="button"
              onClick={() => onNavigate(mode.view)}
              className={`group text-left p-6 rounded-xl border transition-all duration-150 flex flex-col justify-between min-h-[172px] cursor-pointer ${
                mode.accent
                  ? 'bg-[#17150E] border-[#D4AF37]/45 hover:border-[#D4AF37]'
                  : 'bg-[#111216] border-white/10 hover:border-[#D4AF37]/50 hover:bg-[#15171D]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <span
                    className={`p-2.5 rounded-lg ${
                      mode.accent
                        ? 'bg-[#D4AF37] text-[#08080A]'
                        : 'bg-white/5 text-[#D4AF37] group-hover:bg-[#D4AF37]/15'
                    }`}
                  >
                    {mode.icon}
                  </span>
                  <span className="text-xs font-mono text-zinc-500 tabular-nums">
                    0{idx + 1}
                  </span>
                </div>
                <h3 className="font-display text-xl font-semibold text-white group-hover:text-[#FDE68A] transition-colors">
                  {mode.title}
                </h3>
                <p className="mt-1.5 text-sm text-zinc-400 leading-relaxed">
                  {mode.subtitle}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-semibold text-[#D4AF37]">
                <span>{mode.cta}</span>
                <span aria-hidden="true" className="group-hover:translate-x-1 transition-transform">
                  →
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
