import React, { useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, RotateCcw, XCircle } from 'lucide-react';
import { GuessQuestion } from '../types/game';
import { DrumVisualCard } from './BrandLogo';

interface GuessDrumViewProps {
  questions: GuessQuestion[];
  onRecordResult: (correct: boolean, scoreGained: number, xpGained: number) => void;
  onSubmitRanking: (score: number, accuracy: number) => void;
}

export const GuessDrumView: React.FC<GuessDrumViewProps> = ({
  questions,
  onRecordResult,
  onSubmitRanking,
}) => {
  const [difficultyFilter, setDifficultyFilter] = useState<'Todas' | 'Fácil' | 'Médio' | 'Difícil'>('Todas');
  const [idx, setIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);

  const deck = useMemo(() => {
    const filtered =
      difficultyFilter === 'Todas'
        ? questions
        : questions.filter((q) => q.difficulty === difficultyFilter);
    return filtered.length > 0 ? filtered : questions;
  }, [difficultyFilter, questions]);

  const current = deck[idx];

  const handleSelectOption = (optIdx: number) => {
    if (selectedOpt !== null || !current) return;
    setSelectedOpt(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    const nextStreak = isCorrect ? streak + 1 : 0;
    const pts = isCorrect ? 200 + streak * 50 : 0;
    const xp = isCorrect ? 45 : 10;

    if (isCorrect) {
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
    }
    setStreak(nextStreak);
    onRecordResult(isCorrect, pts, xp);
  };

  const handleNext = () => {
    if (idx + 1 >= deck.length) {
      const accuracy = Math.round((correctCount / deck.length) * 100);
      onSubmitRanking(score, accuracy);
      setFinished(true);
    } else {
      setIdx((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  const handleRestart = (newFilter?: typeof difficultyFilter) => {
    if (newFilter) setDifficultyFilter(newFilter);
    setIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setFinished(false);
  };

  if (!current) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#111216] p-8 text-center text-zinc-400">
        Nenhuma pergunta cadastrada para este modo.
      </div>
    );
  }

  if (finished) {
    const accuracy = Math.round((correctCount / deck.length) * 100);
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#111216] p-8 text-center space-y-6">
          <HelpCircle className="w-10 h-10 text-[#D4AF37] mx-auto" />
          <div>
            <h1 className="font-display text-3xl font-bold text-white">
              Desafio Concluído!
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Você identificou {correctCount} de {deck.length} baterias com {accuracy}% de precisão.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-zinc-400">Pontuação Final</p>
              <p className="font-mono text-2xl font-bold text-[#FDE68A] tabular-nums">{score}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-zinc-400">Precisão</p>
              <p className="font-mono text-2xl font-bold text-white tabular-nums">{accuracy}%</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleRestart()}
            className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Jogar Novamente</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            Adivinhe a Bateria
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Analise fotografias e especificações técnicas reais para identificar marcas, madeiras, décadas e acabamentos.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#14151A] rounded-lg border border-white/10">
          {(['Todas', 'Fácil', 'Médio', 'Difícil'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => handleRestart(lvl)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                difficultyFilter === lvl
                  ? 'bg-[#D4AF37] text-[#08080A]'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Drum Photo Card */}
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-white/10 bg-[#111216]">
          <DrumVisualCard
            imageUrl={current.imageUrl}
            brand={selectedOpt !== null ? current.brand : 'Instrumento em Análise'}
            model={selectedOpt !== null ? current.model : `Foco: ${current.focusAttribute}`}
            finishHex={current.finishHex}
          />
          <div className="p-4 flex items-center justify-between text-xs text-zinc-400 border-t border-white/10">
            <span>Pergunta {idx + 1} de {deck.length}</span>
            <span>Dificuldade: {current.difficulty}</span>
          </div>
        </div>

        {/* Question & Options */}
        <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#111216] p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="text-[#D4AF37] font-semibold uppercase tracking-wider">
              Identificação · {current.focusAttribute}
            </span>
            <span className="font-mono text-white tabular-nums">
              Pontos: {score} · Sequência: {streak}x
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-semibold text-white leading-snug">
            {current.prompt}
          </h2>

          <div className="space-y-2.5">
            {current.options.map((opt, optIdx) => {
              const isSelected = selectedOpt === optIdx;
              const isCorrect = optIdx === current.correctIndex;
              let stateStyle = 'bg-[#0B0C10] border-white/10 text-zinc-200 hover:border-[#D4AF37]/60';
              if (selectedOpt !== null) {
                if (isCorrect) {
                  stateStyle = 'bg-emerald-950/60 border-emerald-500 text-emerald-200';
                } else if (isSelected) {
                  stateStyle = 'bg-red-950/60 border-red-500 text-red-200';
                } else {
                  stateStyle = 'bg-[#0B0C10] border-white/5 text-zinc-500';
                }
              }

              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={selectedOpt !== null}
                  onClick={() => handleSelectOption(optIdx)}
                  className={`w-full p-4 rounded-xl border text-left text-sm flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:cursor-default ${stateStyle}`}
                >
                  <span>{opt}</span>
                  {selectedOpt !== null && isCorrect && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  )}
                  {selectedOpt !== null && isSelected && !isCorrect && (
                    <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedOpt !== null && (
            <div className="pt-3 border-t border-white/10 space-y-4">
              <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 text-sm text-zinc-300 leading-relaxed">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37] mb-1">
                  Explicação Técnica — {current.brand} {current.model}
                </p>
                {current.explanation}
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm cursor-pointer"
              >
                {idx + 1 >= deck.length ? 'Ver Resultado Final' : 'Próxima Bateria →'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
