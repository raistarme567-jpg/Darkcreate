export interface SpeakOptions {
  rate?: number;
  volume?: number;
  pitch?: number;
}

class FireScriptSpeechService {
  private lastSpokenText = '';
  private lastSpokenAt = 0;

  speak(text: string, options: SpeakOptions = {}): { spoken: boolean; reason?: string } {
    const clean = text.trim();
    if (!clean) {
      return { spoken: false, reason: 'Empty speech text skipped.' };
    }

    const now = Date.now();
    // Anti-spam guard inside tight loops (ignore identical text repeated within 1200ms)
    if (clean === this.lastSpokenText && now - this.lastSpokenAt < 1200) {
      return { spoken: false, reason: 'Cooldown active for identical speech utterance.' };
    }
    this.lastSpokenText = clean;
    this.lastSpokenAt = now;

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return { spoken: false, reason: 'SpeechSynthesis API not available in this environment.' };
    }

    try {
      const synth = window.speechSynthesis;
      if (synth.speaking) {
        synth.cancel();
      }
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = Math.max(0.5, Math.min(2, options.rate ?? 1));
      utterance.volume = Math.max(0, Math.min(1, options.volume ?? 1));
      utterance.pitch = Math.max(0.5, Math.min(2, options.pitch ?? 1));
      synth.speak(utterance);
      return { spoken: true };
    } catch (err) {
      return {
        spoken: false,
        reason: err instanceof Error ? err.message : 'Speech playback blocked.',
      };
    }
  }

  stopAll() {
    this.lastSpokenText = '';
    this.lastSpokenAt = 0;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
}

export const fireScriptSpeechService = new FireScriptSpeechService();
