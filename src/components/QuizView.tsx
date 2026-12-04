import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { QUIZ_CATEGORIES } from '../data/quizData';
import { QuizCategory, QuizQuestion } from '../types/game';

interface QuizViewProps {
  questions: QuizQuestion[];
  onRecordResult: (correct: boolean, scoreGained: number, xpGained: number) => void;
  onSubmitRanking: (score: number, accuracy: number) => void;
}

export const QuizView: React.FC<QuizViewProps> = ({
  questions,
  onRecordResult,
  onSubmitRanking,
}) => {
  const [selectedCat, setSelectedCat] = useState<'Todas' | QuizCategory>('Todas');
  const [selectedDiff, setSelectedDiff] = useState<'Todas' | 'Fácil' | 'Médio' | 'Difícil'>('Todas');
  const [idx, setIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const deck = useMemo(() => {
    const filtered = questions.filter((q) => {
      const catOk = selectedCat === 'Todas' || q.category === selectedCat;
      const diffOk = selectedDiff === 'Todas' || q.difficulty === selectedDiff;
      return catOk && diffOk;
    });
    return filtered;
  }, [questions, selectedCat, selectedDiff]);

  const current = deck[idx];

  const resetDeck = (nextCat = selectedCat, nextDiff = selectedDiff) => {
    setSelectedCat(nextCat);
    setSelectedDiff(nextDiff);
    setIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setCorrectCount(0);
    setFinished(false);
  };

  const handleAnswer = (optIdx: number) => {
    if (selectedOpt !== null || !current) return;
    setSelectedOpt(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    const pts = isCorrect
      ? current.difficulty === 'Difícil'
        ? 300
        : current.difficulty === 'Médio'
        ? 200
        : 150
      : 0;
    const xp = isCorrect ? 40 : 10;

    if (isCorrect) {
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
    }
    onRecordResult(isCorrect, pts, xp);
  };

  const handleNext = () => {
    if (idx + 1 >= deck.length) {
      const acc = deck.length > 0 ? Math.round((correctCount / deck.length) * 100) : 0;
      onSubmitRanking(score, acc);
      setFinished(true);
    } else {
      setIdx((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  return (
    <div className="space-y-6 pb-14">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
          Quiz do Baterista
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Teste seus conhecimentos sobre história, madeiras, afinação, pratos, ferragens e técnica.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={selectedCat}
          onChange={(e) => resetDeck(e.target.value as 'Todas' | QuizCategory, selectedDiff)}
          aria-label="Filtrar categoria"
          className="bg-[#14151A] border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-[#D4AF37]"
        >
          <option value="Todas">Todas as Categorias ({questions.length})</option>
          {QUIZ_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-[#14151A] rounded-lg border border-white/10">
          {(['Todas', 'Fácil', 'Médio', 'Difícil'] as const).map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => resetDeck(selectedCat, diff)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                selectedDiff === diff
                  ? 'bg-[#D4AF37] text-[#08080A]'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              {diff}
            </button>
          ))}
        </div>
      </div>

      {deck.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111216] p-8 text-center space-y-3">
          <p className="text-sm text-zinc-300">
            Nenhuma pergunta encontrada para essa combinação de categoria e dificuldade.
          </p>
          <button
            type="button"
            onClick={() => resetDeck('Todas', 'Todas')}
            className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-semibold cursor-pointer"
          >
            Limpar Filtros
          </button>
        </div>
      ) : finished ? (
        <div className="max-w-xl mx-auto rounded-2xl border border-[#D4AF37]/40 bg-[#111216] p-8 text-center space-y-6">
          <BookOpen className="w-10 h-10 text-[#D4AF37] mx-auto" />
          <div>
            <h2 className="font-display text-3xl font-bold text-white">Quiz Finalizado!</h2>
            <p className="text-sm text-zinc-400 mt-1">
              Você acertou {correctCount} de {deck.length} questões técnicas.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-zinc-400">Pontuação</p>
              <p className="font-mono text-2xl font-bold text-[#FDE68A] tabular-nums">{score}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-zinc-400">Aproveitamento</p>
              <p className="font-mono text-2xl font-bold text-white tabular-nums">
                {Math.round((correctCount / deck.length) * 100)}%
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => resetDeck()}
            className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Responder Novamente</span>
          </button>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto rounded-xl border border-white/10 bg-[#111216] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 border-b border-white/10 pb-3">
            <span>
              {current.category} · Dificuldade {current.difficulty}
            </span>
            <span className="font-mono text-white tabular-nums">
              Questão {idx + 1}/{deck.length} · {score} pts
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-semibold text-white leading-relaxed">
            {current.question}
          </h2>

          <div className="space-y-2.5">
            {current.options.map((opt, optIdx) => {
              const isSelected = selectedOpt === optIdx;
              const isCorrect = optIdx === current.correctIndex;
              let style = 'bg-[#0B0C10] border-white/10 text-zinc-200 hover:border-[#D4AF37]/60';
              if (selectedOpt !== null) {
                if (isCorrect) style = 'bg-emerald-950/60 border-emerald-500 text-emerald-200';
                else if (isSelected) style = 'bg-red-950/60 border-red-500 text-red-200';
                else style = 'bg-[#0B0C10] border-white/5 text-zinc-500';
              }
              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={selectedOpt !== null}
                  onClick={() => handleAnswer(optIdx)}
                  className={`w-full p-4 rounded-xl border text-left text-sm flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:cursor-default ${style}`}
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
            <div className="space-y-4 pt-3 border-t border-white/10">
              <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 text-sm text-zinc-300 leading-relaxed">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37] mb-1">
                  Explicação Técnica
                </p>
                {current.explanation}
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm cursor-pointer"
              >
                {idx + 1 >= deck.length ? 'Finalizar Quiz' : 'Próxima Questão →'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
