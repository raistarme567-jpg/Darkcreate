import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronLeft,
  Copy,
  Download,
  EyeOff,
  FolderPlus,
  Grid,
  Image as ImageIcon,
  Lightbulb,
  Move,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scale,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Undo2,
  Volume2,
  Bone,
  Crosshair,
  CloudRain,
  Repeat,
  Share2,
  Globe,
} from 'lucide-react';
import {
  createGameObjectFromAsset,
  detectAutoWeatherAndSky,
  publishCommunityStoreAsset,
} from '../../services/AssetService';
import { audioService } from '../../services/AudioService';
import {
  CAMERA_PRESETS,
  SEASON_PRESETS,
  SKY_PRESETS,
  STUDIO_LIGHTING_PRESETS,
  WEATHER_PRESETS,
  buildLightingPatchForSeason,
  buildLightingPatchForSky,
  resolveSkyPreset,
} from '../../services/EnvironmentPresets';
import { securityGuardService } from '../../services/SecurityGuardService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import type { SelectionMode3D } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { Custom3DModelCategory, ObjectType } from '../../types/object';

type EditPopover =
  | 'material'
  | 'smoothing'
  | 'segments'
  | 'models'
  | 'sky'
  | 'weather'
  | 'lighting_tone'
  | 'camera'
  | 'text'
  | 'sell_store'
  | null;

