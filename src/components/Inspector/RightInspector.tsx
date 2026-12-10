import React, { useRef } from 'react';
import {
  BookmarkPlus,
  CloudFog,
  Code2,
  Eraser,
  Film,
  FlipHorizontal,
  GitBranch,
  Layers,
  Lightbulb,
  Link2,
  Megaphone,
  Play,
  Repeat,
  Sliders,
  Tag,
  Trash2,
  Trees,
  Upload,
  Volume2,
  Share2,
} from 'lucide-react';
import { getValidAttachmentTargets } from '../../engine/AttachmentManager';
import { runtimeManager } from '../../engine/RuntimeManager';
import { publishCommunityStoreAsset } from '../../services/AssetService';
import { PRESET_AUDIO_CATALOG, audioService } from '../../services/AudioService';
import { securityGuardService } from '../../services/SecurityGuardService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import { FLAT_ENGINE_NODES } from '../../services/EngineNodeTreeService';
import type { ColliderShape, ObjectLayer } from '../../types/object';
import { FireScriptEditor } from '../FireScriptEditor/FireScriptEditor';

const COMMON_TAGS = ['Player', 'Enemy', 'Ground', 'Pickup', 'Projectile', 'Trigger', 'Boss'];
const LAYERS: ObjectLayer[] = ['Default', '3D', '2D', 'UI', 'Environment'];

