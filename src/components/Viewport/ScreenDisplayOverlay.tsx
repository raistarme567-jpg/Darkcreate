import React from 'react';
import { Bell, Package, Settings, SlidersHorizontal, X } from 'lucide-react';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

const ScreenDisplayOverlayBase: React.FC = () => {
  const isPlaying = useRuntimeStore((s) => s.isPlaying);
  const screenDisplays = useRuntimeStore((s) => s.screenDisplays);
  const activeInGamePanel = useRuntimeStore((s) => s.activeInGamePanel);
  const setActiveInGamePanel = useRuntimeStore((s) => s.setActiveInGamePanel);
  const hideScreenDisplay = useRuntimeStore((s) => s.hideScreenDisplay);
  const activeScene = useSceneStore((s) => s.getActiveScene());

  if (!isPlaying) return null;

  const visibleItems = Object.values(screenDisplays).filter((item) => item.visible);

  return (
    <>
      {/* Live `Show on screen:` HUD Stack */}
      {visibleItems.length > 0 && (
        <div className="absolute top-12 left-3 z-20 flex flex-col gap-1.5 max-w-xs pointer-events-auto">
          {visibleItems.map((item) => {
            const isAlert = item.key.toLowerCase() === 'alert';
            return (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border shadow-lg text-xs ${
                  isAlert
                    ? 'bg-amber-950/90 border-amber-400/60 text-amber-100'
                    : 'bg-[#101521]/92 border-[#2C364D] text-slate-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {isAlert && <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  <span className="font-semibold text-slate-300 shrink-0">{item.key}:</span>
                  <span className="font-mono-code text-white truncate tabular-nums">
                    {item.value}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => hideScreenDisplay(item.key)}
                  className="text-slate-400 hover:text-white shrink-0"
                  title="Dismiss"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Safe In-Engine `open = "Inventory" | "Settings" | "Game Menu"` Panel */}
      {activeInGamePanel && (
        <div className="absolute inset-0 z-30 bg-black/55 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm rounded-xl border border-[#2C354A] bg-[#121722] shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#22293B] flex items-center justify-between bg-[#161C2A]">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                {activeInGamePanel === 'Inventory' && (
                  <Package className="w-4 h-4 text-emerald-400" />
                )}
                {activeInGamePanel === 'Settings' && (
                  <Settings className="w-4 h-4 text-blue-400" />
                )}
                {activeInGamePanel === 'Game Menu' && (
                  <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                )}
                <span>{activeInGamePanel}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveInGamePanel(null)}
                className="p-1 rounded hover:bg-[#232B3F] text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 text-xs text-slate-300 space-y-3">
              {activeInGamePanel === 'Inventory' && (
                <div className="grid grid-cols-3 gap-2">
                  {['Energy Cell', 'Pulse Key', 'Shield Core'].map((slot) => (
                    <div
                      key={slot}
                      className="rounded-lg border border-[#283247] bg-[#0D1119] p-2.5 text-center"
                    >
                      <div className="text-[11px] font-medium text-emerald-300">{slot}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">x1</div>
                    </div>
                  ))}
                </div>
              )}

              {activeInGamePanel === 'Settings' && (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-[#1E2536]">
                    <span className="text-slate-400">Active Scene</span>
                    <span className="text-slate-100 font-medium">{activeScene.name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#1E2536]">
                    <span className="text-slate-400">Aspect Mode</span>
                    <span className="text-slate-100 font-medium">{activeScene.aspectRatio}</span>
                  </div>
                </div>
              )}

              {activeInGamePanel === 'Game Menu' && (
                <div className="space-y-2">
                  <p className="text-slate-400">
                    Game paused inside {activeScene.name}. Close menu to resume controls.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveInGamePanel(null)}
                    className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                  >
                    Resume Game
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const ScreenDisplayOverlay = React.memo(ScreenDisplayOverlayBase);

