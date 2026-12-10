import React, { useEffect, useRef, useState } from 'react';
import { Languages, Mic, MicOff, X } from 'lucide-react';
import { resolveWebSocketUrl } from '../../services/BackendHandshakeAndTimerService';
import { useRuntimeStore } from '../../store/runtimeStore';

const TARGET_LANGUAGES = [
  { code: 'en', label: 'English (en)' },
  { code: 'hi', label: 'Hindi (hi)' },
  { code: 'es', label: 'Spanish (es)' },
  { code: 'fr', label: 'French (fr)' },
  { code: 'de', label: 'German (de)' },
  { code: 'ja', label: 'Japanese (ja)' },
  { code: 'ar', label: 'Arabic (ar)' },
  { code: 'zh', label: 'Chinese (zh)' },
];

function float32ToPcm16Base64(float32: Float32Array): string {
  const buf = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(len / 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true) / 32768;
  }
  return samples;
}

export const LiveTranslatorModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isTranslateOpen);
  const setOpen = useRuntimeStore((s) => s.setTranslateOpen);

  const [targetLang, setTargetLang] = useState('en');
  const [active, setActive] = useState(false);
  const [statusText, setStatusText] = useState('Ready to translate live speech');
  const [inputTranscript, setInputTranscript] = useState('');
  const [outputTranscript, setOutputTranscript] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  const stopSession = () => {
    setActive(false);
    setStatusText('Session stopped');
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    nextStartTimeRef.current = 0;
  };

  useEffect(() => {
    if (!isOpen && active) {
      stopSession();
    }
  }, [isOpen, active]);

  const startSession = async () => {
    setErrorMsg(null);
    setInputTranscript('');
    setOutputTranscript('');
    setStatusText('Connecting to live translator...');

    try {
      const ws = new WebSocket(
        resolveWebSocketUrl(`/ws/live-translate?targetLang=${encodeURIComponent(targetLang)}`)
      );
      wsRef.current = ws;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      source.connect(processor);
      processor.connect(inputCtx.destination);

      processor.onaudioprocess = (e) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
        const pcmBase64 = float32ToPcm16Base64(e.inputBuffer.getChannelData(0));
        wsRef.current.send(JSON.stringify({ audio: pcmBase64 }));
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data as string) as {
          status?: string;
          error?: string;
          inputTranscript?: string;
          outputTranscript?: string;
          audio?: string;
          interrupted?: boolean;
        };

        if (msg.error) {
          setErrorMsg(msg.error);
          stopSession();
          return;
        }

        if (msg.status === 'connected') {
          setActive(true);
          setStatusText('Listening & translating live...');
        }

        if (msg.inputTranscript) {
          setInputTranscript((prev) => `${prev} ${msg.inputTranscript}`.trim());
        }
        if (msg.outputTranscript) {
          setOutputTranscript((prev) => `${prev} ${msg.outputTranscript}`.trim());
        }

        if (msg.interrupted && outputCtxRef.current) {
          nextStartTimeRef.current = outputCtxRef.current.currentTime;
        }

        if (msg.audio && outputCtxRef.current) {
          const ctx = outputCtxRef.current;
          const samples = pcm16Base64ToFloat32(msg.audio);
          const audioBuf = ctx.createBuffer(1, samples.length, 24000);
          audioBuf.copyToChannel(new Float32Array(samples), 0);
          const bufSource = ctx.createBufferSource();
          bufSource.buffer = audioBuf;
          bufSource.connect(ctx.destination);
          const startAt = Math.max(ctx.currentTime, nextStartTimeRef.current);
          bufSource.start(startAt);
          nextStartTimeRef.current = startAt + audioBuf.duration;
        }
      };

      ws.onerror = () => {
        setErrorMsg('WebSocket connection failed.');
        stopSession();
      };
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Microphone or live translation failed.'
      );
      stopSession();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#131722] border border-[#283146] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#21283A] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Languages className="w-4 h-4 text-cyan-400" />
            <span>Live Voice Translator</span>
          </h3>
          <button
            type="button"
            onClick={() => {
              stopSession();
              setOpen(false);
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between gap-3">
            <label className="text-slate-300 font-medium">Translate To:</label>
            <select
              disabled={active}
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="flex-1 bg-[#0B0D12] border border-[#252D3F] rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
            >
              {TARGET_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between bg-[#0D1018] border border-[#21283A] rounded-xl p-3">
            <span className="text-slate-300">{statusText}</span>
            <button
              type="button"
              onClick={active ? stopSession : startSession}
              className={`px-3.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 ${
                active
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-white'
              }`}
            >
              {active ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{active ? 'Stop Mic' : 'Start Live'}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="space-y-2">
            <div className="bg-[#0B0D12] border border-[#202738] rounded-xl p-3">
              <div className="text-[10px] uppercase text-slate-400 mb-1">Spoken Input</div>
              <div className="text-slate-200 min-h-[36px]">
                {inputTranscript || 'Waiting for microphone audio...'}
              </div>
            </div>
            <div className="bg-[#0B0D12] border border-[#202738] rounded-xl p-3">
              <div className="text-[10px] uppercase text-cyan-400 mb-1">Translated Output</div>
              <div className="text-cyan-100 min-h-[36px]">
                {outputTranscript || 'Translated speech & audio will appear here.'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
