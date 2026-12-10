import React, { useMemo, useState } from 'react';
import { Box, Check, EyeOff, Layers, Link2, MonitorPlay, X } from 'lucide-react';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const Connect2DModal: React.FC = () => {
  const modalObjId = useRuntimeStore((s) => s.connectModalObjectId);
  const setModalObjId = useRuntimeStore((s) => s.setConnectModalObjectId);
  const showToast = useRuntimeStore((s) => s.showToast);

  const project = useSceneStore((s) => s.project);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const linkControlTo3dScene = useSceneStore((s) => s.linkControlTo3dScene);

  const sourceObj = useMemo(() => {
    if (!modalObjId) return null;
    for (const s of project.scenes) {
      const found = s.objects.find((o) => o.id === modalObjId);
      if (found) return found;
    }
    return null;
  }, [modalObjId, project.scenes]);

  const scenes3D = useMemo(
    () => project.scenes.filter((s) => s.type === '3d'),
    [project.scenes]
  );

  const [selectedMode, setSelectedMode] = useState<'connect' | 'on_screen'>(
    sourceObj?.linkMode === 'connect' ? 'connect' : 'on_screen'
  );
  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    sourceObj?.linked3dSceneId || scenes3D[0]?.id || ''
  );
  const [selectedCharId, setSelectedCharId] = useState<string>(
    sourceObj?.attachedTo || ''
  );

  if (!modalObjId || !sourceObj) return null;

  const targetScene = scenes3D.find((s) => s.id === selectedSceneId) || scenes3D[0];
  const candidateTargets = targetScene
    ? targetScene.objects.filter(
        (o) =>
          o.type === 'character_3d' ||
          o.type === 'enemy_3d' ||
          o.type === 'model_3d' ||
          o.type === 'cube' ||
          o.type === 'camera_loop' ||
          o.type === 'camera_main'
      )
    : [];

  const handleApply = () => {
    if (!targetScene) {
      showToast('Create a 3D Scene first to link this 2D control.');
      return;
    }
    linkControlTo3dScene(
      sourceObj.id,
      targetScene.id,
      selectedMode,
      selectedCharId || null
    );
    showToast(
      selectedMode === 'on_screen'
        ? `Connected "${sourceObj.name}" + On Screen Overlay -> ${targetScene.name}.`
        : `Connected "${sourceObj.name}" logic silently -> ${targetScene.name}.`
    );
    setModalObjId(null);
  };

  const handleDisconnect = () => {
    linkControlTo3dScene(sourceObj.id, null, 'none', null);
    showToast(`Disconnected "${sourceObj.name}" from 3D scenes.`);
    setModalObjId(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#121620] border border-[#273044] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#21283A] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Link2 className="w-4 h-4 text-cyan-400" />
              <span>2D Control Connection · {sourceObj.name}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Keep 3D editing clean while wiring 2D controls, FPS, or logic into Play Mode
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalObjId(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Two Connection Modes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSelectedMode('connect')}
              className={`p-3.5 rounded-xl border text-left transition-colors ${
                selectedMode === 'connect'
                  ? 'bg-indigo-600/20 border-indigo-500 text-white'
                  : 'bg-[#161B27] border-[#252D40] text-slate-300 hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold flex items-center gap-1.5 text-indigo-300">
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>1. Connect (Logic Only)</span>
                </span>
                {selectedMode === 'connect' && <Check className="w-3.5 h-3.5 text-indigo-400" />}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Connects FireScript &amp; target logic to the selected 3D scene silently in the background without showing HUD clutter.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedMode('on_screen')}
              className={`p-3.5 rounded-xl border text-left transition-colors ${
                selectedMode === 'on_screen'
                  ? 'bg-cyan-600/20 border-cyan-500 text-white'
                  : 'bg-[#161B27] border-[#252D40] text-slate-300 hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold flex items-center gap-1.5 text-cyan-300">
                  <MonitorPlay className="w-3.5 h-3.5" />
                  <span>2. Connect + On Screen</span>
                </span>
                {selectedMode === 'on_screen' && <Check className="w-3.5 h-3.5 text-cyan-400" />}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Mounts this 2D control as a transparent HUD overlay (background removed) on top of the selected 3D scene during Play Mode.
              </p>
            </button>
          </div>

          {/* 3D Scene Selection List */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5 text-blue-400" />
              <span>Select Target 3D Scene</span>
            </div>
            {scenes3D.length === 0 ? (
              <div className="p-3 rounded-xl bg-[#161B27] border border-[#252D40] text-xs text-amber-300">
                No 3D Scenes found yet. Create a 3D Scene from the + menu.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto">
                {scenes3D.map((s) => {
                  const chosen = targetScene?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedSceneId(s.id);
                        setSelectedCharId('');
                      }}
                      className={`px-3 py-2 rounded-xl border text-left text-xs flex items-center justify-between ${
                        chosen
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#161B27] border-[#252D40] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span className="truncate font-medium">{s.name}</span>
                      <span className="text-[10px] text-slate-400">{s.objects.length} objs</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Optional Target Character / Camera inside chosen 3D Scene */}
          {targetScene && candidateTargets.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                <span>Wire Input to 3D Target (Optional)</span>
              </div>
              <select
                value={selectedCharId}
                onChange={(e) => setSelectedCharId(e.target.value)}
                className="w-full bg-[#0B0D12] border border-[#283146] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
              >
                <option value="">Scene-wide FireScript events only</option>
                {candidateTargets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.type})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#1E2536]">
            {sourceObj.linked3dSceneId ? (
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-3 py-2 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/30 text-xs text-rose-300"
              >
                Disconnect Link
              </button>
            ) : (
              <span className="text-[11px] text-slate-500">Source: {activeScene.name}</span>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalObjId(null)}
                className="px-3 py-2 rounded-lg bg-[#1A202F] hover:bg-[#232B3F] text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
              >
                {selectedMode === 'on_screen' ? 'Connect + On Screen' : 'Connect Logic'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
