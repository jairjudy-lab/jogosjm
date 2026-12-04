import { DifficultyLevel, DrumPieceId, MusicStyle } from '../types/game';

export interface RhythmNote {
  timeSec: number;
  piece: DrumPieceId;
}

export interface RhythmTrackMeta {
  style: MusicStyle;
  title: string;
  subtitle: string;
  defaultBpm: number;
  bars: number;
  timeSignature: '4/4' | '12/8';
  rootHz: number;
  chordProgressionHz: number[];
}

export const RHYTHM_TRACKS: RhythmTrackMeta[] = [
  {
    style: 'Rock',
    title: 'Arena Voltage',
    subtitle: 'Backbeat clássico com condução firme e viradas de palco',
    defaultBpm: 114,
    bars: 16,
    timeSignature: '4/4',
    rootHz: 82.41, // E2
    chordProgressionHz: [82.41, 110.0, 98.0, 82.41],
  },
  {
    style: 'Metal',
    title: 'Iron Precision',
    subtitle: 'Bumbo articulado, acentos de prato e pressão constante',
    defaultBpm: 138,
    bars: 16,
    timeSignature: '4/4',
    rootHz: 73.42, // D2
    chordProgressionHz: [73.42, 87.31, 82.41, 73.42],
  },
  {
    style: 'Blues',
    title: 'Midnight Shuffle',
    subtitle: 'Balanço shuffle no chimbal e dinâmica de caixa expressiva',
    defaultBpm: 88,
    bars: 12,
    timeSignature: '4/4',
    rootHz: 110.0, // A2
    chordProgressionHz: [110.0, 146.83, 110.0, 164.81],
  },
  {
    style: 'Jazz',
    title: 'Blue Velvet Ride',
    subtitle: 'Condução swing no ride com acentuação leve de chimbal',
    defaultBpm: 126,
    bars: 16,
    timeSignature: '4/4',
    rootHz: 98.0, // G2
    chordProgressionHz: [98.0, 130.81, 146.83, 98.0],
  },
  {
    style: 'Funk',
    title: 'Pocket Groove 77',
    subtitle: 'Síncope no bumbo, caixa no tempo e acentos de chimbal',
    defaultBpm: 102,
    bars: 16,
    timeSignature: '4/4',
    rootHz: 82.41, // E2
    chordProgressionHz: [82.41, 82.41, 98.0, 110.0],
  },
  {
    style: 'Samba',
    title: 'Partido do ABC',
    subtitle: 'Cadência brasileira entre surdo, caixa sincopada e condução',
    defaultBpm: 106,
    bars: 16,
    timeSignature: '4/4',
    rootHz: 92.5, // F#2
    chordProgressionHz: [92.5, 123.47, 110.0, 92.5],
  },
  {
    style: 'Pop',
    title: 'Neon Stadium',
    subtitle: 'Pulsação limpa four-on-the-floor com viradas melódicas',
    defaultBpm: 118,
    bars: 16,
    timeSignature: '4/4',
    rootHz: 130.81, // C3
    chordProgressionHz: [130.81, 98.0, 110.0, 87.31],
  },
];

export const DIFFICULTY_CONFIG: Record<
  DifficultyLevel,
  { label: string; description: string; scrollSpeedPxPerSec: number; hitWindowMs: number; scoreBonus: number }
> = {
  iniciante: {
    label: 'Iniciante',
    description: 'Bumbo, caixa e chimbal em andamento confortável',
    scrollSpeedPxPerSec: 270,
    hitWindowMs: 160,
    scoreBonus: 1,
  },
  intermediario: {
    label: 'Intermediário',
    description: 'Adiciona Tom 1, prato de ataque e síncopes',
    scrollSpeedPxPerSec: 320,
    hitWindowMs: 145,
    scoreBonus: 1.25,
  },
  avancado: {
    label: 'Avançado',
    description: 'Grooves completos com Tom 2, Surdo e Condução',
    scrollSpeedPxPerSec: 380,
    hitWindowMs: 135,
    scoreBonus: 1.5,
  },
  profissional: {
    label: 'Profissional',
    description: 'Padrões sincopados rápidos, bumbos duplos e viradas',
    scrollSpeedPxPerSec: 440,
    hitWindowMs: 120,
    scoreBonus: 1.8,
  },
  lenda: {
    label: 'Lenda da Bateria',
    description: 'Máxima densidade rítmica pelos 8 corpos da bateria',
    scrollSpeedPxPerSec: 500,
    hitWindowMs: 110,
    scoreBonus: 2.2,
  },
};

/**
 * Generates deterministic, musical drum charts synced to BPM & style & difficulty.
 * Includes a 2-second lead-in so the first notes descend smoothly into the hit line.
 */