const Viewport3DOverlaysBase: React.FC = () => {
  const [barMode, setBarMode] = useState<'edit' | 'create'>('edit');
  const [popover, setPopover] = useState<EditPopover>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [textDraft, setTextDraft] = useState('FIRESCRIPT');
  const [storeSellName, setStoreSellName] = useState('');
  const [storeSellCategory, setStoreSellCategory] = useState<Custom3DModelCategory>('block');
  const [isDetectingAutoEnv, setIsDetectingAutoEnv] = useState(false);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const skyPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const envPressTimerRef = useRef<number | null>(null);

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const selectedObj = useSceneStore((s) => s.getSelectedObject());
  const undo = useSceneStore((s) => s.undo);
  const redo = useSceneStore((s) => s.redo);
  const historyPast = useSceneStore((s) => s.historyPast);
  const historyFuture = useSceneStore((s) => s.historyFuture);

  const isPlaying = useRuntimeStore((s) => s.isPlaying);
  const activeTool3D = useRuntimeStore((s) => s.activeTool3D);
  const setActiveTool3D = useRuntimeStore((s) => s.setActiveTool3D);
  const selectionMode3D = useRuntimeStore((s) => s.selectionMode3D);
  const setSelectionMode3D = useRuntimeStore((s) => s.setSelectionMode3D);
  const editorView = useRuntimeStore((s) => s.editorView);

  useEffect(() => {
    if (selectedObj && !selectedObj.hudLayout) {
      setBarMode('edit');
    }
  }, [selectedObj?.id]);

  if (isPlaying || (activeScene.type !== '3d' && activeScene.type !== '2d')) return null;
  const is2DScene = activeScene.type === '2d';

  const selectionModes: { id: SelectionMode3D; label: string; badge: string }[] = [
    { id: 'object', label: 'Object Mode', badge: 'OBJ' },
    { id: 'face', label: 'Face Mode', badge: 'FACE' },
    { id: 'edge', label: 'Edge Mode', badge: 'EDGE' },
    { id: 'vertex', label: 'Vertex Mode', badge: 'VTX' },
  ];

  const handleSpawn3D = (type: ObjectType, label: string) => {
    const count = activeScene.objects.length + 1;
    const obj = createGameObjectFromAsset(type, `${label}_${count}`, count);
    useSceneStore.getState().addObject(obj);
    setPopover(null);
  };

  const handleExportObject = () => {
    if (!selectedObj) return;
    const data = JSON.stringify(selectedObj, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedObj.name}.fsmodel.json`;
    a.click();
    URL.revokeObjectURL(url);
    useRuntimeStore
      .getState()
      .addLog('info', 'Export', `Exported 3D object "${selectedObj.name}".`);
  };

  const handleAutoDetectEnv = async (mode: 'sky' | 'weather' | 'both') => {
    if (isDetectingAutoEnv) return;
    setIsDetectingAutoEnv(true);
    try {
      const pState = usePlatformStore.getState();
      const result = await detectAutoWeatherAndSky({
        email: pState.authSession.email || pState.creatorProfile.email,
        userName: pState.creatorProfile.name || pState.authSession.accountName,
      });
      const lighting = useSceneStore.getState().getActiveScene().lightingSettings;
      const skyPresetDef = resolveSkyPreset(result.skyPreset) || resolveSkyPreset('day')!;
      const skyPatch =
        mode === 'sky' || mode === 'both' ? buildLightingPatchForSky(skyPresetDef) : {};

      useSceneStore.getState().updateSceneLighting({
        ...skyPatch,
        ...(mode === 'sky' || mode === 'both' ? { autoSky: true } : {}),
        ...(mode === 'weather' || mode === 'both'
          ? {
              autoWeather: true,
              weatherEnabled: result.weatherPreset !== 'none',
              weatherPreset: result.weatherPreset,
              seasonPreset: result.seasonPreset,
            }
          : {}),
        detectedCountry: result.country,
        detectedCity: result.city,
        detectedIp: result.ip,
        detectedWeatherLabel: result.weatherLabel,
        lastAutoDetectedAt: new Date().toISOString(),
      });
      if (
        (mode === 'weather' || mode === 'both') &&
        lighting.weatherSoundEnabled !== false &&
        result.weatherPreset !== 'none'
      ) {
        audioService.startWeatherAmbience(result.weatherPreset);
      }
      useRuntimeStore
        .getState()
        .showToast(
          `Auto ${mode.toUpperCase()}: ${result.weatherLabel} (${result.city ? `${result.city}, ` : ''}${result.country})`
        );
    } catch {
      useRuntimeStore.getState().showToast('Auto environment applied using local time & season.');
    } finally {
      setIsDetectingAutoEnv(false);
    }
  };

  const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const check = securityGuardService.validateImageSource(dataUrl);
      if (!check.allowed) {
        useRuntimeStore.getState().recordQuarantinedItem({
          source: `3D Media · ${file.name}`,
          category: 'resource',
          reason: check.reason || 'Blocked unsafe media photo',
        });
        useRuntimeStore.getState().showToast(check.reason || 'Blocked unsafe image file.');
        return;
      }
      const obj = createGameObjectFromAsset(
        'media_3d',
        file.name.replace(/\.[^/.]+$/, ''),
        activeScene.objects.length,
        dataUrl
      );
      useSceneStore.getState().addObject(obj);
      useRuntimeStore.getState().showToast(`Placed 3D Sticker / Media "${obj.name}".`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSkyPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const check = securityGuardService.validateImageSource(dataUrl);
      if (!check.allowed) {
        useRuntimeStore.getState().recordQuarantinedItem({
          source: `Custom 3D Sky · ${file.name}`,
          category: 'resource',
          reason: check.reason || 'Blocked unsafe sky photo',
        });
        useRuntimeStore.getState().showToast(check.reason || 'Blocked unsafe sky photo.');
        return;
      }
      useSceneStore.getState().updateSceneLighting({
        skyEnabled: true,
        skyCustomImageUrl: dataUrl,
      });
      useRuntimeStore.getState().showToast(`Custom 3D Sky photo applied (${file.name}).`);
      setPopover(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <>
      <input
        ref={mediaInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleMediaUpload}
      />
      <input
        ref={skyPhotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleSkyPhotoUpload}
      />

      {/* Left Floating Selection Mode Bar (Object / Face / Edge / Vertex) in 3D */}
      {!is2DScene && (
        <div className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1 bg-[#141821]/95 border border-[#262D3D] rounded-xl p-1.5 shadow-lg">
          {selectionModes.map((mode) => {
            const active = selectionMode3D === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                title={mode.label}
                onClick={() => setSelectionMode3D(mode.id)}
                className={`w-10 h-10 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[9px] font-semibold transition-colors ${
                  active
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/60'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                }`}
              >
                <Box className="w-4 h-4" />
                <span>{mode.badge}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Popover Controls for Material / Smoothing / Segments / Models / Sky / Text */}
      {popover && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 bg-[#151923] border border-[#2A3244] rounded-xl p-3 shadow-2xl min-w-[280px] max-w-[92vw]">
          {popover === 'material' && selectedObj && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Material Editor · {selectedObj.name}</span>
                <button
                  type="button"
                  onClick={() => setPopover(null)}
                  className="text-slate-400 hover:text-white px-1.5"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between bg-[#0E1118] px-2 py-1.5 rounded border border-[#232936]">
                  <span className="text-slate-400">Albedo</span>
                  <input
                    type="color"
                    value={selectedObj.material.color}
                    onChange={(e) =>
                      useSceneStore
                        .getState()
                        .updateObjectMaterial(selectedObj.id, { color: e.target.value })
                    }
                    className="w-6 h-5 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between bg-[#0E1118] px-2 py-1.5 rounded border border-[#232936]">
                  <span className="text-slate-400">Emissive</span>
                  <input
                    type="color"
                    value={selectedObj.material.emissive}
                    onChange={(e) =>
                      useSceneStore
                        .getState()
                        .updateObjectMaterial(selectedObj.id, { emissive: e.target.value })
                    }
                    className="w-6 h-5 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
              <label className="block">
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Roughness</span>
                  <span className="tabular-nums">{selectedObj.material.roughness.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={selectedObj.material.roughness}
                  onChange={(e) =>
                    useSceneStore
                      .getState()
                      .updateObjectMaterial(selectedObj.id, { roughness: parseFloat(e.target.value) })
                  }
                  className="w-full accent-blue-500"
                />
              </label>
              <label className="block">
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Metalness</span>
                  <span className="tabular-nums">{selectedObj.material.metalness.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={selectedObj.material.metalness}
                  onChange={(e) =>
                    useSceneStore
                      .getState()
                      .updateObjectMaterial(selectedObj.id, { metalness: parseFloat(e.target.value) })
                  }
                  className="w-full accent-blue-500"
                />
              </label>
            </div>
          )}

          {popover === 'smoothing' && selectedObj && (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Smoothing Angle</span>
                <button type="button" onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={180}
                  step={5}
                  value={selectedObj.material.smoothingAngle}
                  onChange={(e) =>
                    useSceneStore
                      .getState()
                      .updateObjectMaterial(selectedObj.id, { smoothingAngle: Number(e.target.value) })
                  }
                  className="flex-1 accent-blue-500"
                />
                <span className="tabular-nums font-semibold text-blue-300 w-10 text-right">
                  {selectedObj.material.smoothingAngle}°
                </span>
              </div>
            </div>
          )}

          {popover === 'segments' && selectedObj && (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Geometry Segments</span>
                <button type="button" onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={4}
                  max={48}
                  step={2}
                  value={selectedObj.material.segments}
                  onChange={(e) =>
                    useSceneStore
                      .getState()
                      .updateObjectMaterial(selectedObj.id, { segments: Number(e.target.value) })
                  }
                  className="flex-1 accent-blue-500"
                />
                <span className="tabular-nums font-semibold text-blue-300 w-8 text-right">
                  {selectedObj.material.segments}
                </span>
              </div>
            </div>
          )}

          {popover === 'models' && (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Add Realistic 3D Model / Shape</span>
                <button type="button" onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                {[
                  { type: 'cube' as ObjectType, label: 'Cube' },
                  { type: 'box_3d' as ObjectType, label: 'Box' },
                  { type: 'sphere' as ObjectType, label: 'Sphere' },
                  { type: 'road_3d' as ObjectType, label: 'Road' },
                  { type: 'jump_pad_3d' as ObjectType, label: 'Jump Pad' },
                  { type: 'tree_3d' as ObjectType, label: 'Tree (गाछ)' },
                  { type: 'grass_3d' as ObjectType, label: 'Grass (घास)' },
                  { type: 'leaf_3d' as ObjectType, label: 'Leaf (पत्ता)' },
                  { type: 'house_3d' as ObjectType, label: 'House (घर)' },
                  { type: 'car_3d' as ObjectType, label: 'Car (कार)' },
                  { type: 'bike_3d' as ObjectType, label: 'Bike (बाइक)' },
                  { type: 'character_3d' as ObjectType, label: 'Hero' },
                  { type: 'enemy_3d' as ObjectType, label: 'Guard' },
                  { type: 'plane' as ObjectType, label: 'Ground' },
                  { type: 'mirror_3d' as ObjectType, label: 'Mirror' },
                  { type: 'smoke_box' as ObjectType, label: 'Smoke' },
                ].map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => handleSpawn3D(item.type, item.label.replace(/\s*\(.*\)/, ''))}
                    className="px-2 py-2 rounded-lg bg-[#0E1118] hover:bg-blue-600/25 border border-[#232936] hover:border-blue-500/50 text-slate-200 font-medium text-[11px]"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {popover === 'sell_store' && selectedObj && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Sell / Share 3D Model to Store (Free)</span>
                </span>
                <button type="button" onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  Store Listing Name (नाम)
                </label>
                <input
                  type="text"
                  value={storeSellName}
                  onChange={(e) => setStoreSellName(e.target.value)}
                  placeholder={selectedObj.name}
                  className="w-full px-2.5 py-1.5 rounded bg-[#0E1118] border border-[#232936] text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  Model Category (कैटेगरी)
                </label>
                <select
                  value={storeSellCategory}
                  onChange={(e) => setStoreSellCategory(e.target.value as Custom3DModelCategory)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#0E1118] border border-[#232936] text-white"
                >
                  <option value="block">3D Block / Box / Shape</option>
                  <option value="tree_plant">Tree / Plant (गाछ / पौधा)</option>
                  <option value="house">House / Building (घर)</option>
                  <option value="person">Person / Character (इंसान)</option>
                  <option value="vehicle">Vehicle — Car / Bike (गाड़ी)</option>
                  <option value="road_prop">Road / Jump / Prop (रोड)</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  const pState = usePlatformStore.getState();
                  const listingName = storeSellName.trim() || selectedObj.name;
                  publishCommunityStoreAsset({
                    name: listingName,
                    type: selectedObj.type,
                    category: selectedObj.type.endsWith('_2d') ? '2D ASSETS' : '3D ASSETS',
                    sceneScope: selectedObj.type.endsWith('_2d') ? '2d' : '3d',
                    description: `Community shared ${selectedObj.type} model ("${listingName}") · Free in Store`,
                    previewColor:
                      selectedObj.natureConfig?.leavesColor ||
                      selectedObj.material.color ||
                      '#3B82F6',
                    customModelCategory: storeSellCategory,
                    authorEmail: pState.authSession.email || pState.creatorProfile.email || 'creator@darkcreate.io',
                    authorName: pState.creatorProfile.name || pState.authSession.accountName || 'Creator',
                    isFree: true,
                    sourceObject: selectedObj,
                  });
                  useRuntimeStore
                    .getState()
                    .showToast(`Published "${listingName}" to Store (Free for all users)!`);
                  setPopover(null);
                }}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                Publish Free to Store
              </button>
            </div>
          )}

          {popover === 'sky' && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">3D Sky &amp; Atmosphere</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAutoDetectEnv('sky')}
                    disabled={isDetectingAutoEnv}
                    title="Auto Sky based on your Country & Local Time"
                    className={`px-2 py-1 rounded-lg font-semibold flex items-center gap-1 ${
                      activeScene.lightingSettings.autoSky
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#1D2436] hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{isDetectingAutoEnv ? 'Detecting...' : 'Auto Sky'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => skyPhotoInputRef.current?.click()}
                    title="Open File -> Select Custom Sky Photo"
                    className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Photo</span>
                  </button>
                  <button type="button" onClick={() => setPopover(null)} className="text-slate-400 hover:text-white px-1">
                    Close
                  </button>
                </div>
              </div>
              {activeScene.lightingSettings.detectedCountry && (
                <div className="px-2.5 py-1.5 rounded-lg bg-[#0E131F] border border-emerald-500/30 text-[10px] text-emerald-300 flex items-center justify-between">
                  <span>
                    Location: {activeScene.lightingSettings.detectedCity ? `${activeScene.lightingSettings.detectedCity}, ` : ''}
                    {activeScene.lightingSettings.detectedCountry}
                  </span>
                  <span className="text-slate-400">{activeScene.lightingSettings.detectedWeatherLabel}</span>
                </div>
              )}
              {activeScene.lightingSettings.skyCustomImageUrl && (
                <div className="p-2 rounded-lg bg-[#0E1118] border border-blue-500/40 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={activeScene.lightingSettings.skyCustomImageUrl}
                      alt="Custom Sky"
                      className="w-8 h-6 rounded object-cover border border-[#283148] shrink-0"
                    />
                    <span className="text-[11px] text-blue-200 truncate">Custom Sky Photo Active</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      useSceneStore
                        .getState()
                        .updateSceneLighting({ skyCustomImageUrl: undefined });
                      useRuntimeStore.getState().showToast('Cleared custom sky photo.');
                    }}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>
              )}
              <div className="grid grid-cols-2 gap-1.5">
                {SKY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      useSceneStore
                        .getState()
                        .updateSceneLighting({
                          ...buildLightingPatchForSky(preset),
                          autoSky: false,
                        });
                      useRuntimeStore.getState().showToast(`Sky preset set to ${preset.label}.`);
                      setPopover(null);
                    }}
                    className={`px-2.5 py-2 rounded-lg border text-left ${
                      !activeScene.lightingSettings.skyCustomImageUrl &&
                      activeScene.lightingSettings.skyPreset === preset.id
                        ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                        : 'bg-[#0E1118] border-[#232936] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="font-semibold">{preset.label}</div>
                    <div className="text-[10px] text-slate-400 truncate">{preset.description}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {popover === 'weather' && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">Weather, Seasons &amp; Clouds</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAutoDetectEnv('weather')}
                    disabled={isDetectingAutoEnv}
                    title="Auto Weather based on your Country & Live Conditions"
                    className={`px-2 py-1 rounded-lg font-semibold flex items-center gap-1 ${
                      activeScene.lightingSettings.autoWeather
                        ? 'bg-cyan-600 text-white'
                        : 'bg-[#1D2436] hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/40'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{isDetectingAutoEnv ? 'Detecting...' : 'Auto Weather'}</span>
                  </button>
                  <button type="button" onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">
                    Close
                  </button>
                </div>
              </div>
              {activeScene.lightingSettings.detectedCountry && (
                <div className="px-2.5 py-1.5 rounded-lg bg-[#0E131F] border border-cyan-500/30 text-[10px] text-cyan-300 flex items-center justify-between">
                  <span>
                    {activeScene.lightingSettings.detectedCity ? `${activeScene.lightingSettings.detectedCity}, ` : ''}
                    {activeScene.lightingSettings.detectedCountry}
                  </span>
                  <span>{activeScene.lightingSettings.detectedWeatherLabel}</span>
                </div>
              )}

              <div className="space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Season (Autumn sheds leaves · Winter accumulates snow · Rain pools water)
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {SEASON_PRESETS.map((season) => {
                    const active = (activeScene.lightingSettings.seasonPreset ?? 'none') === season.id;
                    return (
                      <button
                        key={season.id}
                        type="button"
                        title={season.description}
                        onClick={() => {
                          const lighting = activeScene.lightingSettings;
                          const patch = buildLightingPatchForSeason(season, lighting);
                          useSceneStore.getState().updateSceneLighting(patch);
                          if (lighting.weatherSoundEnabled !== false && patch.weatherPreset) {
                            audioService.startWeatherAmbience(patch.weatherPreset);
                          }
                          useRuntimeStore.getState().showToast(`Season set to ${season.label}.`);
                        }}
                        className={`px-1.5 py-1.5 rounded-lg border text-center text-[10px] font-semibold ${
                          active
                            ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                            : 'bg-[#0E1118] border-[#232936] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {season.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Weather
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {WEATHER_PRESETS.map((w) => {
                    const active =
                      (activeScene.lightingSettings.weatherEnabled
                        ? activeScene.lightingSettings.weatherPreset
                        : 'none') === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          const lighting = activeScene.lightingSettings;
                          useSceneStore.getState().updateSceneLighting({
                            weatherPreset: w.id,
                            weatherEnabled: w.id !== 'none',
                            fogDensity:
                              w.id === 'none'
                                ? 0.015
                                : Math.max(lighting.fogDensity || 0.012, 0.012 + w.fogBoost),
                            exposure: w.id === 'summer' ? 1.2 : lighting.exposure,
                          });
                          if (lighting.weatherSoundEnabled !== false) {
                            audioService.startWeatherAmbience(w.id);
                          } else {
                            audioService.stopWeatherAmbience();
                          }
                          useRuntimeStore.getState().showToast(`Weather set to ${w.label}.`);
                          setPopover(null);
                        }}
                        className={`px-2.5 py-2 rounded-lg border text-left ${
                          active
                            ? 'bg-cyan-600/20 border-cyan-500 text-cyan-200'
                            : 'bg-[#0E1118] border-[#232936] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="font-semibold">{w.label}</div>
                        <div className="text-[10px] text-slate-400 truncate">{w.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block pt-1 border-t border-[#222938]">
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Cloud Density</span>
                  <span className="tabular-nums">
                    {Math.round((activeScene.lightingSettings.cloudDensity ?? 0.35) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.9}
                  step={0.05}
                  value={activeScene.lightingSettings.cloudDensity ?? 0.35}
                  onChange={(e) =>
                    useSceneStore
                      .getState()
                      .updateSceneLighting({ cloudDensity: parseFloat(e.target.value) })
                  }
                  className="w-full accent-cyan-500"
                />
              </label>

              <label className="flex items-center justify-between pt-1 border-t border-[#222938] text-[11px] text-slate-300">
                <span>Weather Ambient Sound</span>
                <input
                  type="checkbox"
                  checked={activeScene.lightingSettings.weatherSoundEnabled !== false}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    useSceneStore
                      .getState()
                      .updateSceneLighting({ weatherSoundEnabled: enabled });
                    if (!enabled) {
                      audioService.stopWeatherAmbience();
                    } else if (
                      activeScene.lightingSettings.weatherEnabled &&
                      activeScene.lightingSettings.weatherPreset
                    ) {
                      audioService.startWeatherAmbience(activeScene.lightingSettings.weatherPreset);
                    }
                  }}
                  className="accent-cyan-500 w-4 h-4"
                />
              </label>
            </div>
          )}

          {popover === 'lighting_tone' && (
            <div className="space-y-2.5 text-xs min-w-[290px]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Studio Lighting, Shadows &amp; Tone Presets</span>
                </span>
                <button type="button" onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {STUDIO_LIGHTING_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      useSceneStore.getState().updateSceneLighting({
                        skyPreset: preset.skyPreset,
                        sunIntensity: preset.sunIntensity,
                        sunColor: preset.sunColor,
                        ambientIntensity: preset.ambientIntensity,
                        exposure: preset.exposure,
                        fogDensity: preset.fogDensity,
                        cloudDensity: preset.cloudDensity,
                      });
                      useRuntimeStore.getState().showToast(`Applied "${preset.label}" lighting preset.`);
                    }}
                    className="px-2.5 py-2 rounded-lg border bg-[#0E1118] border-[#232936] hover:border-amber-500/60 hover:bg-amber-500/15 text-left text-slate-200 transition-colors"
                  >
                    <div className="font-semibold text-amber-200">{preset.label}</div>
                    <div className="text-[10px] text-slate-400 truncate">{preset.description}</div>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#232A3B]">
                <label className="block">
                  <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                    <span>Sun / Key Intensity</span>
                    <span className="tabular-nums text-amber-300">
                      {activeScene.lightingSettings.sunIntensity.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.6}
                    step={0.05}
                    value={activeScene.lightingSettings.sunIntensity}
                    onChange={(e) =>
                      useSceneStore
                        .getState()
                        .updateSceneLighting({ sunIntensity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-amber-500"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                    <span>Ambient Fill</span>
                    <span className="tabular-nums text-cyan-300">
                      {activeScene.lightingSettings.ambientIntensity.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.15}
                    max={1.5}
                    step={0.05}
                    value={activeScene.lightingSettings.ambientIntensity}
                    onChange={(e) =>
                      useSceneStore
                        .getState()
                        .updateSceneLighting({ ambientIntensity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-cyan-500"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                    <span>Tone Exposure</span>
                    <span className="tabular-nums text-emerald-300">
                      {activeScene.lightingSettings.exposure.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.8}
                    step={0.05}
                    value={activeScene.lightingSettings.exposure}
                    onChange={(e) =>
                      useSceneStore
                        .getState()
                        .updateSceneLighting({ exposure: parseFloat(e.target.value) })
                    }
                    className="w-full accent-emerald-500"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                    <span>Atmosphere Fog</span>
                    <span className="tabular-nums text-blue-300">
                      {(activeScene.lightingSettings.fogDensity * 100).toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.06}
                    step={0.002}
                    value={activeScene.lightingSettings.fogDensity}
                    onChange={(e) =>
                      useSceneStore
                        .getState()
                        .updateSceneLighting({ fogDensity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-blue-500"
                  />
                </label>
              </div>
            </div>
          )}

          {popover === 'camera' && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Smooth Camera Views</span>
                <button type="button" onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CAMERA_PRESETS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => {
                      useRuntimeStore.getState().triggerCameraPreset(cam.id);
                      useRuntimeStore.getState().showToast(`Camera: ${cam.label}`);
                      setPopover(null);
                    }}
                    className="px-2.5 py-2 rounded-lg border bg-[#0E1118] border-[#232936] hover:border-blue-500/60 hover:bg-blue-600/15 text-left text-slate-200"
                  >
                    <div className="font-semibold">{cam.label}</div>
                    <div className="text-[10px] text-slate-400 truncate">{cam.description}</div>
                  </button>
                ))}
              </div>
              {!is2DScene && (
                <button
                  type="button"
                  onClick={() => handleSpawn3D('camera_3d', 'Camera')}
                  className="w-full px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/40 text-blue-200 font-semibold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Spawn Camera Object in Scene</span>
                </button>
              )}
            </div>
          )}

          {popover === 'text' && (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Spawn 3D Text</span>
                <button type="button" onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  className="flex-1 bg-[#0E1118] border border-[#232936] rounded px-2 py-1.5 text-slate-100 outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const obj = createGameObjectFromAsset(
                      'text_3d',
                      `Text_${activeScene.objects.length}`,
                      activeScene.objects.length
                    );
                    obj.textContent = textDraft || 'FIRESCRIPT';
                    useSceneStore.getState().addObject(obj);
                    setPopover(null);
                  }}
                  className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium"
                >
                  Add
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Undo / Redo + Object Rename Chip just above bottom toolbar */}
      {!is2DScene && editorView !== 'animation' && (
        <div className="absolute bottom-[68px] left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
          <div className="flex items-center gap-1 pointer-events-auto bg-[#141821]/90 border border-[#262D3D] rounded-lg p-1">
            <button
              type="button"
              disabled={historyPast.length === 0}
              onClick={undo}
              title="Undo"
              className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={historyFuture.length === 0}
              onClick={redo}
              title="Redo"
              className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          {selectedObj && !selectedObj.hudLayout && (
            <div className="pointer-events-auto flex items-center gap-1.5 bg-[#141821]/92 border border-[#262D3D] rounded-lg px-2.5 py-1 text-xs">
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              {editingName ? (
                <input
                  autoFocus
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onBlur={() => {
                    if (nameDraft.trim()) {
                      useSceneStore.getState().renameObject(selectedObj.id, nameDraft.trim());
                    }
                    setEditingName(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (nameDraft.trim()) {
                        useSceneStore.getState().renameObject(selectedObj.id, nameDraft.trim());
                      }
                      setEditingName(false);
                    }
                  }}
                  className="bg-transparent text-slate-100 outline-none w-28 border-b border-blue-500"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(selectedObj.name);
                    setEditingName(true);
                  }}
                  className="font-medium text-slate-200 hover:text-blue-300 whitespace-nowrap"
                >
                  {selectedObj.name}
                </button>
              )}
            </div>
          )}
          <div className="w-16" />
        </div>
      )}

      {/* Compact 2D Atmosphere & Camera Bar */}
      {is2DScene && editorView !== 'animation' && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 bg-[#12161F]/95 border border-[#252C3D] rounded-xl px-2 py-1 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPopover(popover === 'sky' ? null : 'sky')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium ${
              popover === 'sky' || activeScene.lightingSettings.skyEnabled
                ? 'text-amber-300 bg-amber-500/15'
                : 'text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Sky</span>
          </button>
          <button
            type="button"
            onClick={() => setPopover(popover === 'weather' ? null : 'weather')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium ${
              popover === 'weather' || activeScene.lightingSettings.weatherEnabled
                ? 'text-cyan-300 bg-cyan-500/15'
                : 'text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5" />
            <span>Weather &amp; Season</span>
          </button>
          <button
            type="button"
            onClick={() => setPopover(popover === 'lighting_tone' ? null : 'lighting_tone')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium ${
              popover === 'lighting_tone'
                ? 'text-amber-300 bg-amber-500/15'
                : 'text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tone</span>
          </button>
          <button
            type="button"
            onClick={() => setPopover(popover === 'camera' ? null : 'camera')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium ${
              popover === 'camera'
                ? 'text-blue-300 bg-blue-500/15'
                : 'text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Camera</span>
          </button>
        </div>
      )}

      {/* Bottom 3D Contextual Toolbar */}
      {!is2DScene && editorView !== 'animation' && (
        <div className="absolute bottom-2 left-2 right-2 z-20 bg-[#12161F]/95 border border-[#252C3D] rounded-xl px-1.5 py-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {barMode === 'edit' && selectedObj && !selectedObj.hudLayout ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setBarMode('create');
                  setPopover(null);
                }}
                title="Switch to Scene Creation Tools"
                className="p-2 rounded-lg bg-[#1A202D] text-slate-300 hover:text-white shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTool3D('move')}
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  activeTool3D === 'move' ? 'text-blue-400 bg-blue-500/15' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Move className="w-4 h-4 mb-0.5" />
                <span>Move</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTool3D('rotate')}
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  activeTool3D === 'rotate' ? 'text-blue-400 bg-blue-500/15' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <RotateCw className="w-4 h-4 mb-0.5" />
                <span>Rotate</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTool3D('scale')}
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  activeTool3D === 'scale' ? 'text-blue-400 bg-blue-500/15' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Scale className="w-4 h-4 mb-0.5" />
                <span>Scale</span>
              </button>
              <button
                type="button"
                onClick={() => setPopover(popover === 'material' ? null : 'material')}
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  popover === 'material' ? 'text-blue-400 bg-blue-500/15' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Palette className="w-4 h-4 mb-0.5" />
                <span>Material</span>
              </button>
              <button
                type="button"
                onClick={() => setPopover(popover === 'smoothing' ? null : 'smoothing')}
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  popover === 'smoothing' ? 'text-blue-400 bg-blue-500/15' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Sliders className="w-4 h-4 mb-0.5" />
                <span className="tabular-nums">Smooth {selectedObj.material.smoothingAngle}</span>
              </button>
              <button
                type="button"
                onClick={() => useSceneStore.getState().duplicateObject(selectedObj.id)}
                className="flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] text-slate-300 hover:bg-slate-800/60 shrink-0"
              >
                <Copy className="w-4 h-4 mb-0.5" />
                <span>Copy</span>
              </button>
              <button
                type="button"
                onClick={() => useSceneStore.getState().toggleObjectVisibility(selectedObj.id)}
                className="flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] text-slate-300 hover:bg-slate-800/60 shrink-0"
              >
                <EyeOff className="w-4 h-4 mb-0.5" />
                <span>{selectedObj.visible ? 'Hide' : 'Show'}</span>
              </button>
              <button
                type="button"
                onClick={() => useSceneStore.getState().deleteObject(selectedObj.id)}
                className="flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] text-rose-400 hover:bg-rose-500/15 shrink-0"
              >
                <Trash2 className="w-4 h-4 mb-0.5" />
                <span>Delete</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  useSceneStore.getState().updateObject(selectedObj.id, {
                    groupId: selectedObj.groupId ? null : 'group_main',
                  });
                }}
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  selectedObj.groupId ? 'text-purple-300 bg-purple-500/15' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <FolderPlus className="w-4 h-4 mb-0.5" />
                <span>Group</span>
              </button>
              <button
                type="button"
                onClick={() => setPopover(popover === 'segments' ? null : 'segments')}
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  popover === 'segments' ? 'text-blue-400 bg-blue-500/15' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Grid className="w-4 h-4 mb-0.5" />
                <span>Segments</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextPivot =
                    selectedObj.material.pivotMode === 'bottom' ? 'center' : 'bottom';
                  useSceneStore
                    .getState()
                    .updateObjectMaterial(selectedObj.id, { pivotMode: nextPivot });
                }}
                className="flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] text-slate-300 hover:bg-slate-800/60 shrink-0"
              >
                <Crosshair className="w-4 h-4 mb-0.5" />
                <span>Pivot</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  useSceneStore
                    .getState()
                    .updateObject(selectedObj.id, { showRigging: !selectedObj.showRigging })
                }
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  selectedObj.showRigging ? 'text-cyan-300 bg-cyan-500/15' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Bone className="w-4 h-4 mb-0.5" />
                <span>Rigging</span>
              </button>
              <button
                type="button"
                onClick={handleExportObject}
                className="flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] text-slate-300 hover:bg-slate-800/60 shrink-0"
              >
                <Download className="w-4 h-4 mb-0.5" />
                <span>Export</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextLoop = !selectedObj.endlessLoop;
                  useSceneStore
                    .getState()
                    .updateObject(selectedObj.id, { endlessLoop: nextLoop }, true);
                  useRuntimeStore
                    .getState()
                    .showToast(
                      nextLoop
                        ? `Loop ON: "${selectedObj.name}" repeats endlessly.`
                        : `Unlooped "${selectedObj.name}" to single instance.`
                    );
                }}
                title="Toggle Endless World / Map Loop & Unloop"
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  selectedObj.endlessLoop
                    ? 'text-emerald-300 bg-emerald-500/20 border border-emerald-500/40'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Repeat className="w-4 h-4 mb-0.5" />
                <span>{selectedObj.endlessLoop ? 'Unloop' : 'Loop'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStoreSellName(selectedObj.name);
                  setStoreSellCategory(
                    selectedObj.type === 'tree_3d' ||
                      selectedObj.type === 'grass_3d' ||
                      selectedObj.type === 'leaf_3d'
                      ? 'tree_plant'
                      : selectedObj.type === 'house_3d'
                      ? 'house'
                      : selectedObj.type === 'car_3d' || selectedObj.type === 'bike_3d'
                      ? 'vehicle'
                      : selectedObj.type === 'character_3d' || selectedObj.type === 'enemy_3d'
                      ? 'person'
                      : selectedObj.type === 'road_3d' || selectedObj.type === 'jump_pad_3d'
                      ? 'road_prop'
                      : 'block'
                  );
                  setPopover(popover === 'sell_store' ? null : 'sell_store');
                }}
                title="Publish / Share this 3D model to the Store for Free"
                className={`flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] shrink-0 ${
                  popover === 'sell_store'
                    ? 'text-amber-300 bg-amber-500/25 border border-amber-500/50'
                    : 'text-amber-300 bg-amber-500/10 hover:bg-amber-500/20'
                }`}
              >
                <Share2 className="w-4 h-4 mb-0.5" />
                <span>Sell / Store</span>
              </button>
              <button
                type="button"
                onClick={() => useRuntimeStore.getState().setAddAnimModalObjectId(selectedObj.id)}
                className="flex flex-col items-center px-2.5 py-1 rounded-lg text-[11px] text-purple-300 bg-purple-500/15 hover:bg-purple-500/25 shrink-0"
              >
                <Sparkles className="w-4 h-4 mb-0.5" />
                <span>Add Anim</span>
              </button>
            </>
          ) : (
            <>
              {selectedObj && !selectedObj.hudLayout && (
                <button
                  type="button"
                  onClick={() => setBarMode('edit')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1A202D] text-xs font-medium text-blue-300 shrink-0"
                >
                  Object Tools
                </button>
              )}
              <button
                type="button"
                onClick={() => setPopover(popover === 'models' ? null : 'models')}
                className="flex flex-col items-center px-3 py-1 rounded-lg text-[11px] text-slate-200 hover:bg-slate-800/60 shrink-0"
              >
                <Box className="w-4 h-4 mb-0.5" />
                <span>Models</span>
              </button>
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/firescript-3d-env', 'sky');
                }}
                onPointerDown={() => {
                  envPressTimerRef.current = window.setTimeout(() => setPopover('sky'), 350);
                }}
                onPointerUp={() => {
                  if (envPressTimerRef.current) clearTimeout(envPressTimerRef.current);
                }}
                onPointerLeave={() => {
                  if (envPressTimerRef.current) clearTimeout(envPressTimerRef.current);
                }}
                onClick={() => setPopover(popover === 'sky' ? null : 'sky')}
                title="Drag onto 3D viewport or click / long-press to choose Day, Night, Evening, Rainy Sky"
                className={`flex flex-col items-center px-3 py-1 rounded-lg text-[11px] shrink-0 ${
                  popover === 'sky' || activeScene.lightingSettings.skyEnabled
                    ? 'text-amber-300 bg-amber-500/15'
                    : 'text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Sun className="w-4 h-4 mb-0.5" />
                <span>Sky</span>
              </button>
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/firescript-3d-env', 'weather');
                }}
                onPointerDown={() => {
                  envPressTimerRef.current = window.setTimeout(() => setPopover('weather'), 350);
                }}
                onPointerUp={() => {
                  if (envPressTimerRef.current) clearTimeout(envPressTimerRef.current);
                }}
                onPointerLeave={() => {
                  if (envPressTimerRef.current) clearTimeout(envPressTimerRef.current);
                }}
                onClick={() => setPopover(popover === 'weather' ? null : 'weather')}
                title="Drag onto 3D viewport or click / long-press for Rain, Autumn, Winter, Summer"
                className={`flex flex-col items-center px-3 py-1 rounded-lg text-[11px] shrink-0 ${
                  popover === 'weather' || activeScene.lightingSettings.weatherEnabled
                    ? 'text-cyan-300 bg-cyan-500/15'
                    : 'text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <CloudRain className="w-4 h-4 mb-0.5" />
                <span>Weather</span>
              </button>
              <button
                type="button"
                onClick={() => setPopover(popover === 'lighting_tone' ? null : 'lighting_tone')}
                title="Studio 3D Lighting, Shadows & Tone Presets"
                className={`flex flex-col items-center px-3 py-1 rounded-lg text-[11px] shrink-0 ${
                  popover === 'lighting_tone'
                    ? 'text-amber-300 bg-amber-500/15'
                    : 'text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Sparkles className="w-4 h-4 mb-0.5" />
                <span>Tone</span>
              </button>
              <button
                type="button"
                onClick={() => setPopover(popover === 'camera' ? null : 'camera')}
                className={`flex flex-col items-center px-3 py-1 rounded-lg text-[11px] shrink-0 ${
                  popover === 'camera'
                    ? 'text-blue-300 bg-blue-500/15'
                    : 'text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Camera className="w-4 h-4 mb-0.5" />
                <span>Camera</span>
              </button>
              <button
                type="button"
                onClick={() => handleSpawn3D('light_directional', 'Light')}
                className="flex flex-col items-center px-3 py-1 rounded-lg text-[11px] text-slate-200 hover:bg-slate-800/60 shrink-0"
              >
                <Lightbulb className="w-4 h-4 mb-0.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => mediaInputRef.current?.click()}
                className="flex flex-col items-center px-3 py-1 rounded-lg text-[11px] text-slate-200 hover:bg-slate-800/60 shrink-0"
              >
                <ImageIcon className="w-4 h-4 mb-0.5" />
                <span>Media</span>
              </button>
              <button
                type="button"
                onClick={() => setPopover(popover === 'text' ? null : 'text')}
                className="flex flex-col items-center px-3 py-1 rounded-lg text-[11px] text-slate-200 hover:bg-slate-800/60 shrink-0"
              >
                <Type className="w-4 h-4 mb-0.5" />
                <span>Text</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audioService.playEffect('jump');
                  handleSpawn3D('audio_sfx', 'Audio_SFX');
                }}
                className="flex flex-col items-center px-3 py-1 rounded-lg text-[11px] text-slate-200 hover:bg-slate-800/60 shrink-0"
              >
                <Volume2 className="w-4 h-4 mb-0.5" />
                <span>Audio</span>
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
};

export const Viewport3DOverlays = React.memo(Viewport3DOverlaysBase);

