import React, { useRef, useState } from 'react';
import { FolderOpen, Music, Play, Plus, Sparkles, X } from 'lucide-react';
import { audioService, PRESET_AUDIO_CATALOG } from '../../services/AudioService';
import { createGameObjectFromAsset } from '../../services/AssetService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const AudioPickerModal: React.FC = () => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'direct' | 'open'>('direct');
  const [customName, setCustomName] = useState('');
  const [customDataUrl, setCustomDataUrl] = useState<string | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);

  const isOpen = useRuntimeStore((s) => s.isAudioPickerOpen);
  const setOpen = useRuntimeStore((s) => s.setAudioPickerOpen);
  const showToast = useRuntimeStore((s) => s.showToast);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const addObject = useSceneStore((s) => s.addObject);

  if (!isOpen) return null;

  const handleAddPreset = (presetId: string, presetName: string) => {
    const existingCount = activeScene.objects.filter((o) =>
      o.name.toLowerCase().startsWith(presetName.toLowerCase())
    ).length;
    const finalName = existingCount === 0 ? presetName : `${presetName}_${existingCount + 1}`;
    const obj = createGameObjectFromAsset('audio_sfx', finalName, activeScene.objects.length);
    obj.audioPreset = presetId;
    obj.audioType = presetId === 'jump' || presetId === 'alert' || presetId === 'scope' ? presetId : 'custom';
    obj.fireScript = `on start:\n  # Ready to play with: play audio = "${finalName}"\n;`;
    addObject(obj);
    audioService.playPreset(presetId);
    showToast(`Added audio "${finalName}". Use play audio = "${finalName}" in FireScript.`);
    setOpen(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomFileName(file.name);
    if (!customName.trim()) {
      setCustomName(file.name.replace(/\.[^/.]+$/, ''));
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCustomDataUrl(String(reader.result));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddCustomAudio = () => {
    if (!customDataUrl) return;
    const finalName = (customName || customFileName || 'Custom_Audio').trim();
    const obj = createGameObjectFromAsset('audio_sfx', finalName, activeScene.objects.length);
    obj.audioType = 'custom';
    obj.audioDataUrl = customDataUrl;
    obj.fireScript = `on start:\n  play audio = "${finalName}"\n;`;
    addObject(obj);
    showToast(`Imported audio "${finalName}" into ${activeScene.name}.`);
    setCustomName('');
    setCustomDataUrl(null);
    setCustomFileName(null);
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="w-full max-w-xl rounded-2xl bg-[#121620] border border-[#273044] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-[#21283A] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Music className="w-4 h-4 text-emerald-400" />
              <span>Add Audio to Scene</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose Open Audio from device or Direct Audio built-in SFX presets
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-[#1E2434] flex items-center gap-2 bg-[#0E121A]">
          <button
            type="button"
            onClick={() => setTab('direct')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'direct'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Direct Audio (Presets)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('open')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'open'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Open Audio (File)</span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          {tab === 'direct' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PRESET_AUDIO_CATALOG.map((preset) => (
                <div
                  key={preset.id}
                  className="p-3 rounded-xl bg-[#161B27] border border-[#252D40] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {preset.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {preset.category} · {preset.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => audioService.playPreset(preset.id)}
                      title="Preview Sound"
                      className="p-1.5 rounded-lg bg-[#1F2738] hover:bg-[#2A354C] text-emerald-300"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddPreset(preset.id, preset.name)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200 hover:text-white"
                    >
                      Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-5 rounded-xl border border-dashed border-[#32405E] bg-[#0E121B] text-center space-y-2.5">
                <FolderOpen className="w-8 h-8 text-blue-400 mx-auto" />
                <div className="text-xs text-slate-300">
                  {customFileName
                    ? `Loaded: ${customFileName}`
                    : 'Select an MP3, WAV, OGG, or M4A audio file from your device'}
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Open Audio File</span>
                </button>
              </div>

              {customDataUrl && (
                <div className="space-y-3 p-3.5 rounded-xl bg-[#161B27] border border-[#252D40]">
                  <label className="block">
                    <span className="text-[11px] text-slate-400 block mb-1">
                      Audio Clip Name (used in play audio = "...")
                    </span>
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      className="w-full bg-[#0B0D12] border border-[#283146] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                    />
                  </label>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => audioService.playCustomDataUrl(customDataUrl)}
                      className="px-3 py-1.5 rounded-lg bg-[#1E2638] hover:bg-[#283249] text-xs text-emerald-300 flex items-center gap-1"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddCustomAudio}
                      className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
                    >
                      Add Audio to Scene
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
