import { DrumPieceId } from '../types/game';

/**
 * General MIDI Drum Map (Channel 10 / Note 35..59) -> JM DRUMS Piece ID
 */
const MIDI_NOTE_MAP: Record<number, { piece: DrumPieceId; hihatOpen?: boolean }> = {
  35: { piece: 'kick' },
  36: { piece: 'kick' },
  37: { piece: 'snare' },
  38: { piece: 'snare' },
  39: { piece: 'snare' },
  40: { piece: 'snare' },
  41: { piece: 'floor' },
  42: { piece: 'hihat', hihatOpen: false },
  43: { piece: 'floor' },
  44: { piece: 'hihat', hihatOpen: false },
  45: { piece: 'tom2' },
  46: { piece: 'hihat', hihatOpen: true },
  47: { piece: 'tom2' },
  48: { piece: 'tom1' },
  49: { piece: 'crash' },
  50: { piece: 'tom1' },
  51: { piece: 'ride' },
  52: { piece: 'crash' },
  53: { piece: 'ride' },
  55: { piece: 'crash' },
  57: { piece: 'crash' },
  59: { piece: 'ride' },
};

export interface MidiStatus {
  supported: boolean;
  connectedDevices: string[];
  error?: string;
}

export async function connectMidiDrums(
  onHit: (piece: DrumPieceId, velocity: number, hihatOpen?: boolean) => void
): Promise<{ status: MidiStatus; disconnect: () => void }> {
  const nav = navigator as Navigator & {
    requestMIDIAccess?: (options?: { sysex?: boolean }) => Promise<MIDIAccess>;
  };

  if (typeof nav.requestMIDIAccess !== 'function') {
    return {
      status: {
        supported: false,
        connectedDevices: [],
        error: 'Este navegador não suporta Web MIDI API (use Chrome, Edge ou Opera no desktop/Android).',
      },
      disconnect: () => {},
    };
  }

  try {
    const access = await nav.requestMIDIAccess({ sysex: false });
    const devices: string[] = [];

    const bindInputs = () => {
      devices.length = 0;
      access.inputs.forEach((input) => {
        devices.push(input.name || 'Controlador MIDI');
        input.onmidimessage = (event: MIDIMessageEvent) => {
          const data = event.data;
          if (!data || data.length < 3) return;
          const statusByte = data[0] & 0xf0;
          const note = data[1];
          const rawVelocity = data[2];

          // Note On with velocity > 0
          if (statusByte === 0x90 && rawVelocity > 0) {
            const mapped = MIDI_NOTE_MAP[note];
            if (mapped) {
              const normalizedVel = Math.max(0.2, Math.min(1.15, (rawVelocity / 127) * 1.15));
              onHit(mapped.piece, normalizedVel, mapped.hihatOpen);
            }
          }
        };
      });
    };

    bindInputs();

    return {
      status: {
        supported: true,
        connectedDevices: [...devices],
      },
      disconnect: () => {
        access.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
      },
    };
  } catch {
    return {
      status: {
        supported: true,
        connectedDevices: [],
        error: 'Permissão MIDI negada ou nenhum dispositivo detectado.',
      },
      disconnect: () => {},
    };
  }
}
