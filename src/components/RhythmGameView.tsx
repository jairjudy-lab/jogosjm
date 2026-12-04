import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cable, Pause, Play, RotateCcw, Star, Swords, Trophy, Users, Volume2, VolumeX } from 'lucide-react';
import { DRUM_PIECES, drumEngine } from '../audio/drumEngine';
import { connectMidiDrums } from '../audio/midiController';
import { STAGE_SCENARIOS } from '../data/progressionData';
import { DIFFICULTY_CONFIG, RHYTHM_TRACKS, RhythmNote, generateRhythmChart } from '../data/rhythmTracks';
import {
  Championship,
  DifficultyLevel,
  DrumPieceId,
  MusicStyle,
  PlayerProgress,
  RhythmSubMode,
  StoreConfig,
} from '../types/game';
import { sanitizeImageOrLinkUrl } from '../utils/securityAndStorage';

interface RhythmGameViewProps {
  progress: PlayerProgress;
  config: StoreConfig;
  activeChampionship?: Championship | null;
  onClearChampionship?: () => void;
  onCompleteGame: (result: {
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
  }) => void;
}

type RhythmState = 'SETUP' | 'PLAYING' | 'PAUSED' | 'RESULTS';

interface ChartNoteRuntime extends RhythmNote {
  id: number;
  judged: boolean;
}

const LANE_ORDER: DrumPieceId[] = ['hihat', 'crash', 'snare', 'kick', 'tom1', 'tom2', 'floor', 'ride'];

const SUB_MODE_INFO: Record<RhythmSubMode, { label: string; desc: string }> = {
  classic: { label: 'Show Clássico', desc: 'Partida completa com estrelas, plateia e ranking.' },
  training: { label: 'Modo Treinamento', desc: 'Sem penalidade de erro, controle de velocidade de 50% a 125%.' },
  fills: { label: 'Desafio de Viradas', desc: 'Sequências intensas de caixa, tons, surdo e pratos.' },
  endurance: { label: 'Resistência & Precisão', desc: 'Janela de acerto estrita e ritmo contínuo exigente.' },
  battle: { label: 'Batalha Virtual', desc: 'Enfrente o Baterista Virtual da JM DRUMS ABC ao vivo.' },
};

function generateSpecialChart(
  style: MusicStyle,
  difficulty: DifficultyLevel,
  bpm: number,
  subMode: RhythmSubMode
): { notes: RhythmNote[]; totalDurationSec: number } {
  const base = generateRhythmChart(style, difficulty, bpm);
  if (subMode === 'fills') {
    // Convert grooves into alternating groove + rich 16th-note drum fills every 2 bars
    const beatSec = 60 / bpm;
    const sixteenth = beatSec / 4;
    const leadIn = 2.4;
    const fillPieces: DrumPieceId[] = ['snare', 'tom1', 'tom2', 'floor'];
    const notes: RhythmNote[] = [];
    for (let bar = 0; bar < 10; bar++) {
      const start = leadIn + bar * 16 * sixteenth;
      if (bar % 2 === 0) {
        notes.push({ timeSec: start, piece: 'crash' });
        notes.push({ timeSec: start, piece: 'kick' });
        notes.push({ timeSec: start + 4 * sixteenth, piece: 'snare' });
        notes.push({ timeSec: start + 8 * sixteenth, piece: 'kick' });
        notes.push({ timeSec: start + 12 * sixteenth, piece: 'snare' });
      } else {
        for (let s = 0; s < 16; s += difficulty === 'iniciante' ? 4 : 2) {
          const piece = fillPieces[(s / 2) % fillPieces.length];
          notes.push({ timeSec: start + s * sixteenth, piece });
        }
        notes.push({ timeSec: start + 16 * sixteenth, piece: 'crash' });
      }
    }
    return { notes, totalDurationSec: leadIn + 10 * 16 * sixteenth + 2.0 };
  }
  return base;
}

