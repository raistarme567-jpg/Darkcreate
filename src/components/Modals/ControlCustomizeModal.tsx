import React, { useEffect, useRef, useState } from 'react';
import { Check, Code2, FolderOpen, Palette, Radio, RotateCcw, Save, X } from 'lucide-react';
import {
  createStarterScriptForLanguageChoice,
  SCRIPT_LANGUAGE_OPTIONS,
  type ScriptLanguageChoice,
} from '../../services/AppQuizCodeAndFsService';
import { generateDefaultScriptForType } from '../../services/AssetService';
import { securityGuardService } from '../../services/SecurityGuardService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

const PRESET_COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EF4444',
  '#06B6D4',
  '#EC4899',
  '#64748B',
];

export const ControlCustomizeModal: React.FC = () => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'script' | 'image' | 'color'>('script');
  const [scriptDraft, setScriptDraft] = useState('');

  const objId = useRuntimeStore((s) => s.buttonCustomizeObjId);
  const setObjId = useRuntimeStore((s) => s.setButtonCustomizeObjId);
  const setLiveStreamModalObjId = useRuntimeStore((s) => s.setLiveStreamModalObjId);
  const setRightTab = useRuntimeStore((s) => s.setRightTab);
  const selectedScriptLanguage = useRuntimeStore((s) => s.selectedScriptLanguage);
  const scriptLanguageByObjectId = useRuntimeStore((s) => s.scriptLanguageByObjectId);
  const setObjectScriptLanguage = useRuntimeStore((s) => s.setObjectScriptLanguage);
  const recordQuarantinedItem = useRuntimeStore((s) => s.recordQuarantinedItem);
  const showToast = useRuntimeStore((s) => s.showToast);

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const projectScenes = useSceneStore((s) => s.project.scenes);
  const updateObject = useSceneStore((s) => s.updateObject);
  const updateObjectMaterial = useSceneStore((s) => s.updateObjectMaterial);
  const updateObjectScript = useSceneStore((s) => s.updateObjectScript);
  const selectObject = useSceneStore((s) => s.selectObject);

  const obj = objId
    ? activeScene.objects.find((o) => o.id === objId) ??
      projectScenes.flatMap((s) => s.objects).find((o) => o.id === objId) ??
      null
    : null;

  const isVisualControl =
    obj &&
    (obj.type === 'joystick' ||
      obj.type.startsWith('button_') ||
      obj.type === 'sprite_2d' ||
      obj.type === 'character_2d' ||
      obj.type === 'imported_image' ||
      obj.nodeClass === 'VirtualJoystick' ||
      obj.nodeClass === 'TouchScreenButton' ||
      obj.nodeClass === 'TextureButton' ||
      obj.nodeClass === 'Button');

  useEffect(() => {
    if (!obj) return;
    const initialScript =
      obj.fireScript && obj.fireScript.trim().length > 0
        ? obj.fireScript
        : generateDefaultScriptForType(obj.type, obj.name);
    setScriptDraft(initialScript);
    // Default to 'script' mode so non-image nodes are never forced into image upload, and Joystick/Node scripts can be edited immediately
    setMode('script');
  }, [obj?.id]);

  if (!objId || !obj) return null;

  const currentImage = obj.hudLayout?.textureUrl || obj.spriteUrl;
  const currentColor = obj.material.color || '#3B82F6';
  const activeLang: ScriptLanguageChoice =
    scriptLanguageByObjectId[obj.id] || selectedScriptLanguage || 'firescript';

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const check = securityGuardService.validateImageSource(dataUrl);
        if (!check.allowed) {
          recordQuarantinedItem({
            objectId: obj.id,
            source: `${obj.name} · Control Image`,
            category: 'resource',
            reason: check.reason || 'Blocked unsafe control image.',
          });
          showToast(check.reason || 'Blocked unsafe control image.');
          return;
        }
        if (obj.hudLayout) {
          updateObject(obj.id, {
            hudLayout: {
              ...obj.hudLayout,
              textureUrl: dataUrl,
            },
          });
        } else {
          updateObject(obj.id, { spriteUrl: dataUrl });
        }
        updateObjectMaterial(obj.id, { textureUrl: dataUrl });
        showToast(`Custom image applied to "${obj.name}".`);
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    } catch {
      showToast('Could not load selected image.');
    }
  };

  const handleClearImage = () => {
    if (obj.hudLayout) {
      updateObject(obj.id, {
        hudLayout: {
          ...obj.hudLayout,
          textureUrl: undefined,
        },
      });
    } else {
      updateObject(obj.id, { spriteUrl: undefined });
    }
    updateObjectMaterial(obj.id, { textureUrl: undefined });
    showToast(`Cleared custom image on "${obj.name}". Using color style.`);
  };

  const handleApplyColor = (hex: string) => {
    updateObjectMaterial(obj.id, { color: hex, emissive: hex });
    showToast(`Color updated on "${obj.name}".`);
  };

  const handleSaveScript = () => {
    try {
      updateObjectScript(obj.id, scriptDraft);
      selectObject(obj.id);
      showToast(`Saved script for "${obj.name}".`);
    } catch {
      showToast('Failed to save script.');
    }
  };

  const handleDone = () => {
    try {
      if (scriptDraft !== (obj.fireScript || '')) {
        updateObjectScript(obj.id, scriptDraft);
      }
      selectObject(obj.id);
      setRightTab('script');
      setObjId(null);
    } catch {
      setObjId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImagePick}
      />

      <div className="w-full max-w-lg rounded-2xl bg-[#121620] border border-[#283146] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-[#21283A] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <span>
                {obj.type === 'joystick'
                  ? 'Joystick'
                  : obj.nodeClass
                  ? `Node (${obj.nodeClass})`
                  : 'Node / Control'}{' '}
                · {obj.name}
              </span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Edit Script (C++, C#, C, FireScript) or customize appearance
            </p>
          </div>
          <button
            type="button"
            onClick={handleDone}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs overflow-y-auto">
          {/* Mode Switch: Edit Script is always available; Image & Color shown when applicable */}
          <div
            className={`grid ${
              isVisualControl ? 'grid-cols-3' : 'grid-cols-2'
            } gap-1.5 p-1 rounded-xl bg-[#0D1017] border border-[#22293A]`}
          >
            <button
              type="button"
              onClick={() => setMode('script')}
              className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'script'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Edit Script</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('color')}
              className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'color'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Color</span>
            </button>
            {isVisualControl && (
              <button
                type="button"
                onClick={() => setMode('image')}
                className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  mode === 'image'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Image (Optional)</span>
              </button>
            )}
          </div>

          {mode === 'script' ? (
            <div className="space-y-3">
              {/* Language Switcher (C++, C#, C, FireScript, FA) */}
              <div className="flex items-center justify-between gap-2 flex-wrap bg-[#0B0E15] border border-[#1E2536] rounded-xl px-3 py-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                  Script Language:
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {SCRIPT_LANGUAGE_OPTIONS.map((opt) => {
                    const active = activeLang === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setObjectScriptLanguage(obj.id, opt.id);
                          const starter = createStarterScriptForLanguageChoice(opt.id, obj.name);
                          if (!scriptDraft.trim()) {
                            setScriptDraft(starter);
                            updateObjectScript(obj.id, starter);
                          }
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                          active
                            ? 'bg-blue-600/30 border-blue-400 text-blue-100'
                            : 'bg-[#141926] border-[#232C42] text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Direct Script Editor for Joystick / Node / Control */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium">
                    Script for <span className="text-cyan-300 font-semibold">{obj.name}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const tpl = createStarterScriptForLanguageChoice(activeLang, obj.name);
                        setScriptDraft(tpl);
                        updateObjectScript(obj.id, tpl);
                        showToast(`Loaded ${activeLang.toUpperCase()} starter script for "${obj.name}".`);
                      }}
                      className="px-2 py-0.5 rounded bg-[#182032] hover:bg-[#222D46] border border-[#2A3754] text-[10px] text-slate-300"
                    >
                      Load Starter Template
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveScript}
                      className="px-2.5 py-0.5 rounded bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/50 text-[10px] font-semibold text-emerald-200 flex items-center gap-1"
                    >
                      <Save className="w-3 h-3" />
                      <span>Save Script</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={9}
                  value={scriptDraft}
                  spellCheck={false}
                  onChange={(e) => {
                    const next = e.target.value;
                    setScriptDraft(next);
                    updateObjectScript(obj.id, next);
                  }}
                  placeholder={`Write ${activeLang.toUpperCase()} script for ${obj.name}...`}
                  className="w-full rounded-xl bg-[#090C12] border border-[#222B3E] focus:border-blue-500 p-3 font-mono-code text-xs text-slate-100 leading-5 outline-none resize-y"
                />
              </div>
            </div>
          ) : mode === 'image' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-center py-3 rounded-xl bg-[#0B0E15] border border-[#1E2536]">
                <div
                  style={{
                    width: obj.type === 'joystick' ? 84 : 68,
                    height: obj.type === 'joystick' ? 84 : 68,
                    backgroundColor: currentImage ? 'transparent' : `${currentColor}33`,
                    borderColor: currentColor,
                    backgroundImage: currentImage ? `url(${currentImage})` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                  className="rounded-full border-2 flex items-center justify-center shadow-lg"
                >
                  {obj.type === 'joystick' ? (
                    <div
                      style={{
                        backgroundColor: currentImage ? 'rgba(255,255,255,0.4)' : currentColor,
                      }}
                      className="w-8 h-8 rounded-full border border-white/70"
                    />
                  ) : (
                    !currentImage && (
                      <span className="text-[11px] font-bold text-white">
                        {obj.hudLayout?.label || obj.name.slice(0, 5)}
                      </span>
                    )
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center justify-center gap-2"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Open File → Select Image</span>
              </button>
              {currentImage && (
                <button
                  type="button"
                  onClick={handleClearImage}
                  className="w-full py-2 rounded-lg bg-[#1A202F] hover:bg-[#232B3E] border border-[#2C364D] text-slate-300 flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Color Shape</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2">
                {PRESET_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => handleApplyColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`h-8 rounded-lg border-2 transition-transform active:scale-95 ${
                      currentColor.toUpperCase() === hex.toUpperCase()
                        ? 'border-white scale-105'
                        : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
              <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0D1017] border border-[#22293A]">
                <span className="text-slate-300 font-medium">Custom Color Picker</span>
                <input
                  type="color"
                  value={currentColor}
                  onChange={(e) => handleApplyColor(e.target.value)}
                  className="w-8 h-6 bg-transparent cursor-pointer"
                />
              </label>
            </div>
          )}

          {obj.hudLayout && obj.type !== 'joystick' && (
            <label className="block">
              <span className="text-[11px] text-slate-400 block mb-1">Control Label Text</span>
              <input
                type="text"
                value={obj.hudLayout.label ?? ''}
                maxLength={12}
                placeholder="e.g. FIRE, JUMP, REC"
                onChange={(e) =>
                  updateObject(obj.id, {
                    hudLayout: {
                      ...obj.hudLayout!,
                      label: e.target.value,
                    },
                  })
                }
                className="w-full bg-[#0D1017] border border-[#22293A] rounded-lg px-2.5 py-1.5 text-slate-100 outline-none focus:border-blue-500"
              />
            </label>
          )}

          <div className="pt-2 border-t border-[#1E2536] flex flex-wrap gap-2">
            {obj.type === 'button_live' && (
              <button
                type="button"
                onClick={() => {
                  const id = obj.id;
                  setObjId(null);
                  setLiveStreamModalObjId(id);
                }}
                className="flex-1 py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 font-semibold flex items-center justify-center gap-1.5"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Streaming API</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                updateObjectScript(obj.id, scriptDraft);
                selectObject(obj.id);
                setRightTab('script');
                setMode('script');
                showToast(`Editing script for "${obj.name}".`);
              }}
              className="flex-1 py-2 rounded-lg bg-[#1A202F] hover:bg-[#232B3E] border border-[#2C364D] text-slate-200 font-medium flex items-center justify-center gap-1.5"
            >
              <Code2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Edit Script</span>
            </button>
            <button
              type="button"
              onClick={handleDone}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
