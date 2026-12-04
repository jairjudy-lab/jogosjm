import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cable, Gauge, Keyboard, Play, Sliders, Square, Volume2 } from 'lucide-react';
import { DRUM_PIECES, KIT_PRESETS, drumEngine } from '../audio/drumEngine';
import { connectMidiDrums, MidiStatus } from '../audio/midiController';
import { STAGE_SCENARIOS } from '../data/progressionData';
import { DrumKitPresetId, DrumPieceId, StageScenarioId, StoreConfig } from '../types/game';
import { sanitizeImageOrLinkUrl } from '../utils/securityAndStorage';

interface FreeDrumsViewProps {
  activeStageId: StageScenarioId;
  config: StoreConfig;
  latencyOffsetMs: number;
  onChangeLatencyOffset: (ms: number) => void;
  onRecordHit: () => void;
}

const PIECE_COORDS: Record<DrumPieceId, { x: string; y: string }> = {
  crash: { x: '16%', y: '18%' },
  ride: { x: '84%', y: '18%' },
  tom1: { x: '39%', y: '22%' },
  tom2: { x: '60%', y: '22%' },
  hihat: { x: '14%', y: '56%' },
  snare: { x: '32%', y: '69%' },
  kick: { x: '53%', y: '74%' },
  floor: { x: '78%', y: '68%' },
};

