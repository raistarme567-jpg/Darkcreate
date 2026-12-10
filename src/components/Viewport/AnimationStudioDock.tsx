import React, { useEffect, useState } from 'react';
import {
  Box,
  Camera,
  Image as ImageIcon,
  Lightbulb,
  Pause,
  Play,
  Plus,
  Sun,
  Trash2,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { createGameObjectFromAsset } from '../../services/AssetService';
import { audioService } from '../../services/AudioService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { AnimationBoneTarget, AnimationProperty } from '../../types/animation';

const BONES: { id: AnimationBoneTarget; label: string }[] = [
  { id: 'root', label: 'Root' },
  { id: 'torso', label: 'Torso' },
  { id: 'head', label: 'Head' },
  { id: 'leftArm', label: 'Left Arm' },
  { id: 'rightArm', label: 'Right Arm' },
  { id: 'leftLeg', label: 'Left Leg' },
  { id: 'rightLeg', label: 'Right Leg' },
];

const AnimationStudioDockBase: React.FC = () => {
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const animations = useSceneStore((s) => s.project.animations);
  const addAnimationClip = useSceneStore((s) => s.addAnimationClip);
  const upsertKeyframe = useSceneStore((s) => s.upsertKeyframe);
  const deleteKeyframe = useSceneStore((s) => s.deleteKeyframe);

  const editorView = useRuntimeStore((s) => s.editorView);
  const setEditorView = useRuntimeStore((s) => s.setEditorView);
  const animationTargetId = useRuntimeStore((s) => s.animationTargetId);
  const setAnimationTargetId = useRuntimeStore((s) => s.setAnimationTargetId);
  const activeClipId = useRuntimeStore((s) => s.activeAnimationClipId);
  const setActiveClipId = useRuntimeStore((s) => s.setActiveAnimationClipId);
  const animationTime = useRuntimeStore((s) => s.animationTime);
  const setAnimationTime = useRuntimeStore((s) => s.setAnimationTime);
  const animationPlaying = useRuntimeStore((s) => s.animationPlaying);
  const setAnimationPlaying = useRuntimeStore((s) => s.setAnimationPlaying);
  const selectedBone = useRuntimeStore((s) => s.selectedBone);
  const setSelectedBone = useRuntimeStore((s) => s.setSelectedBone);

  const [property, setProperty] = useState<AnimationProperty>('rotation');
  const [poseVec, setPoseVec] = useState<[number, number, number]>([0, 0, 0]);

  const activeClip =
    animations.find((a) => a.id === activeClipId) || animations[0] || null;
  const targetObj =
    activeScene.objects.find((o) => o.id === animationTargetId) ||
    activeScene.objects.find((o) => !o.hudLayout && o.type !== 'light_directional') ||
    null;

  // Timeline playback loop
  useEffect(() => {
    if (editorView !== 'animation' || !animationPlaying || !activeClip) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const cur = useRuntimeStore.getState().animationTime;
      const next = cur + dt;
      if (next >= activeClip.duration) {
        useRuntimeStore.getState().setAnimationTime(activeClip.loop ? 0 : activeClip.duration);
        if (!activeClip.loop) {
          useRuntimeStore.getState().setAnimationPlaying(false);
          return;
        }
      } else {
        useRuntimeStore.getState().setAnimationTime(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [editorView, animationPlaying, activeClip]);

  if (editorView !== 'animation') return null;

  const duration = activeClip?.duration ?? 2;
  const frameNum = Math.round(animationTime * (activeClip?.fps ?? 30));
  const formattedSec = `${Math.floor(animationTime / 60)
    .toString()
    .padStart(2, '0')}:${Math.floor(animationTime % 60)
    .toString()
    .padStart(2, '0')}`;

  const activeTrack = activeClip?.tracks.find(
    (t) => t.bone === selectedBone && t.property === property
  );

  const handleCreateNewClip = () => {
    const newId = `anim_custom_${Date.now().toString(36)}`;
    addAnimationClip({
      id: newId,
      name: `Custom_Anim_${animations.length + 1}`,
      duration: 2.0,
      fps: 30,
      loop: true,
      source: 'created',
      targetObjectId: targetObj?.id,
      tracks: [
        {
          id: `tr_${Date.now().toString(36)}`,
          bone: selectedBone,
          property: 'rotation',
          keyframes: [
            { id: 'k1', time: 0, value: [0, 0, 0] },
            { id: 'k2', time: 1.0, value: [0, 45, 0] },
            { id: 'k3', time: 2.0, value: [0, 0, 0] },
          ],
        },
      ],
    });
    setActiveClipId(newId);
    setAnimationTime(0);
  };

  const handleInsertKeyframe = () => {
    if (!activeClip) return;
    upsertKeyframe(activeClip.id, selectedBone, property, animationTime, poseVec);
  };

  return (
    <div className="absolute bottom-0 left-0 right-0 z-25 bg-[#10131B]/96 border-t border-[#262D3E] flex flex-col">
      {/* Top Timeline Header matching Screenshots 1 & 8 */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#1E2433] gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono-code text-slate-200 font-semibold tabular-nums">
            {formattedSec} <span className="text-slate-400">{frameNum}f</span>
          </span>
          <select
            value={targetObj?.id || ''}
            onChange={(e) => setAnimationTargetId(e.target.value)}
            className="bg-[#181D29] border border-[#2B3447] rounded px-2 py-1 text-xs text-slate-200 outline-none"
          >
            {activeScene.objects
              .filter((o) => !o.hudLayout)
              .map((o) => (
                <option key={o.id} value={o.id}>
                  Rig: {o.name}
                </option>
              ))}
          </select>
          <select
            value={activeClip?.id || ''}
            onChange={(e) => {
              setActiveClipId(e.target.value);
              setAnimationTime(0);
            }}
            className="bg-[#181D29] border border-[#2B3447] rounded px-2 py-1 text-xs text-blue-300 font-medium outline-none"
          >
            {animations.map((a) => (
              <option key={a.id} value={a.id}>
                Clip: {a.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCreateNewClip}
            className="px-2 py-1 rounded bg-blue-600/20 border border-blue-500/40 text-blue-300 hover:bg-blue-600/30 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Clip</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAnimationPlaying(!animationPlaying)}
            className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            {animationPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{animationPlaying ? 'Pause' : 'Preview'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAnimationPlaying(false);
              setEditorView('viewport');
            }}
            title="Exit Animation Studio"
            className="p-1.5 rounded-lg bg-[#1A202D] text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Keyframe Scrubber + Bone Pose Controls */}
      <div className="px-3 py-2 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-5 flex items-center gap-2 text-xs flex-wrap">
          <select
            value={selectedBone}
            onChange={(e) => setSelectedBone(e.target.value as AnimationBoneTarget)}
            className="bg-[#181D29] border border-[#2B3447] rounded px-2 py-1 text-slate-200 outline-none"
          >
            {BONES.map((b) => (
              <option key={b.id} value={b.id}>
                Bone: {b.label}
              </option>
            ))}
          </select>
          <select
            value={property}
            onChange={(e) => setProperty(e.target.value as AnimationProperty)}
            className="bg-[#181D29] border border-[#2B3447] rounded px-2 py-1 text-slate-200 outline-none"
          >
            <option value="rotation">Rotation (°)</option>
            <option value="position">Position</option>
            <option value="scale">Scale</option>
          </select>
          {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
            <label key={axis} className="flex items-center gap-1 bg-[#161B26] px-1.5 py-0.5 rounded border border-[#252D3F]">
              <span className="text-[10px] text-slate-400">{axis}</span>
              <input
                type="number"
                step={property === 'rotation' ? 5 : 0.1}
                value={poseVec[idx]}
                onChange={(e) => {
                  const next: [number, number, number] = [...poseVec] as [number, number, number];
                  next[idx] = parseFloat(e.target.value) || 0;
                  setPoseVec(next);
                }}
                className="w-12 bg-transparent text-xs font-mono-code text-slate-100 outline-none tabular-nums"
              />
            </label>
          ))}
          <button
            type="button"
            onClick={handleInsertKeyframe}
            className="px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white font-medium flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Keyframe</span>
          </button>
        </div>

        {/* Timeline Ruler & Keyframe Diamonds */}
        <div className="lg:col-span-7 flex flex-col gap-1">
          <div className="flex justify-between text-[10px] font-mono-code text-slate-400 tabular-nums px-1">
            <span>0s</span>
            <span>{(duration * 0.25).toFixed(2)}s</span>
            <span>{(duration * 0.5).toFixed(2)}s</span>
            <span>{(duration * 0.75).toFixed(2)}s</span>
            <span>{duration.toFixed(2)}s</span>
          </div>
          <div className="relative h-7 bg-[#151A25] border border-[#252C3D] rounded-lg px-2 flex items-center">
            <input
              type="range"
              min={0}
              max={duration}
              step={0.02}
              value={animationTime}
              onChange={(e) => {
                setAnimationPlaying(false);
                setAnimationTime(parseFloat(e.target.value));
              }}
              className="w-full accent-blue-500 cursor-pointer"
            />
          </div>
          {activeTrack && activeTrack.keyframes.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-slate-400">Keyframes:</span>
              {activeTrack.keyframes.map((kf) => (
                <div
                  key={kf.id}
                  className="inline-flex items-center gap-1 bg-[#1B2230] border border-[#2D364B] rounded px-1.5 py-0.5 text-[10px] font-mono-code text-slate-200"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setAnimationTime(kf.time);
                      setPoseVec(kf.value);
                    }}
                    className="hover:text-blue-300 tabular-nums"
                  >
                    {kf.time.toFixed(2)}s [{kf.value.join(',')}]
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteKeyframe(activeClip!.id, activeTrack.id, kf.id)}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom 3D Animation Creation Toolbar (Models, Sky, Camera, Light, Media, Text, Audio) matching Screenshots 1 & 8 */}
      <div className="flex items-center justify-around border-t border-[#1D2332] bg-[#0D1017] py-1.5 px-2 overflow-x-auto no-scrollbar">
        {[
          {
            label: 'Models',
            icon: Box,
            action: () =>
              useSceneStore
                .getState()
                .addObject(createGameObjectFromAsset('cube', `Prop_${activeScene.objects.length}`, activeScene.objects.length)),
          },
          {
            label: 'Sky',
            icon: Sun,
            action: () =>
              useSceneStore.getState().updateSceneLighting({
                skyColor: activeScene.lightingSettings.skyColor === '#111622' ? '#1E1B2E' : '#111622',
                fogColor: activeScene.lightingSettings.fogColor === '#111622' ? '#1E1B2E' : '#111622',
              }),
          },
          {
            label: 'Camera',
            icon: Camera,
            action: () =>
              useSceneStore
                .getState()
                .addObject(createGameObjectFromAsset('camera_3d', `Cam_${activeScene.objects.length}`, activeScene.objects.length)),
          },
          {
            label: 'Light',
            icon: Lightbulb,
            action: () =>
              useSceneStore
                .getState()
                .addObject(createGameObjectFromAsset('light_point', `Light_${activeScene.objects.length}`, activeScene.objects.length)),
          },
          {
            label: 'Media',
            icon: ImageIcon,
            action: () =>
              useSceneStore
                .getState()
                .addObject(createGameObjectFromAsset('media_3d', `Media_${activeScene.objects.length}`, activeScene.objects.length)),
          },
          {
            label: 'Text',
            icon: Type,
            action: () =>
              useSceneStore
                .getState()
                .addObject(createGameObjectFromAsset('text_3d', `Text_${activeScene.objects.length}`, activeScene.objects.length)),
          },
          {
            label: 'Audio',
            icon: Volume2,
            action: () => {
              audioService.playEffect('scope');
              useSceneStore
                .getState()
                .addObject(createGameObjectFromAsset('audio_sfx', `SFX_${activeScene.objects.length}`, activeScene.objects.length));
            },
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className="flex flex-col items-center px-3 py-1 rounded-lg text-[11px] text-slate-300 hover:text-white hover:bg-slate-800/60 shrink-0"
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const AnimationStudioDock = React.memo(AnimationStudioDockBase);