const RightInspectorBase: React.FC = () => {
  const hudTexInputRef = useRef<HTMLInputElement | null>(null);
  const audioFileRef = useRef<HTMLInputElement | null>(null);

  const project = useSceneStore((s) => s.project);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const animations = useSceneStore((s) => s.project.animations);
  const selectedObj = useSceneStore((s) => s.getSelectedObject());
  const updateObjectTransform = useSceneStore((s) => s.updateObjectTransform);
  const updateObjectMaterial = useSceneStore((s) => s.updateObjectMaterial);
  const updateObject = useSceneStore((s) => s.updateObject);
  const updateHudOrientationLayout = useSceneStore((s) => s.updateHudOrientationLayout);
  const attachObject = useSceneStore((s) => s.attachObject);
  const saveObjectAsPrefab = useSceneStore((s) => s.saveObjectAsPrefab);
  const assignAnimationToObject = useSceneStore((s) => s.assignAnimationToObject);
  const updateSceneBackground2D = useSceneStore((s) => s.updateSceneBackground2D);
  const removeObject = useSceneStore((s) => s.deleteObject);

  const rightTab = useRuntimeStore((s) => s.rightTab);
  const setRightTab = useRuntimeStore((s) => s.setRightTab);
  const editorView = useRuntimeStore((s) => s.editorView);
  const setEditorView = useRuntimeStore((s) => s.setEditorView);
  const viewportOrientation = useRuntimeStore((s) => s.viewportOrientation);
  const setAddAnimModalObjectId = useRuntimeStore((s) => s.setAddAnimModalObjectId);
  const setConnectModalObjectId = useRuntimeStore((s) => s.setConnectModalObjectId);
  const setButtonCustomizeObjId = useRuntimeStore((s) => s.setButtonCustomizeObjId);
  const setLiveStreamModalObjId = useRuntimeStore((s) => s.setLiveStreamModalObjId);
  const setBgEraserObjectId = useRuntimeStore((s) => s.setBgEraserObjectId);
  const setAdBuilderOpen = useRuntimeStore((s) => s.setAdBuilderOpen);
  const isPlaying = useRuntimeStore((s) => s.isPlaying);
  const recordQuarantinedItem = useRuntimeStore((s) => s.recordQuarantinedItem);
  const showToast = useRuntimeStore((s) => s.showToast);

  const layoutKey: 'portrait' | 'landscape' =
    viewportOrientation === 'portrait' ? 'portrait' : 'landscape';

  const attachedControllers = selectedObj
    ? activeScene.objects.filter((o) => o.attachedTo === selectedObj.id)
    : [];
  const attachedTarget = selectedObj?.attachedTo
    ? activeScene.objects.find((o) => o.id === selectedObj.attachedTo) ??
      project.scenes.flatMap((s) => s.objects).find((o) => o.id === selectedObj.attachedTo)
    : null;
  const assignedAnim = selectedObj?.animationId
    ? animations.find((a) => a.id === selectedObj.animationId)
    : null;

  const liveState = selectedObj && isPlaying ? runtimeManager.getLiveState(selectedObj.id) : undefined;
  const isGroundedNow = liveState ? liveState.isGrounded : selectedObj?.isGrounded ?? true;

  const objectAnimations = selectedObj
    ? animations.filter(
        (a) =>
          !a.targetObjectId ||
          a.targetObjectId === selectedObj.id ||
          selectedObj.animationId === a.id
      )
    : [];

  const handleHudTextureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedObj) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const check = securityGuardService.validateImageSource(url);
      if (!check.allowed) {
        recordQuarantinedItem({
          objectId: selectedObj.id,
          source: `${selectedObj.name} · Texture Upload`,
          category: 'resource',
          reason: check.reason || 'Blocked unsafe texture resource.',
        });
        showToast(check.reason || 'Blocked unsafe texture image.');
        return;
      }
      if (selectedObj.hudLayout) {
        updateObject(selectedObj.id, {
          hudLayout: { ...selectedObj.hudLayout, textureUrl: url },
        });
      } else {
        updateObject(selectedObj.id, { spriteUrl: url, stagedOnly: false, visible: true });
        updateObjectMaterial(selectedObj.id, { textureUrl: url });
        if (selectedObj.type === 'background_2d') {
          updateSceneBackground2D({ imageUrl: url });
        }
      }
      showToast(`Updated texture on "${selectedObj.name}".`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleReplaceAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedObj) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const check = securityGuardService.validateAudioSource(dataUrl);
      if (!check.allowed) {
        recordQuarantinedItem({
          objectId: selectedObj.id,
          source: `${selectedObj.name} · Audio Upload`,
          category: 'resource',
          reason: check.reason || 'Blocked unsafe audio file.',
        });
        showToast(check.reason || 'Blocked unsafe audio upload.');
        return;
      }
      updateObject(selectedObj.id, {
        audioDataUrl: dataUrl,
        audioPreset: undefined,
      });
      showToast(`Loaded audio file "${file.name}".`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const canConnect2D =
    selectedObj &&
    (selectedObj.type === 'joystick' ||
      selectedObj.type.startsWith('button_') ||
      selectedObj.type === 'fps_counter' ||
      selectedObj.type === 'sprite_2d' ||
      selectedObj.type === 'logic_node' ||
      selectedObj.type === 'hud_element');

  const canLoop =
    selectedObj &&
    (selectedObj.type === 'plane' ||
      selectedObj.type === 'cube' ||
      selectedObj.type === 'box_3d' ||
      selectedObj.type === 'road_3d' ||
      selectedObj.type === 'tree_3d' ||
      selectedObj.type === 'house_3d' ||
      selectedObj.type === 'sphere' ||
      selectedObj.type === 'environment_3d' ||
      selectedObj.type === 'model_3d' ||
      selectedObj.type === 'background_2d' ||
      selectedObj.type === 'road_2d' ||
      selectedObj.type === 'sprite_2d');

  return (
    <div className="flex flex-col h-full bg-[#10131B] border-l border-[#212737]">
      <input
        ref={hudTexInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleHudTextureUpload}
      />
      <input
        ref={audioFileRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg"
        className="hidden"
        onChange={handleReplaceAudioFile}
      />

      {/* Selected Object Identity Header */}
      <div className="px-3.5 py-3 border-b border-[#1E2434] bg-[#131722] space-y-1.5">
        {selectedObj ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-white truncate">
                Selected: <span className="text-blue-300">{selectedObj.name}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const pState = usePlatformStore.getState();
                    publishCommunityStoreAsset({
                      name: selectedObj.name,
                      type: selectedObj.type,
                      category: selectedObj.type.endsWith('_2d') ? '2D ASSETS' : '3D ASSETS',
                      sceneScope: selectedObj.type.endsWith('_2d') ? '2d' : '3d',
                      description: `Community shared ${selectedObj.type} ("${selectedObj.name}") · Free in Store`,
                      previewColor:
                        selectedObj.natureConfig?.leavesColor ||
                        selectedObj.material.color ||
                        '#3B82F6',
                      authorEmail: pState.authSession.email || pState.creatorProfile.email || 'creator@darkcreate.io',
                      authorName: pState.creatorProfile.name || pState.authSession.accountName || 'Creator',
                      isFree: true,
                      sourceObject: selectedObj,
                    });
                    showToast(`Published "${selectedObj.name}" to Store (Free)!`);
                  }}
                  title="Sell / Share this model to the Store for Free"
                  className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/35 border border-amber-500/40 text-[10px] font-medium flex items-center gap-1"
                >
                  <Share2 className="w-3 h-3" />
                  <span>Sell/Store</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveObjectAsPrefab(selectedObj.id);
                    showToast(`Saved "${selectedObj.name}" as Prefab.`);
                  }}
                  title="Save as Reusable Prefab"
                  className="px-1.5 py-0.5 rounded bg-[#1B2130] text-cyan-300 hover:bg-cyan-600/25 text-[10px] font-medium flex items-center gap-1"
                >
                  <BookmarkPlus className="w-3 h-3" />
                  <span>Prefab</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditorView(editorView === 'node_graph' ? 'viewport' : 'node_graph')
                  }
                  title="Toggle Visual Node Graph"
                  className={`px-2 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 ${
                    editorView === 'node_graph'
                      ? 'bg-purple-600 text-white'
                      : 'bg-[#1B2130] text-slate-300 hover:text-white'
                  }`}
                >
                  <GitBranch className="w-3 h-3" />
                  <span>Nodes</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const deletedName = selectedObj.name;
                      removeObject(selectedObj.id);
                      showToast(`Deleted "${deletedName}" from scene.`);
                    } catch {
                      // ignore
                    }
                  }}
                  title="Delete Selected Object"
                  className="px-1.5 py-0.5 rounded bg-rose-600/25 text-rose-300 hover:bg-rose-600 hover:text-white border border-rose-500/40 text-[10px] font-medium flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
            <div className="text-[11px] text-slate-400">
              {selectedObj.type} · {activeScene.name}
              {selectedObj.tag ? ` · Tag: ${selectedObj.tag}` : ''}
            </div>
            <div className="text-[11px] text-slate-400">
              {attachedTarget ? (
                <span>
                  Attached: <span className="text-emerald-300">{attachedTarget.name}</span>
                </span>
              ) : attachedControllers.length > 0 ? (
                <span>
                  Controllers:{' '}
                  <span className="text-emerald-300">
                    {attachedControllers.map((c) => c.name).join(', ')}
                  </span>
                </span>
              ) : (
                <span>Attachment: Unattached</span>
              )}
            </div>
            {selectedObj.type !== 'audio_sfx' && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-400">
                  Anim:{' '}
                  <span className="text-purple-300">
                    {assignedAnim ? assignedAnim.name : 'None'}
                  </span>{' '}
                  <span className="text-slate-500">({objectAnimations.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAddAnimModalObjectId(selectedObj.id)}
                  className="px-2 py-1 rounded bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/40 text-purple-200 text-[11px] font-medium flex items-center gap-1"
                >
                  <Film className="w-3 h-3" />
                  <span>Add Animation</span>
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-xs text-slate-400">No object selected</div>
        )}
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 border-b border-[#1E2434] bg-[#0D1017] text-xs font-medium">
        <button
          type="button"
          onClick={() => setRightTab('script')}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 transition-colors ${
            rightTab === 'script'
              ? 'border-blue-500 text-blue-300 bg-[#141824]'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>FireScript</span>
        </button>
        <button
          type="button"
          onClick={() => setRightTab('properties')}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 transition-colors ${
            rightTab === 'properties'
              ? 'border-blue-500 text-blue-300 bg-[#141824]'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Properties</span>
        </button>
        <button
          type="button"
          onClick={() => setRightTab('attachments')}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 transition-colors ${
            rightTab === 'attachments'
              ? 'border-blue-500 text-blue-300 bg-[#141824]'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Attach</span>
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto gpu-scroll">
        {rightTab === 'script' && <FireScriptEditor />}

        {rightTab === 'properties' && selectedObj && (
          <div className="p-3.5 space-y-4 text-xs">
            {/* Engine Node Tree Class & Specialized Properties */}
            <div className="space-y-2.5 p-3 rounded-xl bg-[#131826] border border-cyan-500/30">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-cyan-300 flex items-center gap-1.5 uppercase">
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Engine Node Tree Class</span>
                </span>
                {selectedObj.nodeDomain && (
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-[9px] font-mono text-cyan-300 uppercase">
                    {selectedObj.nodeDomain}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">
                    Node Class (2D / 3D / UI Control / Viewport)
                  </label>
                  <select
                    value={selectedObj.nodeClass || ''}
                    onChange={(e) => {
                      const nextClass = e.target.value;
                      const def = FLAT_ENGINE_NODES.find((n) => n.nodeClass === nextClass);
                      updateObject(selectedObj.id, {
                        nodeClass: nextClass || undefined,
                        nodeDomain: def?.domain,
                        nodeParentClass: def?.parentClass || undefined,
                        nodeConfig: def
                          ? {
                              nodeClass: def.nodeClass,
                              parentClass: def.parentClass,
                              domain: def.domain,
                              categoryPath: def.categoryPath,
                              description: def.description,
                              value: selectedObj.nodeConfig?.value ?? 50,
                              minValue: selectedObj.nodeConfig?.minValue ?? 0,
                              maxValue: selectedObj.nodeConfig?.maxValue ?? 100,
                              step: selectedObj.nodeConfig?.step ?? 1,
                              ...(selectedObj.nodeConfig || {}),
                            }
                          : undefined,
                      });
                    }}
                    className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1.5 text-[11px] font-mono text-cyan-200 outline-none focus:border-cyan-500"
                  >
                    <option value="">-- Standard Object (Assign Node Class) --</option>
                    {FLAT_ENGINE_NODES.map((n) => (
                      <option key={n.id} value={n.nodeClass}>
                        {n.nodeClass} [{n.domain.toUpperCase()}] {n.parentClass ? `(extends ${n.parentClass})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">
                    Parent Container / Node in Hierarchy
                  </label>
                  <select
                    value={selectedObj.parentContainerId || ''}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        parentContainerId: e.target.value || null,
                      })
                    }
                    className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-cyan-500"
                  >
                    <option value="">-- Root Scene Level --</option>
                    {activeScene.objects
                      .filter((o) => o.id !== selectedObj.id)
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} {o.nodeClass ? `[${o.nodeClass}]` : ''}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {selectedObj.nodeClass && selectedObj.nodeConfig && (
                <div className="pt-2 border-t border-[#1E263A] space-y-2">
                  <div className="text-[10px] text-slate-400">
                    {selectedObj.nodeConfig.description ||
                      `Config for ${selectedObj.nodeClass}`}
                  </div>

                  {/* Range / Slider / ScrollBar / ProgressBar / SpinBox properties */}
                  {selectedObj.nodeConfig.value !== undefined && (
                    <div className="grid grid-cols-4 gap-1.5">
                      <div>
                        <label className="text-[9px] text-slate-400 block">Min</label>
                        <input
                          type="number"
                          value={selectedObj.nodeConfig.minValue ?? 0}
                          onChange={(e) =>
                            selectedObj.nodeConfig &&
                            updateObject(selectedObj.id, {
                              nodeConfig: {
                                ...selectedObj.nodeConfig,
                                minValue: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-1.5 py-1 text-[11px] text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] text-slate-400 block">Max</label>
                        <input
                          type="number"
                          value={selectedObj.nodeConfig.maxValue ?? 100}
                          onChange={(e) =>
                            selectedObj.nodeConfig &&
                            updateObject(selectedObj.id, {
                              nodeConfig: {
                                ...selectedObj.nodeConfig,
                                maxValue: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-1.5 py-1 text-[11px] text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] text-slate-400 block">Step</label>
                        <input
                          type="number"
                          value={selectedObj.nodeConfig.step ?? 1}
                          onChange={(e) =>
                            selectedObj.nodeConfig &&
                            updateObject(selectedObj.id, {
                              nodeConfig: {
                                ...selectedObj.nodeConfig,
                                step: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-1.5 py-1 text-[11px] text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] text-cyan-300 block">Value</label>
                        <input
                          type="number"
                          value={selectedObj.nodeConfig.value ?? 50}
                          onChange={(e) =>
                            selectedObj.nodeConfig &&
                            updateObject(selectedObj.id, {
                              nodeConfig: {
                                ...selectedObj.nodeConfig,
                                value: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full bg-[#0B0D12] border border-cyan-500/40 rounded px-1.5 py-1 text-[11px] text-cyan-200"
                        />
                      </div>
                    </div>
                  )}

                  {/* Text / CodeEdit / LineEdit / Label content */}
                  {selectedObj.nodeConfig.placeholderText !== undefined && (
                    <div>
                      <label className="text-[9px] text-slate-400 block mb-1">
                        Node Text / Code Content
                      </label>
                      <textarea
                        rows={2}
                        value={selectedObj.nodeConfig.placeholderText || ''}
                        onChange={(e) =>
                          selectedObj.nodeConfig &&
                          updateObject(selectedObj.id, {
                            textContent: e.target.value,
                            nodeConfig: {
                              ...selectedObj.nodeConfig,
                              placeholderText: e.target.value,
                            },
                          })
                        }
                        className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 text-[11px] font-mono text-slate-100 outline-none"
                      />
                    </div>
                  )}

                  {/* IK Chain / Iterations */}
                  {selectedObj.nodeConfig.ikChainLength !== undefined && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[9px] text-slate-400 block">IK Chain Bones</label>
                        <input
                          type="number"
                          min={1}
                          max={32}
                          value={selectedObj.nodeConfig.ikChainLength ?? 3}
                          onChange={(e) =>
                            selectedObj.nodeConfig &&
                            updateObject(selectedObj.id, {
                              nodeConfig: {
                                ...selectedObj.nodeConfig,
                                ikChainLength: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 text-[11px] text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] text-slate-400 block">Solver Iterations</label>
                        <input
                          type="number"
                          min={1}
                          max={64}
                          value={selectedObj.nodeConfig.ikIterations ?? 10}
                          onChange={(e) =>
                            selectedObj.nodeConfig &&
                            updateObject(selectedObj.id, {
                              nodeConfig: {
                                ...selectedObj.nodeConfig,
                                ikIterations: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 text-[11px] text-white"
                        />
                      </div>
                    </div>
                  )}

                  {/* CSG Operation */}
                  {selectedObj.nodeConfig.csgOperation !== undefined && (
                    <div>
                      <label className="text-[9px] text-slate-400 block mb-1">CSG Boolean Operation</label>
                      <select
                        value={selectedObj.nodeConfig.csgOperation}
                        onChange={(e) =>
                          selectedObj.nodeConfig &&
                          updateObject(selectedObj.id, {
                            nodeConfig: {
                              ...selectedObj.nodeConfig,
                              csgOperation: e.target.value as 'union' | 'intersection' | 'subtraction',
                            },
                          })
                        }
                        className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 text-[11px] text-white"
                      >
                        <option value="union">Union (Combine Shapes)</option>
                        <option value="subtraction">Subtraction (Carve Out)</option>
                        <option value="intersection">Intersection (Overlap Only)</option>
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Audio Library Inspector */}
            {selectedObj.type === 'audio_sfx' && (
              <div className="space-y-2.5 p-3 rounded-xl bg-[#141926] border border-[#242D42]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5 uppercase">
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Audio Clip Properties</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      audioService.playNamedAudio(selectedObj.name, activeScene.objects)
                    }
                    className="px-2 py-1 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    <span>Preview</span>
                  </button>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Direct Audio Preset
                  </label>
                  <select
                    value={selectedObj.audioPreset || ''}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        audioPreset: e.target.value,
                        audioDataUrl: undefined,
                      })
                    }
                    className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1.5 text-slate-100 outline-none"
                  >
                    <option value="">Custom Audio File</option>
                    {PRESET_AUDIO_CATALOG.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.category})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => audioFileRef.current?.click()}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#1A2133] hover:bg-[#232C42] border border-[#2D3852] text-slate-200 flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-400" />
                  <span>Open Audio File (MP3 / WAV / OGG)</span>
                </button>

                <div className="text-[10px] font-mono-code text-slate-400 bg-[#0B0D12] rounded p-2 border border-[#1E2536]">
                  FireScript: play audio = "{selectedObj.name}"
                </div>
              </div>
            )}

            {/* 2D Background Photo & Fit/Fill/Stretch Inspector */}
            {selectedObj.type === 'background_2d' && (
              <div className="space-y-2.5 p-3 rounded-xl bg-[#141926] border border-[#242D42]">
                <div className="text-[11px] font-semibold text-cyan-300 uppercase">
                  2D Background Map
                </div>
                <button
                  type="button"
                  onClick={() => hudTexInputRef.current?.click()}
                  className="w-full px-3 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-200 font-medium flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Open File → Select Background Photo</span>
                </button>
                <div>
                  <span className="text-[11px] text-slate-400 block mb-1">Fit Mode</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'cover', label: 'Fill' },
                        { id: 'contain', label: 'Fit' },
                        { id: 'stretch', label: 'Stretch' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateSceneBackground2D({ fitMode: m.id })}
                        className={`py-1 rounded border text-[11px] ${
                          (activeScene.background2D.fitMode || 'cover') === m.id
                            ? 'bg-cyan-600/25 border-cyan-500 text-cyan-200'
                            : 'bg-[#0B0D12] border-[#22293A] text-slate-400'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center justify-between text-[11px] text-slate-200 bg-[#0B0D12] border border-[#22293A] rounded px-2.5 py-1.5">
                  <span>2D Floor Mirror Reflection</span>
                  <input
                    type="checkbox"
                    checked={Boolean(activeScene.background2D.reflectionEnabled)}
                    onChange={(e) =>
                      updateSceneBackground2D({ reflectionEnabled: e.target.checked })
                    }
                    className="accent-cyan-500"
                  />
                </label>
              </div>
            )}

            {/* 2D Sprite / Photo Cutout Background Eraser */}
            {(selectedObj.type === 'sprite_2d' ||
              selectedObj.type === 'character_2d' ||
              selectedObj.type === 'enemy_2d' ||
              selectedObj.type === 'imported_image') && (
              <div className="space-y-2 p-3 rounded-xl bg-[#101D24] border border-teal-500/35">
                <div className="text-[11px] font-semibold text-teal-300 uppercase">
                  2D Sprite &amp; Background Cutout
                </div>
                <button
                  type="button"
                  onClick={() => setBgEraserObjectId(selectedObj.id)}
                  className="w-full px-3 py-2 rounded-lg bg-teal-600/25 hover:bg-teal-600/40 border border-teal-500/50 text-teal-100 font-medium flex items-center justify-center gap-1.5"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Remove Background (Cutout PNG)</span>
                </button>
              </div>
            )}

            {/* 3D Lights & Opposite Shadows */}
            {selectedObj.type.startsWith('light_') && (
              <div className="space-y-2.5 p-3 rounded-xl bg-[#191712] border border-amber-500/35">
                <div className="text-[11px] font-semibold text-amber-300 uppercase flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>3D Light &amp; Opposite Shadow</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 flex-1">
                    <span className="text-slate-400">Light Color</span>
                    <input
                      type="color"
                      value={selectedObj.lightConfig?.color ?? '#FFF4E6'}
                      onChange={(e) =>
                        updateObject(selectedObj.id, {
                          lightConfig: {
                            color: e.target.value,
                            intensity: selectedObj.lightConfig?.intensity ?? 2.2,
                            castShadow: selectedObj.lightConfig?.castShadow ?? true,
                            distance: selectedObj.lightConfig?.distance,
                            angle: selectedObj.lightConfig?.angle,
                          },
                        })
                      }
                      className="w-6 h-5 bg-transparent cursor-pointer ml-auto"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1.5 text-[11px] text-slate-200">
                    <input
                      type="checkbox"
                      checked={selectedObj.lightConfig?.castShadow ?? true}
                      onChange={(e) =>
                        updateObject(selectedObj.id, {
                          lightConfig: {
                            color: selectedObj.lightConfig?.color ?? '#FFF4E6',
                            intensity: selectedObj.lightConfig?.intensity ?? 2.2,
                            castShadow: e.target.checked,
                            distance: selectedObj.lightConfig?.distance,
                            angle: selectedObj.lightConfig?.angle,
                          },
                        })
                      }
                      className="accent-amber-500"
                    />
                    <span>Shadow</span>
                  </label>
                </div>
                <label className="block">
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Intensity</span>
                    <span className="tabular-nums">
                      {(selectedObj.lightConfig?.intensity ?? 2.2).toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={8}
                    step={0.2}
                    value={selectedObj.lightConfig?.intensity ?? 2.2}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        lightConfig: {
                          color: selectedObj.lightConfig?.color ?? '#FFF4E6',
                          intensity: parseFloat(e.target.value),
                          castShadow: selectedObj.lightConfig?.castShadow ?? true,
                          distance: selectedObj.lightConfig?.distance,
                          angle: selectedObj.lightConfig?.angle,
                        },
                      })
                    }
                    className="w-full accent-amber-500"
                  />
                </label>
                {selectedObj.type === 'light_spot' && (
                  <label className="block">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>Cone Angle</span>
                      <span className="tabular-nums">
                        {selectedObj.lightConfig?.angle ?? 35}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={75}
                      step={1}
                      value={selectedObj.lightConfig?.angle ?? 35}
                      onChange={(e) =>
                        updateObject(selectedObj.id, {
                          lightConfig: {
                            color: selectedObj.lightConfig?.color ?? '#FFF4E6',
                            intensity: selectedObj.lightConfig?.intensity ?? 2.2,
                            castShadow: selectedObj.lightConfig?.castShadow ?? true,
                            distance: selectedObj.lightConfig?.distance ?? 18,
                            angle: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-amber-500"
                    />
                  </label>
                )}
              </div>
            )}

            {/* 3D Mirror Surface */}
            {selectedObj.type === 'mirror_3d' && (
              <div className="space-y-2.5 p-3 rounded-xl bg-[#101826] border border-sky-500/35">
                <div className="text-[11px] font-semibold text-sky-300 uppercase flex items-center gap-1.5">
                  <FlipHorizontal className="w-3.5 h-3.5" />
                  <span>Real-Time 3D Mirror</span>
                </div>
                <label className="flex items-center justify-between bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1.5">
                  <span className="text-slate-300">Mirror Tint</span>
                  <input
                    type="color"
                    value={selectedObj.mirrorConfig?.tint ?? '#CBD5E1'}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        mirrorConfig: {
                          reflectivity: selectedObj.mirrorConfig?.reflectivity ?? 0.9,
                          tint: e.target.value,
                        },
                      })
                    }
                    className="w-6 h-5 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Reflectivity</span>
                    <span className="tabular-nums">
                      {Math.round((selectedObj.mirrorConfig?.reflectivity ?? 0.9) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={selectedObj.mirrorConfig?.reflectivity ?? 0.9}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        mirrorConfig: {
                          reflectivity: parseFloat(e.target.value),
                          tint: selectedObj.mirrorConfig?.tint ?? '#CBD5E1',
                        },
                      })
                    }
                    className="w-full accent-sky-500"
                  />
                </label>
              </div>
            )}

            {/* 3D Volumetric Smoke / Gas Emitter Box */}
            {selectedObj.type === 'smoke_box' && (
              <div className="space-y-2.5 p-3 rounded-xl bg-[#161922] border border-slate-500/35">
                <div className="text-[11px] font-semibold text-slate-200 uppercase flex items-center gap-1.5">
                  <CloudFog className="w-3.5 h-3.5 text-slate-300" />
                  <span>Volumetric Smoke Emitter Box</span>
                </div>
                <p className="text-[10px] text-slate-400">
                  Scale box X/Y/Z in Transform below to proportionally expand particle puff volume &amp; density.
                </p>
                <label className="flex items-center justify-between bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1.5">
                  <span className="text-slate-300">Gas / Smoke Color</span>
                  <input
                    type="color"
                    value={selectedObj.smokeConfig?.color ?? '#CBD5E1'}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        smokeConfig: {
                          density: selectedObj.smokeConfig?.density ?? 1.2,
                          color: e.target.value,
                          speed: selectedObj.smokeConfig?.speed ?? 1.0,
                        },
                      })
                    }
                    className="w-6 h-5 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Smoke Density</span>
                    <span className="tabular-nums">
                      {(selectedObj.smokeConfig?.density ?? 1.2).toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={3}
                    step={0.1}
                    value={selectedObj.smokeConfig?.density ?? 1.2}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        smokeConfig: {
                          density: parseFloat(e.target.value),
                          color: selectedObj.smokeConfig?.color ?? '#CBD5E1',
                          speed: selectedObj.smokeConfig?.speed ?? 1.0,
                        },
                      })
                    }
                    className="w-full accent-slate-400"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Rise Speed</span>
                    <span className="tabular-nums">
                      {(selectedObj.smokeConfig?.speed ?? 1.0).toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={3}
                    step={0.1}
                    value={selectedObj.smokeConfig?.speed ?? 1.0}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        smokeConfig: {
                          density: selectedObj.smokeConfig?.density ?? 1.2,
                          color: selectedObj.smokeConfig?.color ?? '#CBD5E1',
                          speed: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-slate-400"
                  />
                </label>
              </div>
            )}

            {/* 3D Tree, Leaf & Grass Nature Settings (Separate Leaves, Trunk & Roots Color Customization) */}
            {(selectedObj.type === 'tree_3d' ||
              selectedObj.type === 'leaf_3d' ||
              selectedObj.type === 'grass_3d') && (
              <div className="space-y-2.5 p-3 rounded-xl bg-[#0F1E17] border border-emerald-500/35">
                <div className="text-[11px] font-semibold text-emerald-300 uppercase flex items-center gap-1.5">
                  <Trees className="w-3.5 h-3.5" />
                  <span>3D Tree / Plant Parts &amp; Wind Physics</span>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  <label className="flex items-center justify-between bg-[#0B0D12] border border-[#22293A] rounded px-2.5 py-1.5">
                    <span className="text-emerald-300 font-medium">
                      Leaves / Foliage Color (पत्ता का रंग)
                    </span>
                    <input
                      type="color"
                      value={
                        selectedObj.natureConfig?.leavesColor ??
                        selectedObj.natureConfig?.tintColor ??
                        '#16A34A'
                      }
                      onChange={(e) =>
                        updateObject(selectedObj.id, {
                          natureConfig: {
                            ...selectedObj.natureConfig,
                            density: selectedObj.natureConfig?.density ?? 36,
                            windSway: selectedObj.natureConfig?.windSway ?? true,
                            windSpeed: selectedObj.natureConfig?.windSpeed ?? 1.1,
                            tintColor: e.target.value,
                            leavesColor: e.target.value,
                            trunkColor: selectedObj.natureConfig?.trunkColor ?? '#5C3A21',
                            rootsColor: selectedObj.natureConfig?.rootsColor ?? '#3E2714',
                            variant: selectedObj.natureConfig?.variant ?? 'broadleaf',
                          },
                        })
                      }
                      className="w-6 h-5 bg-transparent cursor-pointer"
                    />
                  </label>

                  {(selectedObj.type === 'tree_3d' || selectedObj.type === 'leaf_3d') && (
                    <>
                      <label className="flex items-center justify-between bg-[#0B0D12] border border-[#22293A] rounded px-2.5 py-1.5">
                        <span className="text-amber-300 font-medium">
                          Trunk / Stem Color (तना का रंग)
                        </span>
                        <input
                          type="color"
                          value={selectedObj.natureConfig?.trunkColor ?? '#5C3A21'}
                          onChange={(e) =>
                            updateObject(selectedObj.id, {
                              natureConfig: {
                                ...selectedObj.natureConfig,
                                density: selectedObj.natureConfig?.density ?? 36,
                                windSway: selectedObj.natureConfig?.windSway ?? true,
                                windSpeed: selectedObj.natureConfig?.windSpeed ?? 1.1,
                                tintColor:
                                  selectedObj.natureConfig?.leavesColor ??
                                  selectedObj.natureConfig?.tintColor ??
                                  '#16A34A',
                                leavesColor:
                                  selectedObj.natureConfig?.leavesColor ??
                                  selectedObj.natureConfig?.tintColor ??
                                  '#16A34A',
                                trunkColor: e.target.value,
                                rootsColor: selectedObj.natureConfig?.rootsColor ?? '#3E2714',
                                variant: selectedObj.natureConfig?.variant ?? 'broadleaf',
                              },
                            })
                          }
                          className="w-6 h-5 bg-transparent cursor-pointer"
                        />
                      </label>

                      <label className="flex items-center justify-between bg-[#0B0D12] border border-[#22293A] rounded px-2.5 py-1.5">
                        <span className="text-orange-300 font-medium">
                          Roots / Base Color (जड़ का रंग)
                        </span>
                        <input
                          type="color"
                          value={selectedObj.natureConfig?.rootsColor ?? '#3E2714'}
                          onChange={(e) =>
                            updateObject(selectedObj.id, {
                              natureConfig: {
                                ...selectedObj.natureConfig,
                                density: selectedObj.natureConfig?.density ?? 36,
                                windSway: selectedObj.natureConfig?.windSway ?? true,
                                windSpeed: selectedObj.natureConfig?.windSpeed ?? 1.1,
                                tintColor:
                                  selectedObj.natureConfig?.leavesColor ??
                                  selectedObj.natureConfig?.tintColor ??
                                  '#16A34A',
                                leavesColor:
                                  selectedObj.natureConfig?.leavesColor ??
                                  selectedObj.natureConfig?.tintColor ??
                                  '#16A34A',
                                trunkColor: selectedObj.natureConfig?.trunkColor ?? '#5C3A21',
                                rootsColor: e.target.value,
                                variant: selectedObj.natureConfig?.variant ?? 'broadleaf',
                              },
                            })
                          }
                          className="w-6 h-5 bg-transparent cursor-pointer"
                        />
                      </label>
                    </>
                  )}
                </div>

                <label className="flex items-center justify-between bg-[#0B0D12] border border-[#22293A] rounded px-2.5 py-1.5 text-[11px] text-slate-200">
                  <span>Wind Sway &amp; Seasonal Leaf Rustle</span>
                  <input
                    type="checkbox"
                    checked={selectedObj.natureConfig?.windSway ?? true}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        natureConfig: {
                          ...selectedObj.natureConfig,
                          density: selectedObj.natureConfig?.density ?? 36,
                          windSway: e.target.checked,
                          windSpeed: selectedObj.natureConfig?.windSpeed ?? 1.1,
                          tintColor: selectedObj.natureConfig?.tintColor ?? '#16A34A',
                          variant: selectedObj.natureConfig?.variant ?? 'broadleaf',
                        },
                      })
                    }
                    className="accent-emerald-500"
                  />
                </label>

                {selectedObj.type === 'grass_3d' && (
                  <label className="block">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>Grass Blade Count</span>
                      <span className="tabular-nums">
                        {selectedObj.natureConfig?.density ?? 36}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={120}
                      step={4}
                      value={selectedObj.natureConfig?.density ?? 36}
                      onChange={(e) =>
                        updateObject(selectedObj.id, {
                          natureConfig: {
                            ...selectedObj.natureConfig,
                            density: Number(e.target.value),
                            windSway: selectedObj.natureConfig?.windSway ?? true,
                            windSpeed: selectedObj.natureConfig?.windSpeed ?? 1.1,
                            tintColor: selectedObj.natureConfig?.tintColor ?? '#22C55E',
                            variant: selectedObj.natureConfig?.variant ?? 'broadleaf',
                          },
                        })
                      }
                      className="w-full accent-emerald-500"
                    />
                  </label>
                )}
              </div>
            )}

            {/* App / Quiz / Ad / Leaderboard Widget Properties */}
            {(selectedObj.type.startsWith('app_') ||
              selectedObj.type === 'ad_widget' ||
              selectedObj.type === 'leaderboard_widget') && (
              <div className="space-y-2.5 p-3 rounded-xl bg-[#131826] border border-indigo-500/35">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-indigo-300 uppercase">
                    App &amp; Quiz Widget
                  </span>
                  {selectedObj.type === 'ad_widget' && (
                    <button
                      type="button"
                      onClick={() => setAdBuilderOpen(true)}
                      className="px-2 py-0.5 rounded bg-amber-600/20 border border-amber-500/40 text-[10px] text-amber-200 flex items-center gap-1"
                    >
                      <Megaphone className="w-3 h-3" />
                      <span>Edit Ads</span>
                    </button>
                  )}
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Display Label</label>
                  <input
                    type="text"
                    value={selectedObj.textContent ?? selectedObj.name}
                    onChange={(e) =>
                      updateObject(selectedObj.id, { textContent: e.target.value })
                    }
                    className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 text-slate-100 outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1">
                    <span className="text-[11px] text-slate-400">Text</span>
                    <input
                      type="color"
                      value={selectedObj.textColor ?? '#F8FAFC'}
                      onChange={(e) =>
                        updateObject(selectedObj.id, { textColor: e.target.value })
                      }
                      className="w-6 h-5 bg-transparent cursor-pointer"
                    />
                  </label>
                  <div>
                    <select
                      value={selectedObj.targetPageName ?? ''}
                      onChange={(e) =>
                        updateObject(selectedObj.id, {
                          targetPageName: e.target.value || undefined,
                        })
                      }
                      className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 text-[11px] text-slate-100 outline-none"
                    >
                      <option value="">No Page Shift</option>
                      {project.scenes.map((sc) => (
                        <option key={sc.id} value={sc.name}>
                          Shift → {sc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Tags & Layers */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="w-3 h-3 text-blue-400" />
                <span>Tag &amp; Layer</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Tag</label>
                  <input
                    type="text"
                    list="dc-common-tags"
                    value={selectedObj.tag ?? ''}
                    placeholder="e.g. Enemy"
                    onChange={(e) =>
                      updateObject(selectedObj.id, { tag: e.target.value || undefined })
                    }
                    className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 text-slate-100 outline-none focus:border-blue-500"
                  />
                  <datalist id="dc-common-tags">
                    {COMMON_TAGS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 mb-1 flex items-center gap-1">
                    <Layers className="w-2.5 h-2.5" />
                    <span>Layer</span>
                  </label>
                  <select
                    value={selectedObj.layer ?? 'Default'}
                    onChange={(e) =>
                      updateObject(selectedObj.id, { layer: e.target.value as ObjectLayer })
                    }
                    className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 text-slate-100 outline-none"
                  >
                    {LAYERS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Endless Loop / Unloop Open-World Controls */}
            {canLoop && (
              <div className="space-y-2 pt-2 border-t border-[#1E2434]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Repeat className="w-3 h-3" />
                    <span>Endless Map / Model Loop</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !selectedObj.endlessLoop;
                      updateObject(selectedObj.id, { endlessLoop: next }, true);
                      showToast(
                        next
                          ? `Endless Loop ON for "${selectedObj.name}".`
                          : `Unlooped "${selectedObj.name}".`
                      );
                    }}
                    className={`px-2.5 py-0.5 rounded border text-[11px] font-semibold ${
                      selectedObj.endlessLoop
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                        : 'bg-[#171D2B] border-[#29334B] text-slate-300 hover:text-white'
                    }`}
                  >
                    {selectedObj.endlessLoop ? 'Unloop' : 'Loop'}
                  </button>
                </div>

                {selectedObj.endlessLoop && (
                  <div className="grid grid-cols-3 gap-1.5 bg-[#0D1119] p-2 rounded-lg border border-[#222B40]">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Axis</span>
                      <select
                        value={selectedObj.loopAxis ?? 'z'}
                        onChange={(e) =>
                          updateObject(selectedObj.id, {
                            loopAxis: e.target.value as 'x' | 'z',
                          })
                        }
                        className="w-full bg-[#151B28] border border-[#27314A] rounded px-1.5 py-1 text-slate-100"
                      >
                        <option value="z">Z-Axis</option>
                        <option value="x">X-Axis</option>
                      </select>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Segment Len</span>
                      <input
                        type="number"
                        min={2}
                        step={1}
                        value={selectedObj.loopSegmentLength ?? 6}
                        onChange={(e) =>
                          updateObject(selectedObj.id, {
                            loopSegmentLength: Math.max(2, Number(e.target.value) || 6),
                          })
                        }
                        className="w-full bg-[#151B28] border border-[#27314A] rounded px-1.5 py-1 text-slate-100 tabular-nums"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Scroll Spd</span>
                      <input
                        type="number"
                        step={0.5}
                        value={selectedObj.loopScrollSpeed ?? 0}
                        onChange={(e) =>
                          updateObject(selectedObj.id, {
                            loopScrollSpeed: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full bg-[#151B28] border border-[#27314A] rounded px-1.5 py-1 text-slate-100 tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Physics & Collider */}
            {!selectedObj.hudLayout && selectedObj.type !== 'audio_sfx' && (
              <div className="space-y-2 pt-2 border-t border-[#1E2434]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                    Collider &amp; Physics
                  </span>
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    Grounded: {isGroundedNow ? 'Yes' : 'Airborne'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Collider Shape</label>
                    <select
                      value={selectedObj.collider?.shape ?? 'box'}
                      onChange={(e) => {
                        const shape = e.target.value as ColliderShape;
                        const prev = selectedObj.collider || {
                          shape,
                          width: 1.2,
                          height: 1.8,
                          depth: 1.2,
                        };
                        updateObject(selectedObj.id, { collider: { ...prev, shape } });
                      }}
                      className="w-full bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1 text-slate-100 outline-none"
                    >
                      <option value="box">Box Collider</option>
                      <option value="sphere">Sphere Collider</option>
                      <option value="circle2d">2D Circle</option>
                      <option value="none">None (Disabled)</option>
                    </select>
                  </div>
                  <div className="flex flex-col justify-end gap-1">
                    <label className="flex items-center justify-between text-[11px] text-slate-300 bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1">
                      <span>Use Gravity</span>
                      <input
                        type="checkbox"
                        checked={
                          selectedObj.useGravity ??
                          (selectedObj.type === 'character_3d' || selectedObj.type === 'enemy_3d')
                        }
                        onChange={(e) =>
                          updateObject(selectedObj.id, { useGravity: e.target.checked })
                        }
                        className="accent-blue-500"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Transform */}
            {!selectedObj.hudLayout && selectedObj.type !== 'audio_sfx' && (
              <div className="space-y-2 pt-2 border-t border-[#1E2434]">
                <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                  Transform
                </div>
                {(['position', 'rotation', 'scale'] as const).map((prop) => (
                  <div key={prop} className="space-y-1">
                    <div className="text-[11px] text-slate-400 capitalize">{prop}</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['x', 'y', 'z'] as const).map((axis) => (
                        <label
                          key={axis}
                          className="flex items-center gap-1 bg-[#0B0D12] border border-[#22293A] rounded px-1.5 py-1"
                        >
                          <span className="text-[10px] text-slate-500 uppercase">{axis}</span>
                          <input
                            type="number"
                            step={prop === 'rotation' ? 5 : 0.25}
                            value={selectedObj[prop][axis]}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              updateObjectTransform(selectedObj.id, {
                                [prop]: { ...selectedObj[prop], [axis]: val },
                              });
                            }}
                            className="w-full bg-transparent text-slate-100 font-mono-code tabular-nums outline-none"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* HUD Layout Properties */}
            {selectedObj.hudLayout && (
              <div className="space-y-2.5 pt-2 border-t border-[#1E2434]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                    HUD Layout ({layoutKey})
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(selectedObj.type === 'joystick' || selectedObj.type.startsWith('button_')) && (
                      <button
                        type="button"
                        onClick={() => setButtonCustomizeObjId(selectedObj.id)}
                        className="px-2 py-0.5 rounded bg-sky-600/20 border border-sky-500/40 text-[11px] text-sky-200"
                      >
                        Image / Color
                      </button>
                    )}
                    {selectedObj.type === 'button_live' && (
                      <button
                        type="button"
                        onClick={() => setLiveStreamModalObjId(selectedObj.id)}
                        className="px-2 py-0.5 rounded bg-rose-600/20 border border-rose-500/40 text-[11px] text-rose-200"
                      >
                        Stream API
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        updateHudOrientationLayout(selectedObj.id, layoutKey, {
                          placed: !selectedObj.hudLayout![layoutKey].placed,
                        })
                      }
                      className="px-2 py-0.5 rounded bg-[#1A2130] text-[11px] text-blue-300"
                    >
                      {selectedObj.hudLayout[layoutKey].placed ? 'Hide on HUD' : 'Place on HUD'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="bg-[#0B0D12] border border-[#22293A] rounded p-1.5">
                    <span className="text-[10px] text-slate-400 block">X %</span>
                    <input
                      type="number"
                      value={selectedObj.hudLayout[layoutKey].xPct}
                      onChange={(e) =>
                        updateHudOrientationLayout(selectedObj.id, layoutKey, {
                          xPct: Number(e.target.value),
                        })
                      }
                      className="w-full bg-transparent text-slate-100 font-mono-code tabular-nums outline-none"
                    />
                  </label>
                  <label className="bg-[#0B0D12] border border-[#22293A] rounded p-1.5">
                    <span className="text-[10px] text-slate-400 block">Y %</span>
                    <input
                      type="number"
                      value={selectedObj.hudLayout[layoutKey].yPct}
                      onChange={(e) =>
                        updateHudOrientationLayout(selectedObj.id, layoutKey, {
                          yPct: Number(e.target.value),
                        })
                      }
                      className="w-full bg-transparent text-slate-100 font-mono-code tabular-nums outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Size (px)</span>
                    <span className="tabular-nums">{selectedObj.hudLayout[layoutKey].sizePx}px</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={160}
                    value={selectedObj.hudLayout[layoutKey].sizePx}
                    onChange={(e) =>
                      updateHudOrientationLayout(selectedObj.id, layoutKey, {
                        sizePx: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-500"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Opacity</span>
                    <span className="tabular-nums">{selectedObj.hudLayout[layoutKey].opacity.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={selectedObj.hudLayout[layoutKey].opacity}
                    onChange={(e) =>
                      updateHudOrientationLayout(selectedObj.id, layoutKey, {
                        opacity: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-blue-500"
                  />
                </label>

                {selectedObj.type === 'joystick' && (
                  <label className="block">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>Dead Zone</span>
                      <span className="tabular-nums">{selectedObj.hudLayout.deadZone.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.4}
                      step={0.02}
                      value={selectedObj.hudLayout.deadZone}
                      onChange={(e) =>
                        updateObject(selectedObj.id, {
                          hudLayout: {
                            ...selectedObj.hudLayout!,
                            deadZone: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-blue-500"
                    />
                  </label>
                )}
              </div>
            )}

            {/* Object Animations Library Strip */}
            {selectedObj.type !== 'audio_sfx' && (
              <div className="space-y-2 pt-2 border-t border-[#1E2434]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                    Animations ({objectAnimations.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setAddAnimModalObjectId(selectedObj.id)}
                    className="text-[11px] text-purple-300 hover:text-purple-200"
                  >
                    + Add Clip
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {objectAnimations.map((clip) => (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => assignAnimationToObject(selectedObj.id, clip.id)}
                      className={`px-2 py-1 rounded text-[11px] border ${
                        selectedObj.animationId === clip.id
                          ? 'bg-purple-600/25 border-purple-500 text-purple-200'
                          : 'bg-[#0B0D12] border-[#22293A] text-slate-400 hover:text-white'
                      }`}
                    >
                      {clip.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Material & Custom Texture */}
            <div className="space-y-2 pt-2 border-t border-[#1E2434]">
              <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                Material &amp; Texture
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 bg-[#0B0D12] border border-[#22293A] rounded px-2 py-1.5 flex-1">
                  <span className="text-slate-400">Color</span>
                  <input
                    type="color"
                    value={selectedObj.material.color}
                    onChange={(e) =>
                      updateObjectMaterial(selectedObj.id, { color: e.target.value })
                    }
                    className="w-6 h-5 bg-transparent cursor-pointer ml-auto"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => hudTexInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded bg-[#1A202F] hover:bg-[#232B3E] border border-[#2B354B] text-slate-200 flex items-center gap-1"
                >
                  <Upload className="w-3.5 h-3.5 text-purple-400" />
                  <span>PNG Texture</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {rightTab === 'attachments' && selectedObj && (
          <div className="p-3.5 space-y-3 text-xs">
            {canConnect2D && (
              <div className="p-2.5 rounded-xl bg-cyan-950/30 border border-cyan-500/35 space-y-1.5">
                <div className="font-semibold text-cyan-200">
                  Connect 2D Control → 3D Scene
                </div>
                <p className="text-[11px] text-slate-400">
                  Link in background logic only OR render transparently over a 3D scene during Play Mode.
                </p>
                <button
                  type="button"
                  onClick={() => setConnectModalObjectId(selectedObj.id)}
                  className="w-full py-1.5 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/35 border border-cyan-500/50 text-cyan-100 font-semibold"
                >
                  Connect / Connect + On Screen...
                </button>
              </div>
            )}

            <div className="text-slate-300">
              Select a target inside <span className="font-semibold text-white">{activeScene.name}</span>:
            </div>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => attachObject(selectedObj.id, null)}
                className={`w-full text-left px-3 py-2 rounded-lg border ${
                  !selectedObj.attachedTo
                    ? 'bg-blue-600/15 border-blue-500 text-blue-200'
                    : 'bg-[#141822] border-[#242B3D] text-slate-400 hover:text-white'
                }`}
              >
                Unattached (None)
              </button>

              {getValidAttachmentTargets(selectedObj, activeScene.objects).map((target) => {
                const active = selectedObj.attachedTo === target.id;
                return (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => attachObject(selectedObj.id, target.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between ${
                      active
                        ? 'bg-emerald-600/15 border-emerald-500 text-emerald-200'
                        : 'bg-[#141822] border-[#242B3D] text-slate-200 hover:border-blue-500/50'
                    }`}
                  >
                    <span className="font-medium">{target.name}</span>
                    <span className="text-[10px] text-slate-400">{target.type}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const RightInspector = React.memo(RightInspectorBase);