export function generateRhythmChart(
  style: MusicStyle,
  difficulty: DifficultyLevel,
  bpm: number
): { notes: RhythmNote[]; totalDurationSec: number } {
  const track = RHYTHM_TRACKS.find((t) => t.style === style) ?? RHYTHM_TRACKS[0];
  const beatSec = 60 / bpm;
  const sixteenth = beatSec / 4;
  const leadInSec = 2.2;
  const notes: RhythmNote[] = [];

  const allowTom1 = difficulty !== 'iniciante';
  const allowCrash = difficulty !== 'iniciante';
  const allowRide = difficulty === 'avancado' || difficulty === 'profissional' || difficulty === 'lenda';
  const allowTom2Floor = difficulty === 'avancado' || difficulty === 'profissional' || difficulty === 'lenda';
  const allowFastSubdivisions = difficulty === 'profissional' || difficulty === 'lenda';
  const isLegend = difficulty === 'lenda';

  const addNote = (bar: number, step16: number, piece: DrumPieceId) => {
    const timeSec = leadInSec + (bar * 16 + step16) * sixteenth;
    notes.push({ timeSec, piece });
  };

  for (let bar = 0; bar < track.bars; bar++) {
    const isPhraseStart = bar % 4 === 0;
    const isFillBar = bar % 4 === 3;

    // Crash on phrase starts
    if (allowCrash && isPhraseStart) {
      addNote(bar, 0, 'crash');
    }

    if (style === 'Rock' || style === 'Pop') {
      // Kick & Snare foundation
      addNote(bar, 0, 'kick');
      addNote(bar, 4, 'snare');
      addNote(bar, 8, 'kick');
      if (style === 'Pop' || difficulty !== 'iniciante') {
        addNote(bar, 10, 'kick');
      }
      addNote(bar, 12, 'snare');

      // Hats or Ride
      const cymbal: DrumPieceId = allowRide && bar >= 8 && bar < 12 ? 'ride' : 'hihat';
      for (let s = 0; s < 16; s += difficulty === 'iniciante' ? 4 : 2) {
        if (s === 0 && allowCrash && isPhraseStart) continue;
        if (isFillBar && s >= 12) continue;
        addNote(bar, s, cymbal);
      }

      if (allowFastSubdivisions && !isFillBar) {
        addNote(bar, 6, 'kick');
      }
    } else if (style === 'Metal') {
      addNote(bar, 0, 'kick');
      addNote(bar, 4, 'snare');
      addNote(bar, 8, 'kick');
      addNote(bar, 12, 'snare');
      if (difficulty !== 'iniciante') {
        addNote(bar, 2, 'kick');
        addNote(bar, 10, 'kick');
      }
      if (allowFastSubdivisions) {
        addNote(bar, 6, 'kick');
        addNote(bar, 14, 'kick');
      }
      const metalCymbal: DrumPieceId = allowRide && bar >= 4 && bar < 8 ? 'ride' : 'hihat';
      for (let s = 0; s < 16; s += 2) {
        if (s === 0 && allowCrash && isPhraseStart) continue;
        if (isFillBar && s >= 12) continue;
        addNote(bar, s, metalCymbal);
      }
    } else if (style === 'Funk') {
      addNote(bar, 0, 'kick');
      addNote(bar, 4, 'snare');
      addNote(bar, 10, 'kick');
      addNote(bar, 12, 'snare');
      if (difficulty !== 'iniciante') {
        addNote(bar, 3, 'kick');
        addNote(bar, 7, 'snare');
      }
      for (let s = 0; s < 16; s += 2) {
        if (isFillBar && s >= 12) continue;
        if (s === 0 && allowCrash && isPhraseStart) continue;
        addNote(bar, s, 'hihat');
      }
      if (isLegend && !isFillBar) {
        addNote(bar, 9, 'hihat');
        addNote(bar, 15, 'snare');
      }
    } else if (style === 'Samba') {
      // Surdo/Kick foundation + syncopated caixa
      addNote(bar, 0, 'kick');
      addNote(bar, 8, 'kick');
      if (allowTom2Floor) {
        addNote(bar, 4, 'floor');
        addNote(bar, 12, 'floor');
      }
      addNote(bar, 3, 'snare');
      addNote(bar, 6, 'snare');
      addNote(bar, 10, 'snare');
      addNote(bar, 14, 'snare');
      const sambaTop: DrumPieceId = allowRide ? 'ride' : 'hihat';
      for (let s = 0; s < 16; s += difficulty === 'iniciante' ? 4 : 2) {
        if (isFillBar && s >= 12) continue;
        addNote(bar, s, sambaTop);
      }
    } else if (style === 'Jazz' || style === 'Blues') {
      const mainCymbal: DrumPieceId = style === 'Jazz' && allowRide ? 'ride' : 'hihat';
      addNote(bar, 0, 'kick');
      addNote(bar, 8, 'kick');
      addNote(bar, 4, 'snare');
      addNote(bar, 12, 'snare');
      for (let s = 0; s < 16; s += 4) {
        if (isFillBar && s >= 12) continue;
        addNote(bar, s, mainCymbal);
      }
      if (difficulty !== 'iniciante') {
        // Swing skip note
        addNote(bar, 7, mainCymbal);
        addNote(bar, 15, mainCymbal);
      }
    }

    // Musical fills every 4th bar
    if (isFillBar) {
      if (allowTom1 && !allowTom2Floor) {
        addNote(bar, 12, 'snare');
        addNote(bar, 14, 'tom1');
      } else if (allowTom2Floor) {
        addNote(bar, 12, 'snare');
        addNote(bar, 13, allowFastSubdivisions ? 'tom1' : 'snare');
        addNote(bar, 14, 'tom2');
        addNote(bar, 15, isLegend ? 'floor' : 'floor');
      }
    }
  }

  // Final ending hit
  const endBar = track.bars;
  addNote(endBar, 0, 'kick');
  addNote(endBar, 0, allowCrash ? 'crash' : 'hihat');

  // Deduplicate identical (timeSec, piece)
  const seen = new Set<string>();
  const uniqueNotes = notes
    .filter((n) => {
      const key = `${n.timeSec.toFixed(4)}-${n.piece}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.timeSec - b.timeSec);

  const totalDurationSec = leadInSec + track.bars * 16 * sixteenth + 1.8;
  return { notes: uniqueNotes, totalDurationSec };
}
