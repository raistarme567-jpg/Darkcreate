import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Film,
  Info,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

const BottomDrawerBase: React.FC = () => {
  const [height, setHeight] = useState(32); // 32 = collapsed handle bar
  const [isDragging, setIsDragging] = useState(false);
  const draggingRef = useRef(false);
  const startYRef = useRef(0);
  const startHRef = useRef(32);

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const selectedObj = useSceneStore((s) => s.getSelectedObject());
  const animations = useSceneStore((s) => s.project.animations);

  const logs = useRuntimeStore((s) => s.logs);
  const clearLogs = useRuntimeStore((s) => s.clearLogs);
  const diagnosticsByObject = useRuntimeStore((s) => s.diagnosticsByObject);
  const bottomTab = useRuntimeStore((s) => s.bottomTab);
  const setBottomTab = useRuntimeStore((s) => s.setBottomTab);

  const allErrors = Object.entries(diagnosticsByObject).flatMap(([objId, diags]) => {
    const objName =
      activeScene.objects.find((o) => o.id === objId)?.name || objId;
    return diags
      .filter((d) => d.severity === 'error')
      .map((d) => ({ ...d, objName, objId }));
  });

  const isExpanded = height > 60;

  const onDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    setIsDragging(true);
    startYRef.current = e.clientY;
    startHRef.current = height;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dy = startYRef.current - e.clientY;
    const maxH = Math.min(420, Math.max(240, window.innerHeight * 0.55));
    const next = Math.max(32, Math.min(maxH, startHRef.current + dy));
    setHeight(next);
  };

  const onDragEnd = () => {
    draggingRef.current = false;
    setIsDragging(false);
  };

  return (
    <div
      style={{ height }}
      className={`shrink-0 bg-[#0E1118] border-t border-[#22293A] flex flex-col z-20 ${
        isDragging ? 'transition-none' : 'transition-[height] duration-75'
      }`}
    >
      {/* Draggable Handle Header */}
      <div
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        className="h-8 px-3 flex items-center justify-between cursor-ns-resize select-none touch-none border-b border-[#1A202F] bg-[#121621]"
      >
        <div className="flex items-center gap-3 text-[11px] text-slate-300">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setHeight(isExpanded ? 32 : 210);
            }}
            className="flex items-center gap-1 text-slate-200 hover:text-blue-300 font-medium"
          >
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>Drawer</span>
          </button>
          <span className="text-slate-500">·</span>
          <span className="hidden sm:inline text-slate-400">
            {activeScene.name} ({activeScene.type.toUpperCase()})
          </span>
          {selectedObj && (
            <>
              <span className="hidden sm:inline text-slate-500">·</span>
              <span className="text-blue-300">{selectedObj.name}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1">
          {[
            { id: 'scene' as const, label: 'Scene Info', icon: Info },
            { id: 'timeline' as const, label: 'Timeline', icon: Film },
            { id: 'console' as const, label: `Console (${logs.length})`, icon: Terminal },
            { id: 'errors' as const, label: `Errors (${allErrors.length})`, icon: AlertTriangle },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setBottomTab(tab.id);
                  if (!isExpanded) setHeight(210);
                }}
                className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 ${
                  bottomTab === tab.id && isExpanded
                    ? 'bg-blue-600/20 text-blue-300'
                    : tab.id === 'errors' && allErrors.length > 0
                    ? 'text-rose-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Drawer Content */}
      {isExpanded && (
        <div className="flex-1 overflow-y-auto gpu-scroll p-3 text-xs">
          {bottomTab === 'scene' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-[#141925] border border-[#22293A] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 uppercase">Scene</div>
                <div className="text-slate-100 font-semibold mt-0.5">{activeScene.name}</div>
                <div className="text-[11px] text-blue-300">{activeScene.type.toUpperCase()} · {activeScene.aspectRatio}</div>
              </div>
              <div className="bg-[#141925] border border-[#22293A] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 uppercase">Selected Object</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {selectedObj?.name || 'None'}
                </div>
                <div className="text-[11px] text-slate-400">{selectedObj?.type || '—'}</div>
              </div>
              <div className="bg-[#141925] border border-[#22293A] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 uppercase">Position</div>
                <div className="text-slate-100 font-mono-code tabular-nums mt-0.5">
                  {selectedObj
                    ? `${selectedObj.position.x}, ${selectedObj.position.y}, ${selectedObj.position.z}`
                    : '0, 0, 0'}
                </div>
              </div>
              <div className="bg-[#141925] border border-[#22293A] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 uppercase">Rot / Scale</div>
                <div className="text-slate-100 font-mono-code tabular-nums mt-0.5">
                  {selectedObj
                    ? `R(${selectedObj.rotation.x},${selectedObj.rotation.y},${selectedObj.rotation.z}) · S(${selectedObj.scale.x})`
                    : '—'}
                </div>
              </div>
            </div>
          )}

          {bottomTab === 'timeline' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">
                  Animation Tracks ({animations.length} Clips)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedObj) {
                      useRuntimeStore.getState().setAnimationTargetId(selectedObj.id);
                    }
                    useRuntimeStore.getState().setEditorView('animation');
                  }}
                  className="px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-medium"
                >
                  Open 3D Animation Studio
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {animations.map((clip) => (
                  <div
                    key={clip.id}
                    className="bg-[#141925] border border-[#22293A] rounded-lg p-2.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-medium text-slate-200">{clip.name}</div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {clip.duration}s · {clip.tracks.length} tracks
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        useRuntimeStore.getState().setActiveAnimationClipId(clip.id);
                        useRuntimeStore.getState().setEditorView('animation');
                      }}
                      className="text-[11px] text-blue-300 hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {bottomTab === 'console' && (
            <div className="space-y-1.5">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={clearLogs}
                  className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
              <div className="space-y-1 font-mono-code text-[11px]">
                {logs.map((log) => (
                  <div key={log.id} className="flex items-start gap-2">
                    <span className="text-slate-500 tabular-nums shrink-0">[{log.timestamp}]</span>
                    <span
                      className={
                        log.level === 'error'
                          ? 'text-rose-400'
                          : log.level === 'event'
                          ? 'text-purple-300'
                          : 'text-blue-300'
                      }
                    >
                      {log.source}:
                    </span>
                    <span className="text-slate-200">{log.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {bottomTab === 'errors' && (
            <div className="space-y-1.5 font-mono-code text-[11px]">
              {allErrors.length === 0 ? (
                <div className="text-emerald-400">No FireScript errors detected across active scene.</div>
              ) : (
                allErrors.map((err, i) => (
                  <div
                    key={i}
                    onClick={() => useSceneStore.getState().selectObject(err.objId)}
                    className="p-2 rounded bg-rose-950/30 border border-rose-500/30 text-rose-300 cursor-pointer hover:bg-rose-950/50"
                  >
                    {err.objName} · Line {err.line}: {err.message}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const BottomDrawer = React.memo(BottomDrawerBase);

