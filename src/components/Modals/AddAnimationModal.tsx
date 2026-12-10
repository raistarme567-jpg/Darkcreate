import React, { useRef, useState } from 'react';
import { Film, FolderOpen, Plus, Sparkles, X } from 'lucide-react';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { AnimationClipData } from '../../types/animation';

export const AddAnimationModal: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [viewStep, setViewStep] = useState<'choose' | 'select'>('choose');

  const modalObjId = useRuntimeStore((s) => s.addAnimModalObjectId);
  const setModalObjId = useRuntimeStore((s) => s.setAddAnimModalObjectId);
  const setEditorView = useRuntimeStore((s) => s.setEditorView);
  const setAnimationTargetId = useRuntimeStore((s) => s.setAnimationTargetId);
  const setActiveAnimationClipId = useRuntimeStore((s) => s.setActiveAnimationClipId);

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const animations = useSceneStore((s) => s.project.animations);
  const assignAnimationToObject = useSceneStore((s) => s.assignAnimationToObject);
  const addAnimationClip = useSceneStore((s) => s.addAnimationClip);

  if (!modalObjId) return null;

  const sourceObj = activeScene.objects.find((o) => o.id === modalObjId);
  if (!sourceObj) return null;

  const attachedModel = sourceObj.attachedTo
    ? activeScene.objects.find((o) => o.id === sourceObj.attachedTo)
    : null;

  const effectiveModelId = attachedModel?.id || sourceObj.id;

  const handleClose = () => {
    setViewStep('choose');
    setModalObjId(null);
  };

  const handleSelectClip = (clip: AnimationClipData) => {
    assignAnimationToObject(sourceObj.id, clip.id);
    useRuntimeStore
      .getState()
      .addLog(
        'info',
        sourceObj.name,
        attachedModel
          ? `Assigned animation "${clip.name}" -> plays on attached ${attachedModel.name}.`
          : `Assigned animation "${clip.name}" to ${sourceObj.name}.`
      );
    handleClose();
  };

  const handleCreateAnimation = () => {
    const newId = `anim_${Date.now().toString(36)}`;
    const targetType = attachedModel?.type || sourceObj.type;
    const isCloud = targetType === 'cloud_3d' || targetType === 'cloud_2d';
    const isAsteroid = targetType === 'fire_asteroid_3d';
    const isCharacter =
      targetType === 'character_3d' || targetType === 'enemy_3d' || targetType === 'character_2d';

    const newClip: AnimationClipData = {
      id: newId,
      name: `${attachedModel?.name || sourceObj.name}_Anim`,
      duration: isCloud ? 4.0 : isAsteroid ? 2.5 : 2.0,
      fps: 30,
      loop: true,
      source: 'created',
      targetObjectId: effectiveModelId,
      tracks: isCloud
        ? [
            {
              id: `tr_${Date.now().toString(36)}`,
              bone: 'root',
              property: 'position',
              keyframes: [
                { id: 'kf1', time: 0, value: [-2.2, 0, 0] },
                { id: 'kf2', time: 2.0, value: [2.2, 0.25, 0.2] },
                { id: 'kf3', time: 4.0, value: [-2.2, 0, 0] },
              ],
            },
          ]
        : isAsteroid
        ? [
            {
              id: `tr_${Date.now().toString(36)}_pos`,
              bone: 'root',
              property: 'position',
              keyframes: [
                { id: 'kf1', time: 0, value: [0, 0, 0] },
                { id: 'kf2', time: 1.25, value: [1.8, -2.5, 1.2] },
                { id: 'kf3', time: 2.5, value: [0, 0, 0] },
              ],
            },
            {
              id: `tr_${Date.now().toString(36)}_rot`,
              bone: 'root',
              property: 'rotation',
              keyframes: [
                { id: 'kf4', time: 0, value: [0, 0, 0] },
                { id: 'kf5', time: 2.5, value: [360, 360, 180] },
              ],
            },
          ]
        : [
            {
              id: `tr_${Date.now().toString(36)}`,
              bone: isCharacter ? 'torso' : 'root',
              property: 'rotation',
              keyframes: [
                { id: 'kf1', time: 0, value: [0, 0, 0] },
                { id: 'kf2', time: 1.0, value: [0, 28, 0] },
                { id: 'kf3', time: 2.0, value: [0, 0, 0] },
              ],
            },
          ],
    };
    addAnimationClip(newClip);
    assignAnimationToObject(sourceObj.id, newId);
    setAnimationTargetId(effectiveModelId);
    setActiveAnimationClipId(newId);
    setEditorView('animation');
    handleClose();
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AnimationClipData>;
        const importedClip: AnimationClipData = {
          id: `anim_imp_${Date.now().toString(36)}`,
          name: parsed.name || file.name.replace(/\.[^/.]+$/, ''),
          duration: parsed.duration || 1.5,
          fps: parsed.fps || 30,
          loop: parsed.loop ?? true,
          source: 'imported',
          targetObjectId: effectiveModelId,
          tracks: Array.isArray(parsed.tracks)
            ? parsed.tracks
            : [
                {
                  id: `tr_${Date.now().toString(36)}`,
                  bone: 'root',
                  property: 'rotation',
                  keyframes: [
                    { id: 'i1', time: 0, value: [0, 0, 0] },
                    { id: 'i2', time: 1.5, value: [0, 360, 0] },
                  ],
                },
              ],
        };
        addAnimationClip(importedClip);
        assignAnimationToObject(sourceObj.id, importedClip.id);
        useRuntimeStore
          .getState()
          .addLog('info', sourceObj.name, `Imported animation "${importedClip.name}".`);
        handleClose();
      } catch {
        // Fallback clip from filename if binary/non-json
        const fallbackClip: AnimationClipData = {
          id: `anim_file_${Date.now().toString(36)}`,
          name: file.name.replace(/\.[^/.]+$/, ''),
          duration: 1.2,
          fps: 30,
          loop: true,
          source: 'imported',
          targetObjectId: effectiveModelId,
          tracks: [
            {
              id: `tr_${Date.now().toString(36)}`,
              bone: 'rightArm',
              property: 'rotation',
              keyframes: [
                { id: 'f1', time: 0, value: [0, 0, 0] },
                { id: 'f2', time: 0.6, value: [-90, 0, 0] },
                { id: 'f3', time: 1.2, value: [0, 0, 0] },
              ],
            },
          ],
        };
        addAnimationClip(fallbackClip);
        assignAnimationToObject(sourceObj.id, fallbackClip.id);
        handleClose();
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.anim,.fsanim,.glb,.gltf"
        className="hidden"
        onChange={handleImportFile}
      />

      <div className="w-full max-w-lg rounded-2xl bg-[#131722] border border-[#283146] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#22293B]">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Film className="w-4 h-4 text-purple-400" />
              <span>Add Animation · {sourceObj.name}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {attachedModel
                ? `Plays on attached 3D/2D target: ${attachedModel.name}`
                : `Plays directly on ${sourceObj.name}`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          {viewStep === 'choose' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => setViewStep('select')}
                className="flex flex-col items-start p-4 rounded-xl bg-[#181D2B] hover:bg-[#1E2536] border border-[#2A334A] hover:border-blue-500/60 text-left transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center mb-3">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <span className="text-sm font-semibold text-white mb-1">
                  Open File &amp; Select Animation
                </span>
                <span className="text-xs text-slate-400 leading-relaxed">
                  Import an animation file or choose from existing motion clips to attach.
                </span>
              </button>

              <button
                type="button"
                onClick={handleCreateAnimation}
                className="flex flex-col items-start p-4 rounded-xl bg-[#181D2B] hover:bg-[#1E2536] border border-[#2A334A] hover:border-purple-500/60 text-left transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-purple-600/20 text-purple-400 flex items-center justify-center mb-3">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="text-sm font-semibold text-white mb-1">
                  Create Animation
                </span>
                <span className="text-xs text-slate-400 leading-relaxed">
                  Open the 3D Animation Studio with keyframe timeline, rigging, and bone pose controls.
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setViewStep('choose')}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Open Animation File</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {animations.map((clip) => {
                  const isAssigned = sourceObj.animationId === clip.id;
                  const belongsToObj = clip.targetObjectId === effectiveModelId;
                  return (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => handleSelectClip(clip)}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        isAssigned
                          ? 'bg-purple-600/20 border-purple-500 text-white'
                          : belongsToObj
                          ? 'bg-[#192032] border-cyan-500/40 text-slate-100 hover:border-cyan-400'
                          : 'bg-[#181D2B] border-[#262F44] text-slate-200 hover:border-blue-500/50'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{clip.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        {clip.duration.toFixed(1)}s · {clip.tracks.length} tracks · {clip.source}
                        {belongsToObj ? ' · Owned' : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] font-mono-code text-slate-400 bg-[#0D1017] border border-[#22293A] rounded-lg px-2.5 py-1.5">
                Tip: Call in FireScript using play animation = &quot;{animations[0]?.name || 'Walk'}&quot; · Add unlimited clips anytime
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