export const FreeDrumsView: React.FC<FreeDrumsViewProps> = ({
  activeStageId,
  config,
  latencyOffsetMs,
  onChangeLatencyOffset,
  onRecordHit,
}) => {
  const [kitPreset, setKitPreset] = useState<DrumKitPresetId>(drumEngine.kitPreset);
  const [hihatOpen, setHihatOpen] = useState(drumEngine.hihatOpen);
  const [showKeys, setShowKeys] = useState(true);
  const [showMixer, setShowMixer] = useState(false);
  const [showCalibration, setShowCalibration] = useState(false);
  const [masterVol, setMasterVol] = useState(drumEngine.masterVolume);
  const [pieceVols, setPieceVols] = useState<Record<DrumPieceId, number>>({ ...drumEngine.pieceVolumes });
  const [activeHits, setActiveHits] = useState<Partial<Record<DrumPieceId, number>>>({});
  const [lastHitInfo, setLastHitInfo] = useState<{ label: string; intensity: string }>({
    label: 'Toque nos tambores, pratos ou conecte sua bateria MIDI',
    intensity: '—',
  });
  const [stickStrike, setStickStrike] = useState<{ piece: DrumPieceId; hand: 'L' | 'R'; seq: number } | null>(null);

  // MIDI State
  const [midiStatus, setMidiStatus] = useState<MidiStatus | null>(null);
  const midiDisconnectRef = useRef<(() => void) | null>(null);

  // Metronome & Calibration tap test
  const [metroRunning, setMetroRunning] = useState(false);
  const [metroBpm, setMetroBpm] = useState(110);
  const metroBeatRef = useRef(0);
  const lastPulseTimeRef = useRef<number>(0);
  const [calPulseActive, setCalPulseActive] = useState(false);
  const [calSamples, setCalSamples] = useState<number[]>([]);

  const hitCounters = useRef<Partial<Record<DrumPieceId, number>>>({});
  const stickSeqRef = useRef(0);

  const stage = useMemo(
    () => STAGE_SCENARIOS.find((s) => s.id === activeStageId) || STAGE_SCENARIOS[0],
    [activeStageId]
  );

  const stageBgImage = stage.useAdminShowroomPhoto
    ? sanitizeImageOrLinkUrl(config.showroomBannerUrl) || stage.defaultImageUrl
    : stage.defaultImageUrl;

  const triggerPiece = useCallback(
    (piece: DrumPieceId, velocity = 1.0) => {
      drumEngine.unlock();
      drumEngine.trigger(piece, velocity);
      onRecordHit();

      const meta = DRUM_PIECES.find((p) => p.id === piece);
      const intensity =
        velocity >= 0.95 ? 'Forte' : velocity >= 0.65 ? 'Médio' : 'Suave';
      if (meta) {
        setLastHitInfo({
          label:
            piece === 'hihat'
              ? `${meta.label} (${drumEngine.hihatOpen ? 'Aberto' : 'Fechado'})`
              : meta.label,
          intensity,
        });
      }

      stickSeqRef.current += 1;
      const hand: 'L' | 'R' = stickSeqRef.current % 2 === 0 ? 'R' : 'L';
      setStickStrike({ piece, hand, seq: stickSeqRef.current });

      const nextCount = (hitCounters.current[piece] || 0) + 1;
      hitCounters.current[piece] = nextCount;
      setActiveHits((prev) => ({ ...prev, [piece]: nextCount }));

      window.setTimeout(() => {
        setActiveHits((prev) => {
          if (prev[piece] === nextCount) {
            const copy = { ...prev };
            delete copy[piece];
            return copy;
          }
          return prev;
        });
      }, 240);
    },
    [onRecordHit]
  );

  // Calculate velocity from pointer position relative to center of drum/cymbal
  const handlePointerStrike = (piece: DrumPieceId, e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
    const maxR = Math.max(1, rect.width / 2);
    const ratio = Math.min(1, dist / maxR);
    // Center hits = fuller velocity; edge hits = softer ghost articulation
    const velocity = Number((1.1 - ratio * 0.55).toFixed(2));
    triggerPiece(piece, velocity);
  };

  // Keyboard polyphonic support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();

      if (key === 'shift') {
        drumEngine.hihatOpen = true;
        setHihatOpen(true);
        return;
      }

      const match = DRUM_PIECES.find((p) => p.altKeys.includes(key));
      if (match) {
        e.preventDefault();
        triggerPiece(match.id, 1.0);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'shift') {
        drumEngine.hihatOpen = false;
        setHihatOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [triggerPiece]);

  // Metronome loop
  useEffect(() => {
    if (!metroRunning) return;
    drumEngine.unlock();
    metroBeatRef.current = 0;
    drumEngine.playMetronomeClick(true);
    const intervalMs = Math.round((60 / metroBpm) * 1000);
    const timer = window.setInterval(() => {
      metroBeatRef.current = (metroBeatRef.current + 1) % 4;
      drumEngine.playMetronomeClick(metroBeatRef.current === 0);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [metroRunning, metroBpm]);

  // Calibration visual+audio pulse loop when calibration modal open
  useEffect(() => {
    if (!showCalibration) return;
    drumEngine.unlock();
    const timer = window.setInterval(() => {
      lastPulseTimeRef.current = performance.now();
      setCalPulseActive(true);
      drumEngine.playMetronomeClick(true);
      window.setTimeout(() => setCalPulseActive(false), 120);
    }, 800);
    return () => window.clearInterval(timer);
  }, [showCalibration]);

  useEffect(() => {
    return () => {
      if (midiDisconnectRef.current) midiDisconnectRef.current();
    };
  }, []);

  const handleToggleMidi = async () => {
    if (midiDisconnectRef.current) {
      midiDisconnectRef.current();
      midiDisconnectRef.current = null;
      setMidiStatus(null);
      return;
    }
    const { status, disconnect } = await connectMidiDrums((piece, vel, hhOpen) => {
      if (typeof hhOpen === 'boolean') {
        drumEngine.hihatOpen = hhOpen;
        setHihatOpen(hhOpen);
      }
      triggerPiece(piece, vel);
    });
    midiDisconnectRef.current = disconnect;
    setMidiStatus(status);
  };

  const handleCalibrationTap = () => {
    if (!lastPulseTimeRef.current) return;
    const delta = Math.round(performance.now() - lastPulseTimeRef.current);
    if (delta >= -150 && delta <= 250) {
      const next = [...calSamples, delta].slice(-5);
      setCalSamples(next);
      const avg = Math.round(next.reduce((a, b) => a + b, 0) / next.length);
      onChangeLatencyOffset(Math.max(-120, Math.min(120, avg)));
    }
  };

  const isHit = (id: DrumPieceId) => Boolean(activeHits[id]);

  return (
    <div className="space-y-6 pb-14">
      {/* Studio Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#D4AF37] font-semibold">
            Cenário Ativo: {stage.name}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-0.5">
            Bateria Livre — Estúdio Virtual
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Sensibilidade à intensidade do toque, animações individuais de baqueta e suporte a bateria eletrônica MIDI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kitPreset}
            onChange={(e) => {
              const id = e.target.value as DrumKitPresetId;
              drumEngine.kitPreset = id;
              setKitPreset(id);
            }}
            aria-label="Selecionar Kit de Bateria"
            className="bg-[#14151A] border border-white/15 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
          >
            {KIT_PRESETS.map((kit) => (
              <option key={kit.id} value={kit.id}>
                Kit: {kit.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              const next = !hihatOpen;
              drumEngine.hihatOpen = next;
              setHihatOpen(next);
            }}
            className={`px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap ${
              hihatOpen
                ? 'bg-[#D4AF37]/20 text-[#FDE68A] border-[#D4AF37]'
                : 'bg-[#14151A] text-zinc-300 border-white/15'
            }`}
          >
            Chimbal: {hihatOpen ? 'Aberto' : 'Fechado'}
          </button>

          <button
            type="button"
            onClick={handleToggleMidi}
            className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
              midiStatus?.connectedDevices.length
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/50'
                : 'bg-[#14151A] text-zinc-200 border-white/15 hover:border-[#D4AF37]/50'
            }`}
          >
            <Cable className="w-3.5 h-3.5" />
            <span>{midiDisconnectRef.current ? 'MIDI Conectado' : 'Conectar MIDI'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCalibration((c) => !c)}
            className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
              showCalibration
                ? 'bg-[#D4AF37] text-[#08080A] border-[#D4AF37]'
                : 'bg-[#14151A] text-zinc-200 border-white/15'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>Latência ({latencyOffsetMs}ms)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowKeys((prev) => !prev)}
            className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
              showKeys ? 'bg-white/10 text-white border-white/30' : 'bg-[#14151A] text-zinc-400 border-white/15'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Teclas</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMixer((prev) => !prev)}
            className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
              showMixer
                ? 'bg-[#D4AF37] text-[#08080A] border-[#D4AF37]'
                : 'bg-[#14151A] text-zinc-200 border-white/15'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Mixer</span>
          </button>
        </div>
      </div>

      {/* MIDI Status Banner */}
      {midiStatus && (
        <div className="rounded-xl border border-white/10 bg-[#111216] px-4 py-3 text-xs text-zinc-300 flex flex-wrap items-center justify-between gap-2">
          {midiStatus.error ? (
            <span className="text-amber-300">{midiStatus.error}</span>
          ) : midiStatus.connectedDevices.length > 0 ? (
            <span className="text-emerald-300">
              Dispositivos MIDI ativos: {midiStatus.connectedDevices.join(', ')} (Mapeamento General MIDI Canal 10).
            </span>
          ) : (
            <span className="text-zinc-400">
              Web MIDI ativo. Conecte uma bateria eletrônica USB-MIDI ao computador ou celular para tocar automaticamente.
            </span>
          )}
        </div>
      )}

      {/* Latency Calibration Panel */}
      {showCalibration && (
        <section className="rounded-xl border border-[#D4AF37]/40 bg-[#14120B] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Calibração de Latência Áudio/Vídeo
              </h2>
              <p className="text-xs text-zinc-400">
                Toque no botão abaixo exatamente junto ao clique sonoro e flash dourado, ou ajuste manualmente o atraso em milissegundos.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div
                className={`w-4 h-4 rounded-full transition-transform ${
                  calPulseActive ? 'bg-[#FDE68A] scale-125' : 'bg-white/20 scale-100'
                }`}
              />
              <button
                type="button"
                onClick={handleCalibrationTap}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-bold cursor-pointer"
              >
                Bater no Tempo ({calSamples.length}/5)
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="text-zinc-400">Compensação:</span>
            <input
              type="range"
              min={-120}
              max={120}
              step={5}
              value={latencyOffsetMs}
              onChange={(e) => onChangeLatencyOffset(Number(e.target.value))}
              className="flex-1 accent-[#D4AF37]"
            />
            <span className="font-mono font-bold text-[#FDE68A] tabular-nums w-16 text-right">
              {latencyOffsetMs} ms
            </span>
          </div>
        </section>
      )}

      {/* Interactive Virtual Acoustic Drum Stage */}
      <div className="relative rounded-2xl border border-white/15 bg-[#0A0B0F] p-4 sm:p-8 overflow-hidden select-none shadow-2xl">
        {/* Stage Scenario Backdrop */}
        {stageBgImage && (
          <img
            src={stageBgImage}
            alt={stage.name}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20"
          />
        )}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 75% 55% at 50% 10%, ${stage.ambientColor}, transparent 75%)`,
          }}
        />

        {/* Last struck readout + Metronome */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
            <div>
              <span className="text-zinc-400 mr-2">Peça:</span>
              <span className="font-semibold text-[#FDE68A]">{lastHitInfo.label}</span>
            </div>
            <div>
              <span className="text-zinc-400 mr-2">Dinâmica:</span>
              <span className="font-mono text-white">{lastHitInfo.intensity}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <span>BPM</span>
              <input
                type="number"
                min={50}
                max={200}
                value={metroBpm}
                onChange={(e) => setMetroBpm(Math.max(50, Math.min(200, Number(e.target.value) || 110)))}
                className="w-16 bg-[#08080A] border border-white/15 rounded-md px-2 py-1 text-center font-mono text-white tabular-nums"
              />
            </label>
            <button
              type="button"
              onClick={() => setMetroRunning((r) => !r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                metroRunning
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                  : 'bg-white/10 text-white hover:bg-white/15 border border-white/15'
              }`}
            >
              {metroRunning ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{metroRunning ? 'Parar Metrônomo' : 'Metrônomo'}</span>
            </button>
          </div>
        </div>

        {/* Realistic Spatial Drum Kit + Drumstick Impact Overlay */}
        <div className="relative z-10 max-w-4xl mx-auto">
          <div className="relative w-full aspect-[16/10] min-h-[340px] sm:min-h-[450px]">
            {/* Chrome Hardware Rack Bar (Visual Depth) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-[24%] right-[24%] top-[24%] h-2 rounded-full bg-gradient-to-b from-zinc-200 via-zinc-500 to-zinc-800 opacity-55"
            />

            {/* Animated Virtual Drumstick Overlay */}
            {stickStrike && (
              <div
                key={stickStrike.seq}
                aria-hidden="true"
                className="pointer-events-none absolute z-30 w-24 sm:w-32 h-3 origin-left"
                style={{
                  left: PIECE_COORDS[stickStrike.piece].x,
                  top: PIECE_COORDS[stickStrike.piece].y,
                  transform:
                    stickStrike.hand === 'L'
                      ? 'translate(-85%, -40%) rotate(22deg)'
                      : 'translate(-15%, -40%) rotate(158deg)',
                  animation: 'drum-hit 130ms ease-out',
                }}
              >
                <div className="w-full h-2 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#FEF3C7] shadow-lg relative">
                  <span className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-2.5 rounded-full bg-[#FEF3C7]" />
                </div>
              </div>
            )}

            {/* Crash Cymbal */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerStrike('crash', e)}
              aria-label="Prato de Ataque (Crash)"
              className={`absolute left-[4%] top-[4%] w-[24%] aspect-square rounded-full flex flex-col items-center justify-center cursor-pointer transition-transform ${
                isHit('crash') ? 'animate-cymbal-wobble' : 'hover:scale-[1.02]'
              }`}
              style={{
                background:
                  'repeating-radial-gradient(circle, rgba(255,255,255,0.06) 0px, rgba(0,0,0,0.06) 2px, transparent 4px), radial-gradient(circle, #FEF3C7 4%, #D4AF37 18%, #92400E 55%, #B45309 82%, #78350F 100%)',
                boxShadow: isHit('crash')
                  ? '0 0 38px rgba(212, 175, 55, 0.65), inset 0 0 14px rgba(255,255,255,0.45)'
                  : '0 14px 28px rgba(0,0,0,0.7), inset 0 0 18px rgba(0,0,0,0.45)',
              }}
            >
              {isHit('crash') && (
                <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#FDE68A] animate-shockwave" />
              )}
              <span className="w-4 h-4 rounded-full bg-gradient-to-b from-white to-zinc-500 border-2 border-zinc-800 mb-1" />
              <span className="font-display text-xs sm:text-sm font-bold text-[#08080A] uppercase tracking-wider">
                Ataque
              </span>
              {showKeys && (
                <span className="text-[10px] font-mono font-bold bg-black/80 text-[#FDE68A] px-1.5 py-0.5 rounded mt-0.5">
                  E / C
                </span>
              )}
            </button>

            {/* Ride Cymbal */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerStrike('ride', e)}
              aria-label="Prato de Condução (Ride)"
              className={`absolute right-[3%] top-[3%] w-[26%] aspect-square rounded-full flex flex-col items-center justify-center cursor-pointer transition-transform ${
                isHit('ride') ? 'animate-cymbal-wobble' : 'hover:scale-[1.02]'
              }`}
              style={{
                background:
                  'repeating-radial-gradient(circle, rgba(255,255,255,0.06) 0px, rgba(0,0,0,0.06) 2px, transparent 4px), radial-gradient(circle, #FDE68A 5%, #CA8A04 20%, #854D0E 58%, #A16207 84%, #422006 100%)',
                boxShadow: isHit('ride')
                  ? '0 0 40px rgba(250, 204, 21, 0.55), inset 0 0 14px rgba(255,255,255,0.4)'
                  : '0 14px 28px rgba(0,0,0,0.7), inset 0 0 20px rgba(0,0,0,0.45)',
              }}
            >
              {isHit('ride') && (
                <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#FDE68A] animate-shockwave" />
              )}
              <span className="w-5 h-5 rounded-full bg-gradient-to-b from-white to-zinc-500 border-2 border-zinc-800 mb-1" />
              <span className="font-display text-xs sm:text-sm font-bold text-[#08080A] uppercase tracking-wider">
                Condução
              </span>
              {showKeys && (
                <span className="text-[10px] font-mono font-bold bg-black/80 text-[#FDE68A] px-1.5 py-0.5 rounded mt-0.5">
                  I / R
                </span>
              )}
            </button>

            {/* Tom 1 */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerStrike('tom1', e)}
              aria-label="Tom 1"
              className={`absolute left-[31%] top-[10%] w-[17%] aspect-square rounded-full flex flex-col items-center justify-center cursor-pointer border-[6px] border-zinc-300 ${
                isHit('tom1') ? 'animate-drum-hit' : 'hover:scale-[1.02]'
              }`}
              style={{
                background: 'radial-gradient(circle at 38% 35%, #FFFFFF 0%, #E2E8F0 60%, #94A3B8 100%)',
                boxShadow: isHit('tom1')
                  ? '0 0 30px rgba(212, 175, 55, 0.7), inset 0 0 18px rgba(0,0,0,0.22)'
                  : '0 14px 26px rgba(0,0,0,0.75), inset 0 4px 12px rgba(0,0,0,0.28)',
              }}
            >
              {isHit('tom1') && (
                <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#D4AF37] animate-shockwave" />
              )}
              <span className="font-display text-xs sm:text-sm font-bold text-zinc-900 uppercase">Tom 1</span>
              {showKeys && (
                <span className="text-[10px] font-mono font-bold bg-zinc-900 text-white px-1.5 py-0.5 rounded mt-0.5">
                  J / T
                </span>
              )}
            </button>

            {/* Tom 2 */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerStrike('tom2', e)}
              aria-label="Tom 2"
              className={`absolute right-[31%] top-[10%] w-[18.5%] aspect-square rounded-full flex flex-col items-center justify-center cursor-pointer border-[6px] border-zinc-300 ${
                isHit('tom2') ? 'animate-drum-hit' : 'hover:scale-[1.02]'
              }`}
              style={{
                background: 'radial-gradient(circle at 38% 35%, #FFFFFF 0%, #E2E8F0 60%, #94A3B8 100%)',
                boxShadow: isHit('tom2')
                  ? '0 0 30px rgba(212, 175, 55, 0.7), inset 0 0 18px rgba(0,0,0,0.22)'
                  : '0 14px 26px rgba(0,0,0,0.75), inset 0 4px 12px rgba(0,0,0,0.28)',
              }}
            >
              {isHit('tom2') && (
                <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#D4AF37] animate-shockwave" />
              )}
              <span className="font-display text-xs sm:text-sm font-bold text-zinc-900 uppercase">Tom 2</span>
              {showKeys && (
                <span className="text-[10px] font-mono font-bold bg-zinc-900 text-white px-1.5 py-0.5 rounded mt-0.5">
                  K / Y
                </span>
              )}
            </button>

            {/* Hi-Hat */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerStrike('hihat', e)}
              aria-label="Chimbal"
              className={`absolute left-[5%] top-[44%] w-[19%] aspect-square rounded-full flex flex-col items-center justify-center cursor-pointer ${
                isHit('hihat') ? 'animate-cymbal-wobble' : 'hover:scale-[1.02]'
              }`}
              style={{
                background:
                  'repeating-radial-gradient(circle, rgba(255,255,255,0.06) 0px, rgba(0,0,0,0.06) 2px, transparent 4px), radial-gradient(circle, #FEF08A 6%, #EAB308 24%, #A16207 62%, #713F12 100%)',
                boxShadow: isHit('hihat')
                  ? '0 0 32px rgba(234, 179, 8, 0.65)'
                  : '0 12px 24px rgba(0,0,0,0.7)',
              }}
            >
              {isHit('hihat') && (
                <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#FEF08A] animate-shockwave" />
              )}
              <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-b from-white to-zinc-600 border-2 border-zinc-900 mb-1" />
              <span className="font-display text-xs sm:text-sm font-bold text-[#08080A] uppercase">
                Chimbal
              </span>
              {showKeys && (
                <span className="text-[10px] font-mono font-bold bg-black/80 text-[#FDE68A] px-1.5 py-0.5 rounded mt-0.5">
                  D / H
                </span>
              )}
            </button>

            {/* Snare Drum */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerStrike('snare', e)}
              aria-label="Caixa"
              className={`absolute left-[22%] bottom-[8%] w-[21%] aspect-square rounded-full flex flex-col items-center justify-center cursor-pointer border-[7px] border-zinc-200 ${
                isHit('snare') ? 'animate-drum-hit' : 'hover:scale-[1.02]'
              }`}
              style={{
                background: 'radial-gradient(circle at 40% 35%, #FFFFFF 0%, #F1F5F9 58%, #CBD5E1 100%)',
                boxShadow: isHit('snare')
                  ? '0 0 36px rgba(255,255,255,0.75), inset 0 0 16px rgba(0,0,0,0.2)'
                  : '0 14px 28px rgba(0,0,0,0.8), inset 0 4px 12px rgba(0,0,0,0.22)',
              }}
            >
              {isHit('snare') && (
                <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-white animate-shockwave" />
              )}
              <span className="font-display text-sm sm:text-base font-bold text-zinc-900 uppercase">
                Caixa
              </span>
              {showKeys && (
                <span className="text-[10px] font-mono font-bold bg-zinc-900 text-[#FDE68A] px-1.5 py-0.5 rounded mt-0.5">
                  F / S
                </span>
              )}
            </button>

            {/* Kick / Bumbo */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerStrike('kick', e)}
              aria-label="Bumbo"
              className={`absolute left-[41%] bottom-[2%] w-[24%] aspect-square rounded-full flex flex-col items-center justify-center cursor-pointer border-[7px] border-[#D4AF37] ${
                isHit('kick') ? 'animate-drum-hit' : 'hover:scale-[1.02]'
              }`}
              style={{
                background: 'radial-gradient(circle at 42% 35%, #27272A 0%, #111216 62%, #050507 100%)',
                boxShadow: isHit('kick')
                  ? '0 0 45px rgba(212, 175, 55, 0.78)'
                  : '0 16px 34px rgba(0,0,0,0.9)',
              }}
            >
              {isHit('kick') && (
                <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#D4AF37] animate-shockwave" />
              )}
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#D4AF37]">JM DRUMS</span>
              <span className="font-display text-sm sm:text-lg font-bold text-white uppercase">
                Bumbo
              </span>
              {showKeys && (
                <span className="text-[10px] font-mono font-bold bg-[#D4AF37] text-[#08080A] px-2 py-0.5 rounded mt-1">
                  Espaço / B
                </span>
              )}
            </button>

            {/* Floor Tom / Surdo */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerStrike('floor', e)}
              aria-label="Surdo"
              className={`absolute right-[10%] bottom-[8%] w-[22.5%] aspect-square rounded-full flex flex-col items-center justify-center cursor-pointer border-[7px] border-zinc-300 ${
                isHit('floor') ? 'animate-drum-hit' : 'hover:scale-[1.02]'
              }`}
              style={{
                background: 'radial-gradient(circle at 38% 35%, #FFFFFF 0%, #E2E8F0 60%, #94A3B8 100%)',
                boxShadow: isHit('floor')
                  ? '0 0 34px rgba(212, 175, 55, 0.7)'
                  : '0 14px 28px rgba(0,0,0,0.8), inset 0 4px 12px rgba(0,0,0,0.22)',
              }}
            >
              {isHit('floor') && (
                <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#D4AF37] animate-shockwave" />
              )}
              <span className="font-display text-sm sm:text-base font-bold text-zinc-900 uppercase">
                Surdo
              </span>
              {showKeys && (
                <span className="text-[10px] font-mono font-bold bg-zinc-900 text-white px-1.5 py-0.5 rounded mt-0.5">
                  L / G
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Touch Pad Strip */}
        <div className="relative z-10 mt-6 pt-4 border-t border-white/10 grid grid-cols-4 sm:grid-cols-8 gap-2">
          {DRUM_PIECES.map((piece) => (
            <button
              key={piece.id}
              type="button"
              onPointerDown={() => triggerPiece(piece.id, 1.0)}
              className={`py-3 px-2 rounded-lg text-center border transition-colors cursor-pointer min-h-[44px] ${
                isHit(piece.id)
                  ? 'bg-[#D4AF37] text-[#08080A] border-[#FDE68A]'
                  : 'bg-[#14151A] text-zinc-200 border-white/10 hover:border-[#D4AF37]/50'
              }`}
            >
              <div className="text-xs font-semibold truncate">{piece.shortLabel}</div>
              <div className="text-[10px] font-mono opacity-75">{piece.keyHint}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Individual Mixer Drawer */}
      {showMixer && (
        <section className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-5 h-5 text-[#D4AF37]" />
              <h2 className="font-display text-xl font-semibold text-white">
                Mixer Individual de Volumes
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-zinc-400">Volume Geral</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={masterVol}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  drumEngine.setMasterVolume(v);
                  setMasterVol(v);
                }}
                className="w-32 accent-[#D4AF37]"
              />
              <span className="font-mono text-xs text-white tabular-nums w-10 text-right">
                {Math.round(masterVol * 100)}%
              </span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DRUM_PIECES.map((piece) => {
              const val = pieceVols[piece.id] ?? 0.85;
              return (
                <div key={piece.id} className="p-3.5 rounded-lg bg-[#0B0C10] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">{piece.label}</span>
                    <span className="font-mono text-[#FDE68A] tabular-nums">{Math.round(val * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.2}
                    step={0.05}
                    value={val}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      drumEngine.setPieceVolume(piece.id, v);
                      setPieceVols((prev) => ({ ...prev, [piece.id]: v }));
                    }}
                    className="w-full accent-[#D4AF37]"
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