export const RhythmGameView: React.FC<RhythmGameViewProps> = ({
  progress,
  config,
  activeChampionship,
  onClearChampionship,
  onCompleteGame,
}) => {
  const [gameState, setGameState] = useState<RhythmState>('SETUP');
  const [selectedStyle, setSelectedStyle] = useState<MusicStyle>(activeChampionship?.style || 'Rock');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(activeChampionship?.difficulty || 'iniciante');
  const [subMode, setSubMode] = useState<RhythmSubMode>('classic');
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1.0);
  const [bpm, setBpm] = useState<number>(114);
  const [metronomeOn, setMetronomeOn] = useState<boolean>(true);
  const [backingOn, setBackingOn] = useState<boolean>(true);
  const [midiActive, setMidiActive] = useState(false);

  // Live HUD state
  const [hudScore, setHudScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [hudCombo, setHudCombo] = useState(0);
  const [hudAccuracy, setHudAccuracy] = useState(100);
  const [hudProgressPct, setHudProgressPct] = useState(0);
  const [crowdEnergy, setCrowdEnergy] = useState(55);
  const [countdownLabel, setCountdownLabel] = useState<string | null>(null);
  const [judgementBanner, setJudgementBanner] = useState<{ text: string; color: string } | null>(null);

  const [finalStats, setFinalStats] = useState({
    score: 0,
    rivalScore: 0,
    accuracy: 100,
    maxCombo: 0,
    perfect: 0,
    good: 0,
    ok: 0,
    miss: 0,
    rank: 'A',
    stars: 4,
    xpEarned: 0,
    isNewRecord: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const notesRef = useRef<ChartNoteRuntime[]>([]);
  const totalDurationRef = useRef<number>(30);
  const startAudioSecRef = useRef<number>(0);
  const pausedElapsedRef = useRef<number>(0);
  const lastScheduledStepRef = useRef<number>(-1);
  const lastCountdownRef = useRef<string | null>(null);

  const scoreRef = useRef(0);
  const rivalScoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const crowdRef = useRef(55);
  const countsRef = useRef({ perfect: 0, good: 0, ok: 0, miss: 0 });
  const laneFlashRef = useRef<Partial<Record<DrumPieceId, number>>>({});
  const hitEffectsRef = useRef<Array<{ laneIdx: number; createdAt: number; color: string }>>([]);
  const midiDisconnectRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (activeChampionship) {
      setSelectedStyle(activeChampionship.style);
      setDifficulty(activeChampionship.difficulty);
      setSubMode('classic');
      const tr = RHYTHM_TRACKS.find((t) => t.style === activeChampionship.style);
      if (tr) setBpm(tr.defaultBpm);
    }
  }, [activeChampionship]);

  useEffect(() => {
    return () => {
      if (midiDisconnectRef.current) midiDisconnectRef.current();
    };
  }, []);

  const stage = useMemo(
    () => STAGE_SCENARIOS.find((s) => s.id === progress.activeStageId) || STAGE_SCENARIOS[0],
    [progress.activeStageId]
  );

  const stageBgImage = stage.useAdminShowroomPhoto
    ? sanitizeImageOrLinkUrl(config.showroomBannerUrl) || stage.defaultImageUrl
    : stage.defaultImageUrl;

  const selectedTrack = useMemo(
    () => RHYTHM_TRACKS.find((t) => t.style === selectedStyle) ?? RHYTHM_TRACKS[0],
    [selectedStyle]
  );

  const effectiveBpm = Math.round(bpm * (subMode === 'training' ? speedMultiplier : 1));
  const recordKey = `${selectedStyle}-${difficulty}`;
  const personalRecord = progress.personalRecords[recordKey];

  const getMultiplier = (combo: number) => {
    if (combo >= 40) return 4;
    if (combo >= 20) return 3;
    if (combo >= 8) return 2;
    return 1;
  };

  const computeAccuracy = (c: typeof countsRef.current) => {
    const total = c.perfect + c.good + c.ok + c.miss;
    if (total === 0) return 100;
    return Math.round((c.perfect * 100 + c.good * 70 + c.ok * 40) / total);
  };

  const computeRankAndStars = (acc: number): { rank: string; stars: number } => {
    if (acc >= 95) return { rank: 'S', stars: 5 };
    if (acc >= 85) return { rank: 'A', stars: 4 };
    if (acc >= 72) return { rank: 'B', stars: 3 };
    if (acc >= 55) return { rank: 'C', stars: 2 };
    return { rank: 'D', stars: 1 };
  };

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const finishSong = useCallback(() => {
    stopLoop();
    const acc = computeAccuracy(countsRef.current);
    const { rank, stars } = computeRankAndStars(acc);
    const finalScore = scoreRef.current;
    const finalRival = rivalScoreRef.current;
    const maxC = maxComboRef.current;
    const prevRec = progress.personalRecords[`${selectedStyle}-${difficulty}`]?.score ?? 0;
    const isNewRecord = finalScore > prevRec;
    const beatRival = subMode === 'battle' && finalScore >= finalRival;
    const xpEarned = Math.max(
      45,
      Math.round(finalScore / 42) + stars * 25 + (beatRival ? 140 : 0)
    );

    setFinalStats({
      score: finalScore,
      rivalScore: finalRival,
      accuracy: acc,
      maxCombo: maxC,
      ...countsRef.current,
      rank,
      stars,
      xpEarned,
      isNewRecord,
    });
    setGameState('RESULTS');

    onCompleteGame({
      style: selectedStyle,
      difficulty,
      subMode,
      score: finalScore,
      accuracy: acc,
      maxCombo: maxC,
      rank,
      stars,
      totalNotes: notesRef.current.length,
      xpEarned,
      championshipId: activeChampionship?.id,
      beatRival,
    });
  }, [
    activeChampionship?.id,
    difficulty,
    onCompleteGame,
    progress.personalRecords,
    selectedStyle,
    stopLoop,
    subMode,
  ]);

  const startGame = useCallback(() => {
    drumEngine.unlock();
    const { notes, totalDurationSec } = generateSpecialChart(
      selectedStyle,
      difficulty,
      effectiveBpm,
      subMode
    );
    notesRef.current = notes.map((n, idx) => ({ ...n, id: idx, judged: false }));
    totalDurationRef.current = totalDurationSec;

    scoreRef.current = 0;
    rivalScoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    crowdRef.current = 55;
    countsRef.current = { perfect: 0, good: 0, ok: 0, miss: 0 };
    lastScheduledStepRef.current = -1;
    lastCountdownRef.current = null;
    pausedElapsedRef.current = 0;
    hitEffectsRef.current = [];
    laneFlashRef.current = {};

    setHudScore(0);
    setRivalScore(0);
    setHudCombo(0);
    setHudAccuracy(100);
    setHudProgressPct(0);
    setCrowdEnergy(55);
    setCountdownLabel('3');
    setJudgementBanner(null);

    // Primary Web Audio clock reference
    startAudioSecRef.current = drumEngine.getAudioTime();
    setGameState('PLAYING');
  }, [difficulty, effectiveBpm, selectedStyle, subMode]);

  const triggerLaneHit = useCallback(
    (piece: DrumPieceId, velocity = 1.0) => {
      if (gameState !== 'PLAYING') return;
      drumEngine.unlock();
      drumEngine.trigger(piece, velocity);
      laneFlashRef.current[piece] = performance.now();

      // Apply calibrated latency compensation against AudioContext clock
      const latencySec = (progress.latencyOffsetMs || 0) / 1000;
      const elapsedSec = drumEngine.getAudioTime() - startAudioSecRef.current - latencySec;
      const diffCfg = DIFFICULTY_CONFIG[difficulty];
      const windowScale = subMode === 'endurance' ? 0.78 : subMode === 'training' ? 1.25 : 1.0;
      const maxWindowSec = (diffCfg.hitWindowMs / 1000) * windowScale;

      let bestIdx = -1;
      let bestDelta = Infinity;
      const notes = notesRef.current;
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (n.judged || n.piece !== piece) continue;
        const delta = Math.abs(n.timeSec - elapsedSec);
        if (delta <= maxWindowSec && delta < bestDelta) {
          bestDelta = delta;
          bestIdx = i;
        }
        if (n.timeSec - elapsedSec > maxWindowSec) break;
      }

      const laneIdx = LANE_ORDER.indexOf(piece);

      if (bestIdx !== -1) {
        notes[bestIdx].judged = true;
        const deltaMs = bestDelta * 1000;

        let basePts = 30;
        let label = 'OK';
        let color = '#94A3B8';

        if (deltaMs <= 50 * windowScale) {
          basePts = 100;
          label = 'PERFEITO';
          color = '#FDE68A';
          countsRef.current.perfect += 1;
          crowdRef.current = Math.min(100, crowdRef.current + 3);
        } else if (deltaMs <= 98 * windowScale) {
          basePts = 65;
          label = 'BOM';
          color = '#34D399';
          countsRef.current.good += 1;
          crowdRef.current = Math.min(100, crowdRef.current + 1.5);
        } else {
          countsRef.current.ok += 1;
        }

        comboRef.current += 1;
        if (comboRef.current > maxComboRef.current) {
          maxComboRef.current = comboRef.current;
        }

        const mult = getMultiplier(comboRef.current);
        scoreRef.current += Math.round(basePts * mult * diffCfg.scoreBonus);

        setHudScore(scoreRef.current);
        setHudCombo(comboRef.current);
        setCrowdEnergy(Math.round(crowdRef.current));
        setHudAccuracy(computeAccuracy(countsRef.current));
        setJudgementBanner({ text: `${label} ${mult > 1 ? `· ${mult}x` : ''}`, color });
        hitEffectsRef.current.push({ laneIdx, createdAt: performance.now(), color });
      }
    },
    [difficulty, gameState, progress.latencyOffsetMs, subMode]
  );

  // Keyboard bindings
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Escape') {
        pausedElapsedRef.current = drumEngine.getAudioTime() - startAudioSecRef.current;
        setGameState('PAUSED');
        return;
      }
      const key = e.key.toLowerCase();
      const piece = DRUM_PIECES.find((p) => p.altKeys.includes(key));
      if (piece) {
        e.preventDefault();
        triggerLaneHit(piece.id, 1.0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, triggerLaneHit]);

  const handleToggleMidi = async () => {
    if (midiDisconnectRef.current) {
      midiDisconnectRef.current();
      midiDisconnectRef.current = null;
      setMidiActive(false);
      return;
    }
    const { disconnect } = await connectMidiDrums((piece, vel, hhOpen) => {
      if (typeof hhOpen === 'boolean') drumEngine.hihatOpen = hhOpen;
      triggerLaneHit(piece, vel);
    });
    midiDisconnectRef.current = disconnect;
    setMidiActive(true);
  };

  // Main 60fps Canvas Loop driven by Web Audio Clock
  useEffect(() => {
    if (gameState !== 'PLAYING') {
      stopLoop();
      return;
    }

    const leadInSec = 2.2;
    const sixteenthSec = 60 / effectiveBpm / 4;
    const diffCfg = DIFFICULTY_CONFIG[difficulty];

    const renderFrame = (nowMs: number) => {
      const audioElapsedSec = drumEngine.getAudioTime() - startAudioSecRef.current;
      const totalDur = totalDurationRef.current;

      setHudProgressPct(Math.min(100, Math.round((audioElapsedSec / totalDur) * 100)));

      // Countdown 3-2-1-TOQUE!
      let nextCountdown: string | null = null;
      if (audioElapsedSec < 0.65) nextCountdown = '3';
      else if (audioElapsedSec < 1.25) nextCountdown = '2';
      else if (audioElapsedSec < 1.85) nextCountdown = '1';
      else if (audioElapsedSec < 2.35) nextCountdown = 'TOQUE!';
      if (nextCountdown !== lastCountdownRef.current) {
        lastCountdownRef.current = nextCountdown;
        setCountdownLabel(nextCountdown);
      }

      // Schedule backing groove / metronome steps
      if (audioElapsedSec >= leadInSec) {
        const currentStep = Math.floor((audioElapsedSec - leadInSec) / sixteenthSec);
        if (currentStep > lastScheduledStepRef.current) {
          lastScheduledStepRef.current = currentStep;
          const stepInBar = currentStep % 16;
          const barIdx = Math.floor(currentStep / 16);

          if (metronomeOn && stepInBar % 4 === 0) {
            drumEngine.playMetronomeClick(stepInBar === 0);
          }
          if (backingOn) {
            const chordRoot =
              selectedTrack.chordProgressionHz[barIdx % selectedTrack.chordProgressionHz.length];
            drumEngine.playBackingPulse(selectedStyle, chordRoot, stepInBar, drumEngine.getAudioTime());
          }
        }
      } else if (metronomeOn) {
        const countStep = Math.floor(audioElapsedSec / (60 / effectiveBpm));
        const marker = -100 + countStep;
        if (marker > lastScheduledStepRef.current && countStep >= 0) {
          lastScheduledStepRef.current = marker;
          drumEngine.playMetronomeClick(countStep % 4 === 0);
        }
      }

      // Check missed notes + Virtual Rival simulation
      const missLimitSec = (diffCfg.hitWindowMs / 1000) * (subMode === 'training' ? 1.25 : 1.0);
      let missOccurred = false;
      for (const n of notesRef.current) {
        if (!n.judged && audioElapsedSec - n.timeSec > missLimitSec) {
          n.judged = true;
          if (subMode !== 'training') {
            countsRef.current.miss += 1;
            comboRef.current = 0;
            crowdRef.current = Math.max(10, crowdRef.current - 5);
            missOccurred = true;
          }
          if (subMode === 'battle') {
            rivalScoreRef.current += Math.round(145 * diffCfg.scoreBonus);
            setRivalScore(rivalScoreRef.current);
          }
        }
      }
      if (missOccurred) {
        setHudCombo(0);
        setCrowdEnergy(Math.round(crowdRef.current));
        setHudAccuracy(computeAccuracy(countsRef.current));
        setJudgementBanner({ text: 'ERROU', color: '#F87171' });
      }

      // Draw Canvas Highway + Virtual Crowd Horizon
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(320, Math.floor(rect.width));
        const h = Math.max(320, Math.floor(rect.height));
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          ctx.fillStyle = '#090A0E';
          ctx.fillRect(0, 0, w, h);

          // Stage spotlight glow reacting to crowd energy
          const glowAlpha = 0.08 + (crowdRef.current / 100) * 0.16;
          const grad = ctx.createRadialGradient(w / 2, 0, 10, w / 2, 0, w * 0.65);
          grad.addColorStop(0, `rgba(212, 175, 55, ${glowAlpha.toFixed(2)})`);
          grad.addColorStop(1, 'rgba(9, 10, 14, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          const laneCount = LANE_ORDER.length;
          const laneW = w / laneCount;
          const hitY = h - 46;

          // Virtual Crowd Silhouettes cheering along upper horizon
          const crowdCount = 26;
          const bounceSpeed = 0.004 + (crowdRef.current / 100) * 0.006;
          const bounceAmp = 2 + (crowdRef.current / 100) * 7;
          ctx.fillStyle = `rgba(212, 175, 55, ${(0.08 + (crowdRef.current / 100) * 0.14).toFixed(2)})`;
          for (let c = 0; c < crowdCount; c++) {
            const cx = (c + 0.5) * (w / crowdCount);
            const cy = 24 + Math.sin(nowMs * bounceSpeed + c * 1.1) * bounceAmp;
            ctx.beginPath();
            ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Beat grid
          const beatSec = 60 / effectiveBpm;
          const firstBeat = Math.floor(Math.max(0, (audioElapsedSec - leadInSec) / beatSec));
          for (let b = firstBeat; b < firstBeat + 12; b++) {
            const beatTime = leadInSec + b * beatSec;
            const dy = (beatTime - audioElapsedSec) * diffCfg.scrollSpeedPxPerSec;
            const y = hitY - dy;
            if (y >= 0 && y <= hitY) {
              ctx.strokeStyle = b % 4 === 0 ? 'rgba(212, 175, 55, 0.24)' : 'rgba(255, 255, 255, 0.05)';
              ctx.lineWidth = b % 4 === 0 ? 1.5 : 1;
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(w, y);
              ctx.stroke();
            }
          }

          // Lanes + flash
          for (let i = 0; i < laneCount; i++) {
            const x = i * laneW;
            const piece = LANE_ORDER[i];
            const flashAt = laneFlashRef.current[piece];
            if (flashAt && nowMs - flashAt < 140) {
              const alpha = 0.28 * (1 - (nowMs - flashAt) / 140);
              ctx.fillStyle = `rgba(212, 175, 55, ${alpha.toFixed(3)})`;
              ctx.fillRect(x, 0, laneW, h);
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
          }

          // Hit Strike Line
          ctx.strokeStyle = stage.spotlightColor || '#D4AF37';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(0, hitY);
          ctx.lineTo(w, hitY);
          ctx.stroke();

          for (let i = 0; i < laneCount; i++) {
            const cx = i * laneW + laneW / 2;
            const pieceMeta = DRUM_PIECES.find((p) => p.id === LANE_ORDER[i])!;
            ctx.strokeStyle = 'rgba(212, 215, 222, 0.45)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(cx - laneW * 0.34, hitY - 11, laneW * 0.68, 22, 6);
            ctx.stroke();

            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.font = '600 10px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(pieceMeta.keyHint === 'Espaço' ? 'ESP' : pieceMeta.keyHint, cx, hitY + 26);
          }

          // Falling Notes
          for (const n of notesRef.current) {
            if (n.judged) continue;
            const dt = n.timeSec - audioElapsedSec;
            const y = hitY - dt * diffCfg.scrollSpeedPxPerSec;
            if (y < -28 || y > h + 20) continue;

            const laneIdx = LANE_ORDER.indexOf(n.piece);
            const cx = laneIdx * laneW + laneW / 2;
            const meta = DRUM_PIECES.find((p) => p.id === n.piece)!;
            const noteW = Math.max(24, laneW * 0.68);
            const noteH = 18;

            ctx.fillStyle = meta.color;
            ctx.beginPath();
            ctx.roundRect(cx - noteW / 2, y - noteH / 2, noteW, noteH, 5);
            ctx.fill();
            ctx.strokeStyle = '#08080A';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          // Sparks & Ring Burst on hit
          hitEffectsRef.current = hitEffectsRef.current.filter((ef) => nowMs - ef.createdAt < 280);
          for (const ef of hitEffectsRef.current) {
            const p = (nowMs - ef.createdAt) / 280;
            const cx = ef.laneIdx * laneW + laneW / 2;
            ctx.globalAlpha = 1 - p;
            ctx.strokeStyle = ef.color;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(cx, hitY, 14 + p * 24, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          ctx.restore();
        }
      }

      if (audioElapsedSec >= totalDur) {
        finishSong();
        return;
      }

      rafRef.current = requestAnimationFrame(renderFrame);
    };

    rafRef.current = requestAnimationFrame(renderFrame);
    return stopLoop;
  }, [
    backingOn,
    difficulty,
    effectiveBpm,
    finishSong,
    gameState,
    metronomeOn,
    selectedStyle,
    selectedTrack,
    stage.spotlightColor,
    stopLoop,
    subMode,
  ]);

  const resumeGame = () => {
    startAudioSecRef.current = drumEngine.getAudioTime() - pausedElapsedRef.current;
    setGameState('PLAYING');
  };

  if (gameState === 'SETUP') {
    return (
      <div className="space-y-8 pb-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#D4AF37] font-semibold">
              Palco Atual: {stage.name}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-0.5">
              Desafio Rítmico
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Sincronismo de precisão pela Web Audio API com plateia interativa, treinamento e batalha virtual.
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleMidi}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer self-start ${
              midiActive
                ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
                : 'bg-[#14151A] border-white/15 text-zinc-200'
            }`}
          >
            <Cable className="w-4 h-4" />
            <span>{midiActive ? 'MIDI Conectado' : 'Conectar Bateria MIDI'}</span>
          </button>
        </div>

        {activeChampionship && (
          <div className="rounded-xl border border-[#D4AF37] bg-[#19160D] p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <span className="text-xs uppercase tracking-wider text-[#D4AF37] font-semibold block">
                Rodada Oficial de Campeonato
              </span>
              <span className="font-semibold text-white">{activeChampionship.title}</span>
            </div>
            {onClearChampionship && (
              <button
                type="button"
                onClick={onClearChampionship}
                className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-zinc-300 cursor-pointer"
              >
                Sair do Modo Torneio
              </button>
            )}
          </div>
        )}

        {/* Sub-Mode Selector */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {(Object.keys(SUB_MODE_INFO) as RhythmSubMode[]).map((m) => {
            const active = subMode === m;
            return (
              <button
                key={m}
                type="button"
                disabled={Boolean(activeChampionship && m !== 'classic')}
                onClick={() => setSubMode(m)}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-40 ${
                  active
                    ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                    : 'bg-[#111216] border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                <p className="font-display text-base font-semibold">{SUB_MODE_INFO[m].label}</p>
                <p className="text-[11px] text-zinc-400 mt-1 leading-snug">{SUB_MODE_INFO[m].desc}</p>
              </button>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Styles List */}
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              1. Estilo Musical
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {RHYTHM_TRACKS.map((track) => {
                const isSelected = track.style === selectedStyle;
                return (
                  <button
                    key={track.style}
                    type="button"
                    disabled={Boolean(activeChampionship)}
                    onClick={() => {
                      setSelectedStyle(track.style);
                      setBpm(track.defaultBpm);
                    }}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-65 ${
                      isSelected
                        ? 'bg-[#19160D] border-[#D4AF37]'
                        : 'bg-[#111216] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                        {track.style}
                      </span>
                      <span className="text-xs font-mono text-zinc-400 tabular-nums">
                        {track.defaultBpm} BPM
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-white mt-1">
                      {track.title}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{track.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty, Speed & Launch */}
          <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#111216] p-6 space-y-5">
            <div className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                2. Nível de Dificuldade
              </h2>
              <div className="space-y-2">
                {(Object.keys(DIFFICULTY_CONFIG) as DifficultyLevel[]).map((lvl) => {
                  const cfg = DIFFICULTY_CONFIG[lvl];
                  const active = difficulty === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={Boolean(activeChampionship)}
                      onClick={() => setDifficulty(lvl)}
                      className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-65 ${
                        active
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                          : 'bg-[#0B0C10] border-white/10 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{cfg.label}</span>
                        <span className="text-xs font-mono text-[#FDE68A] tabular-nums">
                          {cfg.scoreBonus}x pts
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">{cfg.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-white/10">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-medium">BPM Base</span>
                  <span className="font-mono text-[#FDE68A] font-bold tabular-nums">{effectiveBpm} BPM</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={175}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  className="w-full accent-[#D4AF37]"
                />
              </div>

              {subMode === 'training' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 font-medium">Velocidade de Estudo</span>
                    <span className="font-mono text-[#FDE68A] tabular-nums">{Math.round(speedMultiplier * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.25}
                    step={0.05}
                    value={speedMultiplier}
                    onChange={(e) => setSpeedMultiplier(Number(e.target.value))}
                    className="w-full accent-[#D4AF37]"
                  />
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMetronomeOn((m) => !m)}
                  className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    metronomeOn
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#FDE68A]'
                      : 'bg-[#0B0C10] border-white/10 text-zinc-400'
                  }`}
                >
                  Metrônomo: {metronomeOn ? 'Ligado' : 'Desligado'}
                </button>
                <button
                  type="button"
                  onClick={() => setBackingOn((b) => !b)}
                  className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer flex items-center justify-center gap-1.5 ${
                    backingOn
                      ? 'bg-white/10 border-white/30 text-white'
                      : 'bg-[#0B0C10] border-white/10 text-zinc-400'
                  }`}
                >
                  {backingOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>Base: {backingOn ? 'Ligada' : 'Muda'}</span>
                </button>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#0B0C10] border border-white/10 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Seu recorde</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {personalRecord
                  ? `${personalRecord.score.toLocaleString('pt-BR')} pts · Rank ${personalRecord.rank}`
                  : 'Sem registro'}
              </span>
            </div>

            <button
              type="button"
              onClick={startGame}
              className="w-full py-3.5 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Iniciar Desafio no Palco</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'RESULTS') {
    const wonBattle = subMode === 'battle' && finalStats.score >= finalStats.rivalScore;
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#111216] p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#D4AF37]">
                {SUB_MODE_INFO[subMode].label} · {selectedStyle}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                {selectedTrack.title}
              </h1>
              <div className="flex items-center gap-1 mt-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-5 h-5 ${
                      s <= finalStats.stars ? 'text-[#D4AF37] fill-[#D4AF37]' : 'text-zinc-700'
                    }`}
                  />
                ))}
                <span className="text-xs text-zinc-400 ml-2">
                  {finalStats.isNewRecord ? 'Novo Recorde Pessoal!' : `${effectiveBpm} BPM`}
                </span>
              </div>
            </div>
            <div className="w-16 h-16 rounded-xl bg-[#D4AF37] text-[#08080A] flex flex-col items-center justify-center shrink-0">
              <span className="text-[10px] font-bold uppercase">Nota</span>
              <span className="font-display text-3xl font-bold leading-none">{finalStats.rank}</span>
            </div>
          </div>

          {subMode === 'battle' && (
            <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 flex items-center justify-between text-sm">
              <span className={wonBattle ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                {wonBattle ? 'Vitória na Batalha de Bateria!' : 'O Baterista Virtual venceu este duelo'}
              </span>
              <span className="font-mono text-xs text-zinc-300 tabular-nums">
                Você {finalStats.score.toLocaleString('pt-BR')} × {finalStats.rivalScore.toLocaleString('pt-BR')} Rival
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-zinc-400">Pontuação</p>
              <p className="font-mono text-xl font-bold text-white tabular-nums mt-1">
                {finalStats.score.toLocaleString('pt-BR')}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-zinc-400">Precisão</p>
              <p className="font-mono text-xl font-bold text-[#FDE68A] tabular-nums mt-1">
                {finalStats.accuracy}%
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-zinc-400">Combo Máximo</p>
              <p className="font-mono text-xl font-bold text-white tabular-nums mt-1">
                {finalStats.maxCombo}x
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-zinc-400">XP Ganho</p>
              <p className="font-mono text-xl font-bold text-emerald-400 tabular-nums mt-1">
                +{finalStats.xpEarned}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 text-center text-xs pt-2">
            <div className="p-2.5 rounded-lg bg-white/5">
              <p className="text-zinc-400">Perfeito</p>
              <p className="font-mono text-base font-bold text-[#FDE68A] tabular-nums">{finalStats.perfect}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-white/5">
              <p className="text-zinc-400">Bom</p>
              <p className="font-mono text-base font-bold text-emerald-400 tabular-nums">{finalStats.good}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-white/5">
              <p className="text-zinc-400">OK</p>
              <p className="font-mono text-base font-bold text-zinc-200 tabular-nums">{finalStats.ok}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-white/5">
              <p className="text-zinc-400">Erros</p>
              <p className="font-mono text-base font-bold text-red-400 tabular-nums">{finalStats.miss}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={startGame}
              className="flex-1 min-w-[160px] py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Jogar Novamente</span>
            </button>
            <button
              type="button"
              onClick={() => setGameState('SETUP')}
              className="flex-1 min-w-[160px] py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/15 font-medium text-sm cursor-pointer"
            >
              Alterar Modo / Estilo
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-12">
      {/* Unobtrusive Top HUD */}
      <div className="rounded-xl border border-white/10 bg-[#111216] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[#D4AF37]">
            {stage.name} · {SUB_MODE_INFO[subMode].label}
          </p>
          <div className="flex items-center gap-3 text-xs text-zinc-300 mt-0.5 tabular-nums">
            <span>{selectedTrack.title}</span>
            <span aria-hidden="true">·</span>
            <span>{effectiveBpm} BPM</span>
            <span aria-hidden="true">·</span>
            <span>{hudProgressPct}%</span>
          </div>
        </div>

        <div className="flex items-center gap-5 tabular-nums">
          <div className="text-right hidden md:block">
            <p className="text-[11px] text-zinc-400 flex items-center justify-end gap-1">
              <Users className="w-3 h-3" />
              <span>Plateia</span>
            </p>
            <p className="font-mono text-sm font-bold text-[#FDE68A]">{crowdEnergy}%</p>
          </div>

          {subMode === 'battle' && (
            <div className="text-right">
              <p className="text-[11px] text-zinc-400 flex items-center justify-end gap-1">
                <Swords className="w-3 h-3 text-red-400" />
                <span>Rival</span>
              </p>
              <p className="font-mono text-sm font-bold text-red-300">
                {rivalScore.toLocaleString('pt-BR')}
              </p>
            </div>
          )}

          <div className="text-right">
            <p className="text-[11px] text-zinc-400">Pontuação</p>
            <p className="font-mono text-lg font-bold text-white">{hudScore.toLocaleString('pt-BR')}</p>
          </div>

          <div className="text-right">
            <p className="text-[11px] text-zinc-400">Combo</p>
            <p className="font-mono text-lg font-bold text-[#FDE68A]">
              {hudCombo}x <span className="text-xs text-zinc-400">({getMultiplier(hudCombo)}x)</span>
            </p>
          </div>

          <div className="text-right hidden sm:block">
            <p className="text-[11px] text-zinc-400">Precisão</p>
            <p className="font-mono text-lg font-bold text-emerald-400">{hudAccuracy}%</p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (gameState === 'PLAYING') {
                pausedElapsedRef.current = drumEngine.getAudioTime() - startAudioSecRef.current;
                setGameState('PAUSED');
              } else {
                resumeGame();
              }
            }}
            className="p-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white cursor-pointer"
            aria-label={gameState === 'PLAYING' ? 'Pausar' : 'Continuar'}
          >
            {gameState === 'PLAYING' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Progress strip */}
      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-[#D4AF37] transition-all duration-150"
          style={{ width: `${hudProgressPct}%` }}
        />
      </div>

      {/* Rhythm Highway Canvas + Touch Pads */}
      <div className="relative rounded-2xl border border-white/10 bg-[#090A0E] overflow-hidden select-none">
        {stageBgImage && (
          <img
            src={stageBgImage}
            alt={stage.name}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15"
          />
        )}

        {countdownLabel && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <div className="px-6 py-3 rounded-2xl bg-black/75 border border-[#D4AF37]/50 font-display text-5xl font-bold text-[#FDE68A]">
              {countdownLabel}
            </div>
          </div>
        )}

        {judgementBanner && !countdownLabel && (
          <div
            className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-md bg-black/75 border border-white/10 font-display text-sm tracking-wider font-bold"
            style={{ color: judgementBanner.color }}
          >
            {judgementBanner.text}
          </div>
        )}

        <canvas ref={canvasRef} className="relative z-[1] w-full h-[360px] sm:h-[420px] block opacity-95" />

        {/* Touch & Click Drum Lane Triggers */}
        <div className="relative z-[2] grid grid-cols-8 border-t border-white/10 bg-[#111216]">
          {LANE_ORDER.map((pieceId) => {
            const meta = DRUM_PIECES.find((p) => p.id === pieceId)!;
            return (
              <button
                key={pieceId}
                type="button"
                onPointerDown={() => triggerLaneHit(pieceId, 1.0)}
                className="py-3.5 px-1 text-center border-r last:border-r-0 border-white/10 hover:bg-[#D4AF37]/15 active:bg-[#D4AF37]/30 transition-colors cursor-pointer min-h-[48px]"
              >
                <div className="text-[11px] sm:text-xs font-semibold text-white truncate">
                  {meta.shortLabel}
                </div>
                <div className="text-[10px] font-mono text-[#D4AF37] mt-0.5">
                  {meta.keyHint === 'Espaço' ? 'ESPAÇO' : meta.keyHint}
                </div>
              </button>
            );
          })}
        </div>

        {/* Pause Overlay */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#111216] p-6 space-y-4 text-center">
              <Trophy className="w-8 h-8 text-[#D4AF37] mx-auto" />
              <h2 className="font-display text-2xl font-bold text-white">Jogo Pausado</h2>
              <p className="text-xs text-zinc-400">
                {selectedTrack.title} · {hudScore.toLocaleString('pt-BR')} pts
              </p>
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={resumeGame}
                  className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#08080A] font-semibold text-sm cursor-pointer"
                >
                  Continuar Música
                </button>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 rounded-lg bg-white/10 text-white text-sm cursor-pointer"
                >
                  Reiniciar do Zero
                </button>
                <button
                  type="button"
                  onClick={() => setGameState('SETUP')}
                  className="w-full py-2.5 rounded-lg border border-white/15 text-zinc-300 text-sm cursor-pointer"
                >
                  Voltar à Seleção
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
