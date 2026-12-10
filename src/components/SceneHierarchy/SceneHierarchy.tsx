import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Box,
  Camera,
  CloudFog,
  Code2,
  Copy,
  Cpu,
  Eraser,
  Eye,
  EyeOff,
  FileImage,
  Film,
  FlipHorizontal,
  FolderTree,
  Gamepad2,
  Gauge,
  GripVertical,
  HelpCircle,
  ImagePlus,
  LayoutGrid,
  Lightbulb,
  Link2,
  Megaphone,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  Repeat,
  Search,
  Trash2,
  Trees,
  Trophy,
  Upload,
  Volume2,
  Wallpaper,
  X,
} from 'lucide-react';
import { isCameraType, isControllerType } from '../../engine/AttachmentManager';
import { createGameObjectFromAsset } from '../../services/AssetService';
import { audioService } from '../../services/AudioService';
import { securityGuardService } from '../../services/SecurityGuardService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { GameObject, ObjectType } from '../../types/object';
import { AddNodeTreePicker } from '../AssetStore/AddNodeTreePicker';

function getObjectIcon(type: ObjectType) {
  if (type.startsWith('camera')) return Camera;
  if (type.startsWith('light')) return Lightbulb;
  if (type === 'mirror_3d') return FlipHorizontal;
  if (type === 'smoke_box') return CloudFog;
  if (type === 'tree_3d' || type === 'grass_3d') return Trees;
  if (type === 'joystick' || type.startsWith('button_')) return Gamepad2;
  if (type === 'fps_counter') return Gauge;
  if (type === 'logic_node') return Cpu;
  if (type === 'audio_sfx') return Volume2;
  if (type === 'background_2d') return Wallpaper;
  if (type === 'ad_widget') return Megaphone;
  if (type === 'leaderboard_widget') return Trophy;
  if (type.startsWith('app_')) return LayoutGrid;
  if (type.endsWith('_2d') || type === 'imported_image') return FileImage;
  return Box;
}

function getCategoryLabel(type: ObjectType): string {
  if (type === 'character_3d' || type === 'character_2d') return 'Characters';
  if (type === 'enemy_3d' || type === 'enemy_2d') return 'Characters & AI';
  if (type.startsWith('camera')) return 'Cameras';
  if (type.startsWith('light')) return 'Lights';
  if (type === 'mirror_3d' || type === 'smoke_box') return '3D FX & Mirrors';
  if (type === 'tree_3d' || type === 'grass_3d') return '3D Nature';
  if (type === 'joystick') return 'Joysticks';
  if (type.startsWith('button_') || type === 'fps_counter') return 'HUD & Controls';
  if (type === 'logic_node') return 'Logic Nodes';
  if (type === 'audio_sfx') return 'Audio';
  if (type === 'ad_widget' || type === 'leaderboard_widget' || type.startsWith('app_'))
    return 'App & Quiz Widgets';
  if (type === 'imported_image') return 'Imported Images';
  if (type === 'imported_file') return 'Imported Files';
  if (
    type === 'sprite_2d' ||
    type === 'cube_2d' ||
    type === 'sphere_2d' ||
    type === 'background_2d' ||
    type === 'hud_element'
  )
    return '2D Sprites & Map';
  return '3D Models & Map';
}

function isConnectable2DControl(obj: GameObject): boolean {
  return (
    obj.type === 'joystick' ||
    obj.type.startsWith('button_') ||
    obj.type === 'fps_counter' ||
    obj.type === 'hud_element' ||
    obj.type === 'sprite_2d' ||
    obj.type === 'logic_node'
  );
}

function isLoopableMapOrModel(obj: GameObject): boolean {
  return (
    obj.type === 'plane' ||
    obj.type === 'cube' ||
    obj.type === 'sphere' ||
    obj.type === 'environment_3d' ||
    obj.type === 'model_3d' ||
    obj.type === 'tree_3d' ||
    obj.type === 'grass_3d' ||
    obj.type === 'background_2d' ||
    obj.type === 'sprite_2d'
  );
}

