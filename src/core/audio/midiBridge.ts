export interface MidiDeviceSummary {
  id: string;
  name: string;
  manufacturer: string;
  type: 'input' | 'output';
}

type NoteOnCallback = (midiNote: number, velocity: number) => void;

class WebMidiBridge {
  private access: MIDIAccess | null = null;
  private noteListeners = new Set<NoteOnCallback>();
  private deviceListeners = new Set<() => void>();

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  async connect(): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      this.access = await navigator.requestMIDIAccess();
      this.bindInputs();
      this.access.onstatechange = () => {
        this.bindInputs();
        for (const cb of this.deviceListeners) cb();
      };
      for (const cb of this.deviceListeners) cb();
      return true;
    } catch (err) {
      console.warn('[WebMIDI] Access denied or unavailable:', err);
      return false;
    }
  }

  private bindInputs(): void {
    if (!this.access) return;
    for (const input of this.access.inputs.values()) {
      input.onmidimessage = (event: MIDIMessageEvent) => {
        const data = event.data;
        if (!data || data.length < 3) return;
        const status = data[0] & 0xf0;
        const note = data[1];
        const velocity = data[2];
        // Note On (0x90) with velocity > 0
        if (status === 0x90 && velocity > 0) {
          for (const cb of this.noteListeners) cb(note, velocity);
        }
      };
    }
  }

  getDevices(): MidiDeviceSummary[] {
    if (!this.access) return [];
    const devices: MidiDeviceSummary[] = [];
    for (const input of this.access.inputs.values()) {
      devices.push({
        id: input.id,
        name: input.name || 'MIDI Input',
        manufacturer: input.manufacturer || '',
        type: 'input',
      });
    }
    for (const output of this.access.outputs.values()) {
      devices.push({
        id: output.id,
        name: output.name || 'MIDI Output',
        manufacturer: output.manufacturer || '',
        type: 'output',
      });
    }
    return devices;
  }

  sendNotePreview(midiNote: number, durationMs = 350): void {
    if (!this.access) return;
    for (const output of this.access.outputs.values()) {
      output.send([0x90, midiNote, 96]);
      setTimeout(() => {
        output.send([0x80, midiNote, 0]);
      }, durationMs);
    }
  }

  onNoteOn(cb: NoteOnCallback): () => void {
    this.noteListeners.add(cb);
    return () => this.noteListeners.delete(cb);
  }

  onDevicesChanged(cb: () => void): () => void {
    this.deviceListeners.add(cb);
    return () => this.deviceListeners.delete(cb);
  }
}

export const midiBridge = new WebMidiBridge();

