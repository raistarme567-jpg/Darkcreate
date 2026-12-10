import type { GameObject } from '../types/object';

export interface PresetAudioItem {
  id: string;
  name: string;
  category: 'Combat' | 'Movement' | 'UI' | 'Pickup';
  description: string;
}

export const PRESET_AUDIO_CATALOG: PresetAudioItem[] = [
  { id: 'jump', name: 'Jump', category: 'Movement', description: 'Crisp upward arcade jump sweep' },
  { id: 'footstep', name: 'Footstep', category: 'Movement', description: 'Soft low thud step SFX' },
  { id: 'laser', name: 'Laser', category: 'Combat', description: 'Sci-fi blaster bolt sweep' },
  { id: 'explosion', name: 'Explosion', category: 'Combat', description: 'Filtered white-noise boom' },
  { id: 'coin', name: 'Coin', category: 'Pickup', description: 'Dual-tone bright chime pickup' },
  { id: 'victory', name: 'Victory', category: 'Pickup', description: 'Rising celebratory triad arpeggio' },
  { id: 'click', name: 'Click', category: 'UI', description: 'Clean mechanical UI tap' },
  { id: 'alert', name: 'Alert', category: 'UI', description: 'Two-tone tactical alert' },
  { id: 'scope', name: 'Scope', category: 'Combat', description: 'Tactical optics lock chime' },
];

class ProceduralAudioService {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private masterVolume = 0.85;
  private weatherSource: AudioBufferSourceNode | null = null;
  private weatherGain: GainNode | null = null;
  private activeWeatherSound: string = 'none';

  setEnabled(val: boolean) {
    this.enabled = val;
    if (!val) {
      this.stopWeatherAmbience();
    }
  }

  setMasterVolume(vol: number) {
    this.masterVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.85));
    if (this.weatherGain && this.ctx) {
      this.weatherGain.gain.setValueAtTime(0.05 * this.masterVolume, this.ctx.currentTime);
    }
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  startWeatherAmbience(weather: 'rain' | 'autumn' | 'winter' | 'summer' | 'spring' | 'none') {
    if (weather === 'none' || weather === 'summer') {
      this.stopWeatherAmbience();
      return;
    }
    if (this.activeWeatherSound === weather && this.weatherSource) return;
    this.stopWeatherAmbience();
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const dur = 2.5;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = weather === 'rain' ? white * 0.35 + lastOut * 1.4 : lastOut * 2.2;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = weather === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.setValueAtTime(
        weather === 'rain' ? 1400 : weather === 'winter' ? 420 : weather === 'spring' ? 720 : 580,
        ctx.currentTime
      );
      filter.Q.setValueAtTime(weather === 'rain' ? 0.65 : 1.2, ctx.currentTime);

      const gain = ctx.createGain();
      const baseVol = weather === 'rain' ? 0.08 : weather === 'spring' ? 0.025 : 0.045;
      gain.gain.setValueAtTime(baseVol * this.masterVolume, ctx.currentTime);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.weatherSource = src;
      this.weatherGain = gain;
      this.activeWeatherSound = weather;
    } catch {
      // ignore audio init restrictions prior to gesture
    }
  }

  stopWeatherAmbience() {
    this.activeWeatherSound = 'none';
    if (this.weatherSource) {
      try {
        this.weatherSource.stop();
        this.weatherSource.disconnect();
      } catch {
        // ignore
      }
      this.weatherSource = null;
    }
    if (this.weatherGain) {
      try {
        this.weatherGain.disconnect();
      } catch {
        // ignore
      }
      this.weatherGain = null;
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || this.masterVolume <= 0.001 || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        this.ctx = new Ctor();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playEffect(type: 'jump' | 'step' | 'alert' | 'scope' | 'custom') {
    this.playPreset(type === 'step' ? 'footstep' : type === 'custom' ? 'click' : type);
  }

  playPreset(presetName: string): boolean {
    const key = presetName.trim().toLowerCase();
    const ctx = this.getContext();
    if (!ctx) return true; // Audio disabled gracefully counts as handled

    const now = ctx.currentTime;
    const v = this.masterVolume;

    const makeTone = (
      oscType: OscillatorType,
      f1: number,
      f2: number,
      duration: number,
      delay = 0,
      vol = 0.12
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = oscType;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(f1, now + delay);
      if (f2 !== f1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + delay + duration);
      }
      gain.gain.setValueAtTime(Math.max(0.001, vol * v), now + delay);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + duration);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.02);
    };

    switch (key) {
      case 'jump':
        makeTone('triangle', 220, 580, 0.17, 0, 0.14);
        return true;
      case 'scope':
        makeTone('sine', 680, 940, 0.09, 0, 0.09);
        return true;
      case 'alert':
        makeTone('sawtooth', 460, 320, 0.22, 0, 0.1);
        return true;
      case 'laser':
        makeTone('sawtooth', 980, 140, 0.18, 0, 0.12);
        return true;
      case 'coin':
        makeTone('sine', 988, 988, 0.07, 0, 0.12);
        makeTone('sine', 1318, 1318, 0.18, 0.07, 0.12);
        return true;
      case 'victory':
        makeTone('triangle', 523.25, 523.25, 0.12, 0, 0.12);
        makeTone('triangle', 659.25, 659.25, 0.12, 0.11, 0.12);
        makeTone('triangle', 783.99, 1046.5, 0.28, 0.22, 0.14);
        return true;
      case 'click':
        makeTone('square', 720, 340, 0.04, 0, 0.07);
        return true;
      case 'footstep':
      case 'step':
        makeTone('sine', 150, 75, 0.07, 0, 0.08);
        return true;
      case 'explosion': {
        const bufferSize = Math.floor(ctx.sampleRate * 0.35);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        filter.frequency.exponentialRampToValueAtTime(70, now + 0.32);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.28 * v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
        return true;
      }
      default:
        return false;
    }
  }

  playCustomDataUrl(dataUrl: string): boolean {
    if (!this.enabled || typeof Audio === 'undefined') return true;
    try {
      const audio = new Audio(dataUrl);
      audio.volume = this.masterVolume;
      audio.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  playNamedAudio(
    audioName: string,
    sceneObjects: GameObject[]
  ): { played: boolean; reason?: string } {
    const clean = audioName.trim();
    if (!clean) {
      return { played: false, reason: 'Audio name cannot be empty.' };
    }

    const lower = clean.toLowerCase();
    const matchedObj = sceneObjects.find(
      (o) => o.type === 'audio_sfx' && o.name.trim().toLowerCase() === lower
    );

    if (matchedObj) {
      if (matchedObj.audioDataUrl) {
        const ok = this.playCustomDataUrl(matchedObj.audioDataUrl);
        return ok
          ? { played: true }
          : { played: false, reason: `Failed to play audio file on "${matchedObj.name}".` };
      }
      const presetKey = matchedObj.audioPreset || matchedObj.audioType || 'click';
      this.playPreset(presetKey);
      return { played: true };
    }

    const preset = PRESET_AUDIO_CATALOG.find(
      (p) => p.id.toLowerCase() === lower || p.name.toLowerCase() === lower
    );
    if (preset) {
      this.playPreset(preset.id);
      return { played: true };
    }

    return {
      played: false,
      reason: `Audio "${clean}" not found in Scene Audio Library or Direct Presets.`,
    };
  }
}

export const audioService = new ProceduralAudioService();