function isCutoutImageType(type: ObjectType): boolean {
  return (
    type === 'sprite_2d' ||
    type === 'character_2d' ||
    type === 'enemy_2d' ||
    type === 'imported_image'
  );
}

const SceneHierarchyBase: React.FC = () => {
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [audioMenuId, setAudioMenuId] = useState<string | null>(null);
  const [nodeMenuId, setNodeMenuId] = useState<string | null>(null);
  const [bgTargetObjId, setBgTargetObjId] = useState<string | null>(null);
  const [nodeTreeModalState, setNodeTreeModalState] = useState<{
    open: boolean;
    parentObjectId: string | null;
  }>({ open: false, parentObjectId: null });

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const bgPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);

  const project = useSceneStore((s) => s.project);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const animations = useSceneStore((s) => s.project.animations);
  const selectedObjectId = useSceneStore((s) => s.selectedObjectId);
  const selectObject = useSceneStore((s) => s.selectObject);
  const renameObject = useSceneStore((s) => s.renameObject);
  const deleteObject = useSceneStore((s) => s.deleteObject);
  const duplicateObject = useSceneStore((s) => s.duplicateObject);
  const toggleVisibility = useSceneStore((s) => s.toggleObjectVisibility);
  const updateObject = useSceneStore((s) => s.updateObject);
  const saveObjectAsPrefab = useSceneStore((s) => s.saveObjectAsPrefab);

  const setRightTab = useRuntimeStore((s) => s.setRightTab);
  const setAddAnimModalObjectId = useRuntimeStore((s) => s.setAddAnimModalObjectId);
  const setAttachModalObjectId = useRuntimeStore((s) => s.setAttachModalObjectId);
  const setStoreOpen = useRuntimeStore((s) => s.setStoreOpen);
  const setAudioPickerOpen = useRuntimeStore((s) => s.setAudioPickerOpen);
  const setConnectModalObjectId = useRuntimeStore((s) => s.setConnectModalObjectId);
  const setButtonCustomizeObjId = useRuntimeStore((s) => s.setButtonCustomizeObjId);
  const setBgEraserObjectId = useRuntimeStore((s) => s.setBgEraserObjectId);
  const setQuizBuilderOpen = useRuntimeStore((s) => s.setQuizBuilderOpen);
  const setAdBuilderOpen = useRuntimeStore((s) => s.setAdBuilderOpen);
  const recordQuarantinedItem = useRuntimeStore((s) => s.recordQuarantinedItem);
  const showToast = useRuntimeStore((s) => s.showToast);
  const stagedPointerDragId = useRuntimeStore((s) => s.stagedPointerDragId);
  const setStagedPointerDragId = useRuntimeStore((s) => s.setStagedPointerDragId);

  const stagedItems = activeScene.objects.filter(
    (o) => o.stagedOnly && o.name.toLowerCase().includes(query.toLowerCase())
  );
  const placedObjects = activeScene.objects.filter(
    (o) => !o.stagedOnly && o.name.toLowerCase().includes(query.toLowerCase())
  );

  // Group active placed items cleanly by category
  const grouped = new Map<string, GameObject[]>();
  for (const obj of placedObjects) {
    const cat = getCategoryLabel(obj.type);
    const list = grouped.get(cat) ?? [];
    list.push(obj);
    grouped.set(cat, list);
  }

  const handleImportAssetFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const isImage = file.type.startsWith('image/');
      if (isImage) {
        const check = securityGuardService.validateImageSource(url);
        if (!check.allowed) {
          recordQuarantinedItem({
            source: `Hierarchy Upload · ${file.name}`,
            category: 'resource',
            reason: check.reason || 'Blocked unsafe image file.',
          });
          showToast(check.reason || 'Blocked unsafe image upload.');
          return;
        }
      }
      const targetType: ObjectType =
        isImage && activeScene.type === '3d'
          ? 'plane'
          : isImage
          ? 'imported_image'
          : 'imported_file';
      const obj = createGameObjectFromAsset(
        targetType,
        file.name.replace(/\.[^/.]+$/, ''),
        activeScene.objects.length,
        isImage ? url : undefined
      );
      useSceneStore.getState().addObject(obj);
      showToast(
        isImage && activeScene.type === '3d'
          ? `Imported "${file.name}" onto a 3D Plane surface.`
          : `Imported "${file.name}".`
      );
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePickBgPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const check = securityGuardService.validateImageSource(url);
      if (!check.allowed) {
        recordQuarantinedItem({
          source: `2D Background Photo · ${file.name}`,
          category: 'resource',
          reason: check.reason || 'Blocked unsafe background photo.',
        });
        showToast(check.reason || 'Blocked unsafe background photo.');
        setBgTargetObjId(null);
        return;
      }
      const targetId =
        bgTargetObjId ||
        activeScene.objects.find((o) => o.type === 'background_2d')?.id;
      if (targetId) {
        updateObject(targetId, { spriteUrl: url, stagedOnly: false, visible: true });
      }
      useSceneStore.getState().updateSceneBackground2D({ imageUrl: url });
      showToast(`Background photo loaded: ${file.name}`);
      setBgTargetObjId(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleStage2DBackground = () => {
    const count = activeScene.objects.filter((o) => o.type === 'background_2d').length + 1;
    const bg = createGameObjectFromAsset(
      'background_2d',
      count === 1 ? 'Background_2D' : `Background_2D_${count}`,
      activeScene.objects.length,
      undefined,
      { stagedOnly: true }
    );
    useSceneStore.getState().addObject(bg);
    showToast('Background_2D staged. Drag onto 2D viewport, or long-press to select photo.');
  };

  const handleQuickPlaceStaged = (obj: GameObject) => {
    if (obj.hudLayout) {
      updateObject(obj.id, {
        stagedOnly: false,
        hudLayout: {
          ...obj.hudLayout,
          portrait: { ...obj.hudLayout.portrait, placed: true },
          landscape: { ...obj.hudLayout.landscape, placed: true },
        },
      });
    } else {
      updateObject(obj.id, { stagedOnly: false, visible: true });
      if (obj.type === 'background_2d' && obj.spriteUrl) {
        useSceneStore.getState().updateSceneBackground2D({ imageUrl: obj.spriteUrl });
      }
    }
    selectObject(obj.id);
    showToast(`Placed "${obj.name}" onto screen.`);
  };

  const startLongPress = (obj: GameObject, e: React.PointerEvent) => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimer.current = window.setTimeout(() => {
      if (obj.type === 'background_2d') {
        setBgTargetObjId(obj.id);
        bgPhotoInputRef.current?.click();
      } else if (obj.type === 'audio_sfx') {
        setAudioMenuId(obj.id);
      } else {
        selectObject(obj.id);
        setNodeMenuId(obj.id);
      }
    }, 450);
  };

  const cancelLongPress = () => {
    longPressStartRef.current = null;
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handlePointerMoveLongPress = (obj: GameObject, e: React.PointerEvent) => {
    const start = longPressStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) {
      cancelLongPress();
      if (
        e.pointerType === 'touch' &&
        (obj.stagedOnly ||
          obj.hudLayout ||
          obj.type === 'ad_widget' ||
          obj.type === 'background_2d' ||
          obj.type === 'sprite_2d')
      ) {
        setStagedPointerDragId(obj.id);
      }
    }
  };

  return (
    <div
      className="flex flex-col h-full bg-[#10131B] border-r border-[#212737] select-none"
      onClick={() => {
        if (audioMenuId) setAudioMenuId(null);
        if (nodeMenuId) setNodeMenuId(null);
      }}
    >
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*,.json,.glb,.gltf"
        className="hidden"
        onChange={handleImportAssetFile}
      />
      <input
        ref={bgPhotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePickBgPhoto}
      />

      {/* Header */}
      <div className="px-3 py-2.5 border-b border-[#1E2434] flex items-center justify-between gap-1.5">
        <span className="text-xs font-semibold tracking-wide text-slate-200 uppercase truncate">
          Hierarchy
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {activeScene.type === '2d' && (
            <button
              type="button"
              onClick={handleStage2DBackground}
              title="Add 2D Background (Stages in list; drag to canvas or long-press for photo)"
              className="px-1.5 py-1 rounded bg-[#181D29] hover:bg-[#22293A] border border-[#283148] text-[10px] font-medium text-cyan-300 flex items-center gap-1"
            >
              <ImagePlus className="w-3 h-3" />
              <span>BG</span>
            </button>
          )}
          {activeScene.type === 'quiz_game' && (
            <button
              type="button"
              onClick={() => setQuizBuilderOpen(true)}
              title="Add Quiz Question"
              className="px-1.5 py-1 rounded bg-cyan-600/20 border border-cyan-500/40 text-[10px] font-medium text-cyan-200 flex items-center gap-1"
            >
              <HelpCircle className="w-3 h-3" />
              <span>+Quiz</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAdBuilderOpen(true)}
            title="Add Ads (In-App, AdMob, or Custom Code)"
            className="px-1.5 py-1 rounded bg-amber-600/20 border border-amber-500/40 text-[10px] font-medium text-amber-200 flex items-center gap-1"
          >
            <Megaphone className="w-3 h-3" />
            <span>Ads</span>
          </button>
          <button
            type="button"
            onClick={() => setAudioPickerOpen(true)}
            title="Add Audio (Open Audio or Direct Audio Presets)"
            className="p-1.5 rounded bg-[#181D29] hover:bg-[#22293A] text-slate-300 hover:text-amber-300"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            title="Import Image or File"
            className="p-1.5 rounded bg-[#181D29] hover:bg-[#22293A] text-slate-300 hover:text-white"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              setNodeTreeModalState({
                open: true,
                parentObjectId: selectedObjectId,
              })
            }
            title="Open Complete Add Node Tree (2D, Node2D, Control/UI, Buttons/Sliders & Node3D)"
            className="px-2 py-1 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 text-[11px] font-medium flex items-center gap-1"
          >
            <FolderTree className="w-3 h-3" />
            <span>+Node</span>
          </button>
          <button
            type="button"
            onClick={() => setStoreOpen(true)}
            title="Add from Asset Store"
            className="px-2 py-1 rounded bg-blue-600/20 border border-blue-500/40 text-blue-300 hover:bg-blue-600/30 text-[11px] font-medium flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-2.5 py-2 border-b border-[#1A202E]">
        <div className="flex items-center gap-1.5 bg-[#0B0D12] border border-[#222838] rounded-lg px-2 py-1">
          <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter objects..."
            className="w-full bg-transparent text-xs text-slate-200 placeholder:text-slate-500 outline-none"
          />
        </div>
      </div>

      {/* Object Tree + Staging List */}
      <div className="flex-1 overflow-y-auto gpu-scroll px-2 py-2 space-y-3">
        {/* Staging List (Drag & Drop onto Screen) */}
        {stagedItems.length > 0 && (
          <div className="rounded-xl border border-cyan-500/30 bg-[#0D1420] p-2 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-cyan-300 px-1">
              <span>Staging List · {stagedItems.length}</span>
              <span className="text-[9px] text-slate-400 font-normal">Drag to Screen</span>
            </div>
            <div className="space-y-1">
              {stagedItems.map((obj) => {
                const Icon = getObjectIcon(obj.type);
                const isSelected = selectedObjectId === obj.id;
                return (
                  <div
                    key={obj.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/firescript-hud-id', obj.id);
                    }}
                    onClick={() => selectObject(obj.id)}
                    onPointerDown={(e) => startLongPress(obj, e)}
                    onPointerMove={(e) => handlePointerMoveLongPress(obj, e)}
                    onPointerUp={cancelLongPress}
                    onPointerCancel={cancelLongPress}
                    onPointerLeave={cancelLongPress}
                    className={`flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 border cursor-grab active:cursor-grabbing ${
                      stagedPointerDragId === obj.id
                        ? 'bg-cyan-500/30 border-cyan-400 text-white'
                        : isSelected
                        ? 'bg-cyan-600/20 border-cyan-500/60 text-white'
                        : 'bg-[#141C2B] border-[#232E45] text-slate-200 hover:border-cyan-500/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setStagedPointerDragId(obj.id);
                        }}
                        title="Press and drag onto screen"
                        className="touch-none cursor-grab active:cursor-grabbing"
                      >
                        <GripVertical className="w-3 h-3 text-cyan-400 shrink-0" />
                      </span>
                      <Icon className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      <span className="text-xs font-medium truncate">{obj.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {obj.type === 'background_2d' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBgTargetObjId(obj.id);
                            bgPhotoInputRef.current?.click();
                          }}
                          className="px-1.5 py-0.5 rounded bg-purple-600/20 text-purple-200 text-[10px] font-medium"
                        >
                          Photo
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuickPlaceStaged(obj);
                        }}
                        className="px-1.5 py-0.5 rounded bg-cyan-600/25 hover:bg-cyan-600/40 text-cyan-200 text-[10px] font-medium"
                      >
                        Place
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {Array.from(grouped.entries()).map(([category, items]) => (
          <div key={category}>
            <div className="px-1.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {category} · {items.length}
            </div>
            <div className="space-y-1">
              {items.map((obj) => {
                const Icon = getObjectIcon(obj.type);
                const isSelected = selectedObjectId === obj.id;
                const canAttach = isControllerType(obj.type) || isCameraType(obj.type);
                const canConnect3D = isConnectable2DControl(obj);
                const canLoop = isLoopableMapOrModel(obj);
                const attachedObj = obj.attachedTo
                  ? activeScene.objects.find((o) => o.id === obj.attachedTo) ??
                    project.scenes.flatMap((s) => s.objects).find((o) => o.id === obj.attachedTo)
                  : null;
                const linked3dScene = obj.linked3dSceneId
                  ? project.scenes.find((s) => s.id === obj.linked3dSceneId)
                  : null;
                const assignedAnim = obj.animationId
                  ? animations.find((a) => a.id === obj.animationId)
                  : null;

                return (
                  <div
                    key={obj.id}
                    draggable={Boolean(
                      obj.hudLayout ||
                        obj.type === 'ad_widget' ||
                        obj.type === 'background_2d' ||
                        obj.type === 'sprite_2d'
                    )}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/firescript-hud-id', obj.id);
                    }}
                    onClick={() => selectObject(obj.id)}
                    onPointerDown={(e) => startLongPress(obj, e)}
                    onPointerMove={(e) => handlePointerMoveLongPress(obj, e)}
                    onPointerUp={cancelLongPress}
                    onPointerCancel={cancelLongPress}
                    onPointerLeave={cancelLongPress}
                    className={`perf-row relative group rounded-lg px-2 py-1.5 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600/15 border-blue-500/50 text-white'
                        : 'bg-[#141822]/70 border-transparent hover:border-[#252D40] text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {(obj.hudLayout || obj.type === 'ad_widget') && (
                          <span
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setStagedPointerDragId(obj.id);
                            }}
                            title="Drag onto Viewport HUD"
                            className="text-slate-500 cursor-grab touch-none"
                          >
                            <GripVertical className="w-3 h-3" />
                          </span>
                        )}
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-blue-400' : 'text-slate-400'
                          }`}
                        />
                        {renamingId === obj.id ? (
                          <input
                            autoFocus
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            onBlur={() => {
                              if (renameDraft.trim()) renameObject(obj.id, renameDraft.trim());
                              setRenamingId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                if (renameDraft.trim()) renameObject(obj.id, renameDraft.trim());
                                setRenamingId(null);
                              }
                            }}
                            className="bg-[#0B0D12] border border-blue-500 rounded px-1 text-xs text-white w-24 outline-none"
                          />
                        ) : (
                          <span
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setRenamingId(obj.id);
                              setRenameDraft(obj.name);
                            }}
                            className="text-xs font-medium truncate"
                          >
                            {obj.name}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {obj.type === 'audio_sfx' ? (
                          <>
                            <button
                              type="button"
                              title="Play Audio Preview"
                              onClick={(e) => {
                                e.stopPropagation();
                                audioService.playNamedAudio(obj.name, activeScene.objects);
                              }}
                              className="p-1 rounded text-emerald-400 hover:bg-emerald-500/15"
                            >
                              <Play className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Audio Actions"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAudioMenuId(audioMenuId === obj.id ? null : obj.id);
                              }}
                              className="p-1 rounded text-slate-400 hover:text-white"
                            >
                              <MoreVertical className="w-3 h-3" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              title="Save as Prefab"
                              onClick={(e) => {
                                e.stopPropagation();
                                saveObjectAsPrefab(obj.id);
                                showToast(`Saved "${obj.name}" as Prefab.`);
                              }}
                              className="p-1 rounded text-slate-500 hover:text-cyan-300 opacity-0 group-hover:opacity-100"
                            >
                              <BookmarkPlus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Rename"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRenamingId(obj.id);
                                setRenameDraft(obj.name);
                              }}
                              className="p-1 rounded text-slate-500 hover:text-white opacity-0 group-hover:opacity-100"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Duplicate"
                              onClick={(e) => {
                                e.stopPropagation();
                                duplicateObject(obj.id);
                              }}
                              className="p-1 rounded text-slate-500 hover:text-white opacity-0 group-hover:opacity-100"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title={obj.visible ? 'Hide' : 'Show'}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleVisibility(obj.id);
                              }}
                              className="p-1 rounded text-slate-500 hover:text-white"
                            >
                              {obj.visible ? (
                                <Eye className="w-3 h-3" />
                              ) : (
                                <EyeOff className="w-3 h-3 text-amber-400" />
                              )}
                            </button>
                            <button
                              type="button"
                              title="Delete"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteObject(obj.id);
                              }}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Node Menu (Edit Script / Done)"
                              onClick={(e) => {
                                e.stopPropagation();
                                selectObject(obj.id);
                                setNodeMenuId(nodeMenuId === obj.id ? null : obj.id);
                              }}
                              className="p-1 rounded text-slate-300 hover:text-amber-300 hover:bg-slate-800/70"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Inline metadata line (nodeClass / parent / tag / loop / cross-scene link) */}
                    {(obj.nodeClass ||
                      obj.parentContainerId ||
                      obj.tag ||
                      obj.endlessLoop ||
                      (linked3dScene && obj.linkMode && obj.linkMode !== 'none')) && (
                      <div className="mt-0.5 text-[10px] text-slate-400 truncate flex items-center gap-1 flex-wrap">
                        {obj.nodeClass && (
                          <span className="px-1.5 py-0.1 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-[9px]">
                            {obj.nodeClass}
                          </span>
                        )}
                        {obj.parentContainerId && (
                          <span className="text-amber-300">
                            ↳ inside{' '}
                            {activeScene.objects.find((p) => p.id === obj.parentContainerId)
                              ?.name || 'Parent'}
                          </span>
                        )}
                        {obj.tag && obj.tag !== obj.nodeClass && <span>Tag: {obj.tag}</span>}
                        {obj.endlessLoop && <span className="text-emerald-300">Endless Loop</span>}
                        {linked3dScene && obj.linkMode && obj.linkMode !== 'none' && (
                          <span className="text-cyan-300">
                            {obj.linkMode === 'on_screen' ? 'On Screen' : 'Logic'} → {linked3dScene.name}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Universal Node 3-Dot Action Menu (Edit Script & Done without forcing image customization) */}
                    {nodeMenuId === obj.id && obj.type !== 'audio_sfx' && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1.5 rounded-lg bg-[#0D1119] border border-blue-500/45 p-1.5 space-y-1 text-[11px] shadow-xl"
                      >
                        <div className="px-2 py-0.5 text-[10px] font-semibold text-slate-400 flex items-center justify-between border-b border-[#1E2638]">
                          <span className="truncate">{obj.name} · Actions</span>
                          {obj.nodeClass && (
                            <span className="font-mono text-[9px] text-cyan-300">{obj.nodeClass}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            selectObject(obj.id);
                            setRightTab('script');
                            setButtonCustomizeObjId(obj.id);
                            setNodeMenuId(null);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/40 text-blue-200 font-semibold flex items-center gap-2"
                        >
                          <Code2 className="w-3.5 h-3.5 text-blue-400" />
                          <span>Edit Script (C++ / C# / C / FireScript)</span>
                        </button>
                        {(obj.type === 'joystick' ||
                          obj.type.startsWith('button_') ||
                          obj.type === 'sprite_2d' ||
                          obj.type === 'character_2d') && (
                          <button
                            type="button"
                            onClick={() => {
                              selectObject(obj.id);
                              setButtonCustomizeObjId(obj.id);
                              setNodeMenuId(null);
                            }}
                            className="w-full text-left px-2.5 py-1 rounded hover:bg-slate-800 text-slate-300 flex items-center gap-2"
                          >
                            <ImagePlus className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Customize Color / Optional Image</span>
                          </button>
                        )}
                        <div className="flex items-center justify-end pt-0.5">
                          <button
                            type="button"
                            onClick={() => setNodeMenuId(null)}
                            className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-semibold"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Audio 3-dot/Long-press Menu */}
                    {audioMenuId === obj.id && obj.type === 'audio_sfx' && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1.5 rounded-lg bg-[#0D1119] border border-[#2B354D] p-1 space-y-0.5 text-[11px]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            audioService.playNamedAudio(obj.name, activeScene.objects);
                            setAudioMenuId(null);
                          }}
                          className="w-full text-left px-2 py-1 rounded hover:bg-emerald-500/15 text-emerald-300 flex items-center gap-1.5"
                        >
                          <Play className="w-3 h-3" />
                          <span>Play Audio</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(obj.id);
                            setRenameDraft(obj.name);
                            setAudioMenuId(null);
                          }}
                          className="w-full text-left px-2 py-1 rounded hover:bg-blue-500/15 text-slate-200 flex items-center gap-1.5"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Rename Audio</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deleteObject(obj.id);
                            setAudioMenuId(null);
                          }}
                          className="w-full text-left px-2 py-1 rounded hover:bg-rose-500/15 text-rose-400 flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete Audio</span>
                        </button>
                      </div>
                    )}

                    {/* Quick Action Strip */}
                    {obj.type !== 'audio_sfx' && (
                      <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectObject(obj.id);
                            setRightTab('script');
                          }}
                          className="px-1.5 py-0.5 rounded bg-[#1A2030] hover:bg-blue-600/30 border border-[#283148] text-[10px] font-medium text-blue-300 flex items-center gap-1"
                        >
                          <Code2 className="w-2.5 h-2.5" />
                          <span>Script</span>
                        </button>

                        {obj.type === 'background_2d' ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBgTargetObjId(obj.id);
                              bgPhotoInputRef.current?.click();
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#1F1A30] hover:bg-purple-600/30 border border-[#342B4F] text-[10px] font-medium text-purple-300 flex items-center gap-1"
                          >
                            <ImagePlus className="w-2.5 h-2.5" />
                            <span>Photo</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectObject(obj.id);
                              setAddAnimModalObjectId(obj.id);
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#1F1A30] hover:bg-purple-600/30 border border-[#342B4F] text-[10px] font-medium text-purple-300 flex items-center gap-1"
                          >
                            <Film className="w-2.5 h-2.5" />
                            <span>{assignedAnim ? assignedAnim.name : 'Anim'}</span>
                          </button>
                        )}

                        {canLoop && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextLoop = !obj.endlessLoop;
                              updateObject(obj.id, { endlessLoop: nextLoop }, true);
                              showToast(
                                nextLoop
                                  ? `Endless Loop enabled on "${obj.name}".`
                                  : `Unlooped "${obj.name}".`
                              );
                            }}
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-medium flex items-center gap-1 ${
                              obj.endlessLoop
                                ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                                : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:text-white'
                            }`}
                          >
                            <Repeat className="w-2.5 h-2.5" />
                            <span>{obj.endlessLoop ? 'Unloop' : 'Loop'}</span>
                          </button>
                        )}

                        {canAttach && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectObject(obj.id);
                              setAttachModalObjectId(obj.id);
                            }}
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-medium flex items-center gap-1 ${
                              attachedObj
                                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                                : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:text-white'
                            }`}
                          >
                            <Link2 className="w-2.5 h-2.5" />
                            <span>{attachedObj ? attachedObj.name : 'Attach'}</span>
                          </button>
                        )}

                        {(obj.type === 'joystick' || obj.type.startsWith('button_')) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectObject(obj.id);
                              setButtonCustomizeObjId(obj.id);
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#182132] hover:bg-blue-600/30 border border-[#283550] text-[10px] font-medium text-sky-300"
                          >
                            Style
                          </button>
                        )}

                        {isCutoutImageType(obj.type) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectObject(obj.id);
                              setBgEraserObjectId(obj.id);
                            }}
                            title="Remove Photo Background (Transparent PNG Cutout)"
                            className="px-1.5 py-0.5 rounded bg-teal-600/20 hover:bg-teal-600/35 border border-teal-500/40 text-[10px] font-medium text-teal-200 flex items-center gap-1"
                          >
                            <Eraser className="w-2.5 h-2.5" />
                            <span>Cutout</span>
                          </button>
                        )}

                        {obj.type === 'ad_widget' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectObject(obj.id);
                              setAdBuilderOpen(true);
                            }}
                            className="px-1.5 py-0.5 rounded bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/40 text-[10px] font-medium text-amber-200"
                          >
                            Ad Setup
                          </button>
                        )}

                        {canConnect3D && activeScene.type === '2d' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectObject(obj.id);
                              setConnectModalObjectId(obj.id);
                            }}
                            className="px-1.5 py-0.5 rounded bg-cyan-600/15 hover:bg-cyan-600/30 border border-cyan-500/40 text-[10px] font-medium text-cyan-200"
                          >
                            Connect
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectObject(obj.id);
                            setNodeTreeModalState({
                              open: true,
                              parentObjectId: obj.id,
                            });
                          }}
                          title={`Add a 2D, 3D, Control or Utility child node inside "${obj.name}"`}
                          className="px-1.5 py-0.5 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-[10px] font-medium text-emerald-200 flex items-center gap-0.5"
                        >
                          <Plus className="w-2.5 h-2.5" />
                          <span>+Child</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Add Node Tree Modal */}
      {nodeTreeModalState.open && (
        <div
          onClick={() => setNodeTreeModalState({ open: false, parentObjectId: null })}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl rounded-2xl bg-[#121620] border border-[#273044] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            <div className="px-5 py-3.5 border-b border-[#21283A] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <FolderTree className="w-4 h-4 text-emerald-400" />
                  <span>Add Node — Complete 2D, Node2D, Control/UI, Buttons/Sliders &amp; Node3D Tree</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Select any Node, Viewport, Window, SubViewport, Node3D, CanvasItem, Node2D, Control, Container, Button, or Slider/ScrollBar to add into your scene or selected parent object.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNodeTreeModalState({ open: false, parentObjectId: null })}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <AddNodeTreePicker
              parentObjectId={nodeTreeModalState.parentObjectId}
              onAddedNode={() => setNodeTreeModalState({ open: false, parentObjectId: null })}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export const SceneHierarchy = React.memo(SceneHierarchyBase);

