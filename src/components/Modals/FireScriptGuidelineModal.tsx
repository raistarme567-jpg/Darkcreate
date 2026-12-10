import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, CornerDownLeft, Search, X } from 'lucide-react';
import { FIRESCRIPT_GUIDELINES } from '../../firescript/CodeGuidelineData';
import type { GuidelineItem } from '../../firescript/CodeGuidelineData';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

const CATEGORIES = ['All', ...Array.from(new Set(FIRESCRIPT_GUIDELINES.map((g) => g.category)))];

export const FireScriptGuidelineModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isGuidelineOpen);
  const setOpen = useRuntimeStore((s) => s.setGuidelineOpen);
  const activeScreen = useRuntimeStore((s) => s.activeScreen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const selectedObj = useSceneStore((s) => s.getSelectedObject());
  const updateObjectScript = useSceneStore((s) => s.updateObjectScript);

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeId, setActiveId] = useState<string>(FIRESCRIPT_GUIDELINES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FIRESCRIPT_GUIDELINES.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.syntax.toLowerCase().includes(q) ||
        item.whatItDoes.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    });
  }, [query, selectedCategory]);

  if (!isOpen) return null;

  const activeItem: GuidelineItem =
    filtered.find((f) => f.id === activeId) || filtered[0] || FIRESCRIPT_GUIDELINES[0];

  const handleCopy = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      showToast('Copy failed — select and copy code manually.');
    }
  };

  const handleInsertIntoObject = (code: string) => {
    if (!selectedObj) return;
    const next = selectedObj.fireScript
      ? `${selectedObj.fireScript.trimEnd()}\n\n${code}`
      : code;
    updateObjectScript(selectedObj.id, next);
    showToast(`Inserted "${activeItem.title}" snippet into ${selectedObj.name}.`);
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl h-[86vh] rounded-2xl bg-[#111520] border border-[#273147] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#1F2739] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-4 h-4 text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">
                FireScript Code Guideline
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Dark Create scripting rules · scope isolation · networking · loops &amp; scenes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B2233]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Category Filter */}
        <div className="px-5 py-2.5 border-b border-[#1F2739] bg-[#0D1018] flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search commands (api.get, shift scene, return, loop, time.india...)"
              className="w-full bg-[#151A27] border border-[#252E42] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#161C2A] text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Content Split */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Topic List */}
          <div className="md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[#1F2739] overflow-y-auto bg-[#0D111A] p-2 space-y-1 max-h-40 md:max-h-none">
            {filtered.length === 0 ? (
              <div className="p-3 text-xs text-slate-500">No topics matched "{query}".</div>
            ) : (
              filtered.map((item) => {
                const selected = item.id === activeItem.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                      selected
                        ? 'bg-blue-600/20 text-white border border-blue-500/40'
                        : 'text-slate-300 hover:bg-[#161D2C] border border-transparent'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400 font-medium">{item.category}</div>
                    <div className="text-xs font-semibold truncate">{item.title}</div>
                  </button>
                );
              })
            )}
          </div>

          {/* Detail View */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            <div>
              <div className="text-[11px] text-blue-400 font-medium">{activeItem.category}</div>
              <h3 className="text-base font-semibold text-white mt-0.5">{activeItem.title}</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#151A27] border border-[#232C40]">
                <div className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider mb-1">
                  What It Does
                </div>
                <p className="text-slate-200 leading-relaxed">{activeItem.whatItDoes}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#151A27] border border-[#232C40]">
                <div className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider mb-1">
                  Limits &amp; What It Cannot Do
                </div>
                <p className="text-slate-300 leading-relaxed">{activeItem.whatItCannotDo}</p>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Syntax Template
              </div>
              <pre className="p-3 rounded-xl bg-[#090C12] border border-[#1E2638] font-mono-code text-[11px] text-cyan-300 whitespace-pre-wrap">
                {activeItem.syntax}
              </pre>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Key Rules
              </div>
              <ul className="space-y-1.5 text-slate-300">
                {activeItem.rules.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-blue-400 font-bold tabular-nums">{i + 1}.</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Runnable Example
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeItem.example, activeItem.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#1A2131] hover:bg-[#232D42] border border-[#2A354E] text-slate-200 flex items-center gap-1.5"
                  >
                    {copiedId === activeItem.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>
                  {activeScreen === 'studio' && selectedObj && (
                    <button
                      type="button"
                      onClick={() => handleInsertIntoObject(activeItem.example)}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5"
                    >
                      <CornerDownLeft className="w-3 h-3" />
                      <span>Insert to {selectedObj.name}</span>
                    </button>
                  )}
                </div>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#090C12] border border-[#1E2638] font-mono-code text-[11px] text-slate-100 whitespace-pre-wrap leading-relaxed">
                {activeItem.example}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
