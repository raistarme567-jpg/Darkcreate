import React from 'react';
import { CheckCircle2, Code2, Layers, SplitSquareVertical, X } from 'lucide-react';
import {
  combineFaSections,
  createStarterScriptForLanguageChoice,
  SCRIPT_LANGUAGE_OPTIONS,
  splitFaContentIntoSections,
  type ScriptLanguageChoice,
} from '../../services/AppQuizCodeAndFsService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const ScriptLanguagePickerModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isScriptLanguagePickerOpen);
  const setOpen = useRuntimeStore((s) => s.setScriptLanguagePickerOpen);
  const selectedScriptLanguage = useRuntimeStore((s) => s.selectedScriptLanguage);
  const scriptLanguageByObjectId = useRuntimeStore((s) => s.scriptLanguageByObjectId);
  const setSelectedScriptLanguage = useRuntimeStore((s) => s.setSelectedScriptLanguage);
  const setObjectScriptLanguage = useRuntimeStore((s) => s.setObjectScriptLanguage);
  const setRightTab = useRuntimeStore((s) => s.setRightTab);
  const showToast = useRuntimeStore((s) => s.showToast);

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const selectedObj = useSceneStore((s) => s.getSelectedObject());
  const updateObjectScript = useSceneStore((s) => s.updateObjectScript);
  const addCodeEditorFile = useSceneStore((s) => s.addCodeEditorFile);
  const setActiveCodeEditorFile = useSceneStore((s) => s.setActiveCodeEditorFile);

  if (!isOpen) return null;

  const targetObj = selectedObj || activeScene?.objects[0] || null;
  const activeLang: ScriptLanguageChoice =
    (targetObj && scriptLanguageByObjectId[targetObj.id]) || selectedScriptLanguage || 'firescript';

  const handleChooseLanguage = (lang: ScriptLanguageChoice, loadStarterTemplate = false) => {
    const meta = SCRIPT_LANGUAGE_OPTIONS.find((o) => o.id === lang) || SCRIPT_LANGUAGE_OPTIONS[0];
    setSelectedScriptLanguage(lang);

    if (targetObj) {
      setObjectScriptLanguage(targetObj.id, lang);
      const currentCode = targetObj.fireScript || '';
      if (lang === 'fa') {
        const split = splitFaContentIntoSections(currentCode, targetObj.name);
        updateObjectScript(targetObj.id, combineFaSections(split));
      } else if (loadStarterTemplate || !currentCode.trim()) {
        updateObjectScript(
          targetObj.id,
          createStarterScriptForLanguageChoice(lang, targetObj.name)
        );
      }
    }

    // If inside Code Editor mode, also focus or create a matching file (.cpp, .cs, .c, .fs, .fa)
    if (activeScene?.type === 'code_editor') {
      const files = activeScene.codeFiles || [];
      const matching = files.find((f) => f.name.toLowerCase().endsWith(meta.extension));
      if (matching) {
        setActiveCodeEditorFile(matching.id);
      } else {
        const fileName = `script_${files.length + 1}${meta.extension}`;
        addCodeEditorFile(
          fileName,
          createStarterScriptForLanguageChoice(lang, activeScene.name || 'App')
        );
      }
    }

    setRightTab('script');
    setOpen(false);
    showToast(
      lang === 'fa'
        ? 'Selected FA (FireScript All) — 3-Section Split View active (Top: FSH, Middle: FSC, Bottom: FS).'
        : `Selected ${meta.label} (${meta.extension}) — Single clean code editor active.`
    );
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl bg-[#0D111A] border border-[#242D42] shadow-2xl overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-[#1E2638] bg-[#131926] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/15 border border-purple-500/35 flex items-center justify-center text-purple-300">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Select Script Language ({activeScene?.type.toUpperCase() || 'STUDIO'})
              </h3>
              <p className="text-[11px] text-slate-400">
                Choose C++, C#, C, FireScript, or FA (FireScript All 3-Section Split View)
                {targetObj ? ` · Target: ${targetObj.name}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5 max-h-[75vh] overflow-y-auto">
          {SCRIPT_LANGUAGE_OPTIONS.map((opt) => {
            const isSelected = activeLang === opt.id;
            return (
              <div
                key={opt.id}
                className={`p-3.5 rounded-xl border transition-all flex flex-col gap-2 ${
                  isSelected
                    ? 'bg-purple-600/15 border-purple-500/60 text-white'
                    : 'bg-[#121723] border-[#212A3E] text-slate-200 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{opt.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                        opt.isSplitThreeSection
                          ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                          : 'bg-blue-500/15 border-blue-400/40 text-blue-200'
                      }`}
                    >
                      {opt.shortBadge}
                    </span>
                    {opt.isSplitThreeSection ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-semibold flex items-center gap-1">
                        <SplitSquareVertical className="w-3 h-3" />
                        <span>Top: FSH · Middle: FSC · Bottom: FS</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                        Single Code Editor View
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <span className="text-emerald-400 text-[11px] font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Active
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">{opt.description}</p>

                {opt.isSplitThreeSection && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px]">
                    <div className="p-2 rounded-lg bg-[#0A0D14] border border-orange-500/35 text-orange-200">
                      <div className="font-bold">1. Top: FSH</div>
                      <div className="text-slate-400">Layout &amp; Structure</div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#0A0D14] border border-cyan-500/35 text-cyan-200">
                      <div className="font-bold">2. Middle: FSC</div>
                      <div className="text-slate-400">Colors &amp; Styling (= ,)</div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#0A0D14] border border-amber-500/35 text-amber-200">
                      <div className="font-bold">3. Bottom: FS</div>
                      <div className="text-slate-400">Logic &amp; Script</div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleChooseLanguage(opt.id, true)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1A2234] hover:bg-[#232D44] border border-[#2D3956] text-slate-200 text-[11px] font-medium"
                  >
                    Use with Starter Template
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChooseLanguage(opt.id, false)}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Layers className="w-3 h-3" />
                    <span>Open {opt.label} Editor</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
