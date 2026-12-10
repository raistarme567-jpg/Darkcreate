import React, { useEffect, useState } from 'react';
import { Bot, Check, Layers, Loader2, Shield, Sparkles, Terminal, X } from 'lucide-react';
import {
  FLAI_WORKER_COUNT,
  flaiConnectorService,
  type FlaiPoolMetrics,
  type FlaiTaskResponse,
  type FlaiTaskType,
} from '../../services/FlaiConnectorService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const GeminiAssistantModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.aiAssistantOpen);
  const setAiAssistantOpen = useRuntimeStore((s) => s.setAiAssistantOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const selectedObj = useSceneStore((s) => s.getSelectedObject());
  const updateObjectScript = useSceneStore((s) => s.updateObjectScript);
  const activeScene = useSceneStore((s) => s.getActiveScene());

  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const userAiProvider = usePlatformStore((s) => s.userAiProvider);

  const [taskType, setTaskType] = useState<FlaiTaskType>('firescript_code');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [responses, setResponses] = useState<FlaiTaskResponse[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<FlaiPoolMetrics>(() => flaiConnectorService.getMetrics());

  useEffect(() => {
    setMetrics(flaiConnectorService.getMetrics());
    return flaiConnectorService.subscribe(() => {
      setMetrics(flaiConnectorService.getMetrics());
    });
  }, []);

  if (!isOpen) return null;

  const buildContext = () =>
    selectedObj
      ? `Active Scene: ${activeScene.name} (${activeScene.type})\nSelected Object: ${selectedObj.name} (${selectedObj.type})\nFireScript:\n${selectedObj.fireScript}`
      : `Active Scene: ${activeScene.name} (${activeScene.type}), Objects: ${activeScene.objects.length}`;

  const handleRunFlai = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const defaultPrompts: Record<FlaiTaskType, string> = {
        firescript_code: 'Write clean FireScript movement, jump, and hit behavior for this object.',
        game_architecture: 'Explain how to structure scenes, camera follow, and controls for a smooth game.',
        quiz_app_builder: 'Suggest a structured 3-level Quiz Game + Navigation Drawer layout.',
        model_guidance: 'Explain importing 3D models, Loop segments, and keeping FPS stable.',
      };

      const res = await flaiConnectorService.askFlai({
        taskType,
        prompt: prompt.trim() || defaultPrompts[taskType],
        projectContext: buildContext(),
        userAiProvider,
        profileName: creatorProfile.name,
      });
      setResponses([res]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'FLAI request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRunParallelPool = async () => {
    setBatchLoading(true);
    setErrorMsg(null);
    try {
      const ctx = buildContext();
      const results = await flaiConnectorService.runParallelTasks([
        {
          taskType: 'firescript_code',
          prompt: prompt.trim()
            ? `${prompt.trim()} — Generate compact FireScript`
            : 'Write concise FireScript start and joystick movement logic.',
          projectContext: ctx,
          userAiProvider,
          profileName: creatorProfile.name,
        },
        {
          taskType: 'game_architecture',
          prompt: `List 3 concise scene optimization tips for ${activeScene.type.toUpperCase()} scene "${activeScene.name}".`,
          projectContext: ctx,
          userAiProvider,
          profileName: creatorProfile.name,
        },
        {
          taskType: 'model_guidance',
          prompt: 'Give 3 quick steps for organizing staging sprites/models and loop segments.',
          projectContext: ctx,
          userAiProvider,
          profileName: creatorProfile.name,
        },
      ]);
      setResponses(results);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Parallel FLAI batch failed.');
    } finally {
      setBatchLoading(false);
    }
  };

  const handleApplyToScript = (scriptText: string) => {
    if (!selectedObj || !scriptText.trim()) return;
    updateObjectScript(selectedObj.id, scriptText.trim());
    showToast(`FLAI applied FireScript to "${selectedObj.name}".`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#0F141E] border border-[#242C3D] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#242C3D] bg-[#141A26]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-300 shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">
                FLAI · {FLAI_WORKER_COUNT}-Worker AI Connector
              </h2>
              <p className="text-[11px] text-slate-400 truncate tabular-nums">
                {metrics.totalWorkers} Worker Pool · {metrics.activeWorkers} Active ·{' '}
                {metrics.completedTasks} Done · {metrics.totalActiveSeconds}s Used
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAiAssistantOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Isolation & Scope Strip */}
          <div className="px-3 py-2 rounded-lg bg-[#141A27] border border-[#242E42] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Security Guard runs separately · Scope locked to profile:{' '}
                <strong className="text-white">{creatorProfile.name}</strong>
              </span>
            </span>
            <span className="text-indigo-300 font-medium">
              {userAiProvider.enabled && userAiProvider.providerMode === 'custom_agent' && userAiProvider.endpointUrl
                ? `Provider: ${userAiProvider.agentName}`
                : 'Provider: FLAI Gemini Core'}
            </span>
          </div>

          {/* Task Mode Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                ['firescript_code', 'FireScript Code'],
                ['game_architecture', '2D/3D Game Guide'],
                ['quiz_app_builder', 'Quiz & App Guide'],
                ['model_guidance', 'Models & Staging'],
              ] as [FlaiTaskType, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTaskType(id)}
                className={`py-2 px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                  taskType === id
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                    : 'bg-[#161B26] border-[#242C3D] text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask FLAI to write FireScript code, structure a 2D/3D game, design Quiz levels, or organize imported models..."
            className="w-full bg-[#161B26] border border-[#2A3347] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 truncate">
              {selectedObj ? `Target: ${selectedObj.name}` : `Scene: ${activeScene.name}`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunParallelPool}
                disabled={loading || batchLoading}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A2133] hover:bg-[#232D44] border border-[#2C3752] disabled:opacity-50 text-xs font-medium text-slate-200 whitespace-nowrap"
              >
                {batchLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span>Run 3 Workers Parallel</span>
              </button>
              <button
                type="button"
                onClick={handleRunFlai}
                disabled={loading || batchLoading}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap"
              >
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Ask FLAI</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          {responses.length > 0 && (
            <div className="space-y-3">
              {responses.map((res, idx) => (
                <div key={`${res.workerId}_${idx}`} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1.5 tabular-nums">
                      <Terminal className="w-3 h-3 text-cyan-400" />
                      <span>
                        {res.workerId} · {res.taskType} · {res.providerUsed} · {res.durationMs}ms
                      </span>
                    </span>
                    {res.taskType === 'firescript_code' && selectedObj && (
                      <button
                        type="button"
                        onClick={() => handleApplyToScript(res.result)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 whitespace-nowrap"
                      >
                        <Check className="w-3 h-3" />
                        <span>Apply to {selectedObj.name}</span>
                      </button>
                    )}
                  </div>
                  <pre className="p-3 rounded-lg bg-[#090D14] border border-[#242C3D] text-xs font-mono text-cyan-200 max-h-56 overflow-auto whitespace-pre-wrap">
                    {res.result}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
