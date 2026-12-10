import React from 'react';
import { GitBranch, Play, Plus, Zap } from 'lucide-react';
import { compileFireScript } from '../../firescript';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const VisualNodeGraph: React.FC = () => {
  const selectedObj = useSceneStore((s) => s.getSelectedObject());
  const updateObjectScript = useSceneStore((s) => s.updateObjectScript);
  const setEditorView = useRuntimeStore((s) => s.setEditorView);

  if (!selectedObj) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#0D1017] text-slate-400 text-sm">
        Select an object in the Hierarchy to view its Visual FireScript Graph.
      </div>
    );
  }

  const compiled = compileFireScript(selectedObj.fireScript || '');

  const appendEventNode = (snippet: string) => {
    const next = `${selectedObj.fireScript.trim()}\n\n${snippet}`.trim();
    updateObjectScript(selectedObj.id, next);
  };

  return (
    <div
      className="relative w-full h-full overflow-auto bg-[#0D1017] p-6"
      style={{
        backgroundImage:
          'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
        backgroundSize: '22px 22px',
      }}
    >
      <div className="flex items-center justify-between mb-6 pb-3 border-b border-[#222837]">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-purple-400" />
            <span>Visual Blueprint Graph · {selectedObj.name}</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Live node view synced directly with {selectedObj.name}&apos;s FireScript AST
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              appendEventNode(`on button press "Custom_Btn":\n  play anim = "Spin_Attack"\n;`)
            }
            className="px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-medium hover:bg-blue-600/30 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Event Node</span>
          </button>
          <button
            type="button"
            onClick={() => setEditorView('viewport')}
            className="px-3 py-1.5 rounded-lg bg-[#1A202E] border border-[#2B3347] text-slate-200 text-xs font-medium hover:bg-[#22293A]"
          >
            Back to Viewport
          </button>
        </div>
      </div>

      {compiled.ast.blocks.length === 0 ? (
        <div className="p-8 rounded-xl border border-[#242B3B] bg-[#131722] text-center max-w-md mx-auto mt-12">
          <p className="text-sm text-slate-300 mb-3">
            No FireScript event blocks yet on {selectedObj.name}.
          </p>
          <button
            type="button"
            onClick={() =>
              appendEventNode(`on start:\n  speed = 5p\n  move forward = 4p\n;`)
            }
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Create On Start Node
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {compiled.ast.blocks.map((block, bIdx) => (
            <div
              key={`${block.event}_${bIdx}`}
              className="rounded-xl border border-[#283145] bg-[#141823] shadow-xl overflow-hidden"
            >
              {/* Event Header Node */}
              <div className="px-3.5 py-2 bg-gradient-to-r from-rose-900/80 to-indigo-900/70 border-b border-[#2D374E] flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Zap className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    on {block.event.replace('_', ' ')}
                    {block.argument ? ` "${block.argument}"` : ''}
                  </span>
                </div>
                <span className="text-[10px] font-mono-code text-slate-300 tabular-nums">
                  L{block.line}
                </span>
              </div>

              {/* Action Pins */}
              <div className="p-3 space-y-2">
                {block.body.map((stmt, sIdx) => (
                  <div
                    key={sIdx}
                    className="flex items-center justify-between gap-2 bg-[#0E121B] border border-[#222939] rounded-lg px-2.5 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Play className="w-3 h-3 text-blue-400 shrink-0" />
                      <span className="font-mono-code text-blue-300">{stmt.target}</span>
                    </div>
                    {stmt.value && (
                      <span className="font-mono-code text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 px-2 py-0.5 rounded text-[11px]">
                        {stmt.value.kind === 'string'
                          ? `"${stmt.value.raw}"`
                          : stmt.value.raw}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
