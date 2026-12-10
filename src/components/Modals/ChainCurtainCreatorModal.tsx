import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Layers,
  Play,
  Plus,
  RefreshCw,
  Sliders,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { createGameObjectFromAsset } from '../../services/AssetService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { ChainCurtainConfig } from '../../types/object';

export const ChainCurtainCreatorModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isChainCurtainCreatorOpen);
  const setChainCurtainCreatorOpen = useRuntimeStore((s) => s.setChainCurtainCreatorOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const addObject = useSceneStore((s) => s.addObject);
  const selectObject = useSceneStore((s) => s.selectObject);

  const [curtainName, setCurtainName] = useState('Chain_Curtain_1');
  const [config, setConfig] = useState<ChainCurtainConfig>({
    chainLinks: 12,
    curtainColor: '#7C3AED',
    chainColor: '#94A3B8',
    foldCount: 8,
    stiffness: 0.82,
    gravity: 9.8,
    windSway: 1.4,
    openGatherRatio: 0.15,
    isDropping: false,
    motionPreset: 'sway',
    animationSpeed: 1.35,
    damping: 0.92,
    linkLength: 0.25,
    curtainHeight: 2.6,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Interactive Live Verlet Chain + Pleated Curtain Canvas Preview
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      const t = ((now - startTime) / 1000) * (config.animationSpeed ?? 1.2);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Background grid
      ctx.fillStyle = '#070A12';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Top rail bar
      const railY = 26;
      const railLeft = 44;
      const railRight = w - 44;
      ctx.strokeStyle = config.chainColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(railLeft, railY);
      ctx.lineTo(railRight, railY);
      ctx.stroke();

      // Calculate chain link drop & bend
      const linkCount = Math.max(4, Math.min(24, config.chainLinks));
      const linkPx = Math.max(6, (config.linkLength ?? 0.25) * 32);
      const dropOffset =
        config.isDropping || config.motionPreset === 'drop'
          ? Math.min(70, ((t * config.gravity * 4) % 80))
          : 0;

      // Draw left & right suspension chains with sway/bend
      const chainAnchors = [railLeft + 18, w / 2, railRight - 18];
      let curtainTopY = railY + linkCount * linkPx * 0.65 + dropOffset;

      for (const anchorX of chainAnchors) {
        let prevX = anchorX;
        let prevY = railY;
        for (let l = 1; l <= linkCount; l++) {
          const ratio = l / linkCount;
          const bendAngle =
            config.motionPreset === 'bend'
              ? Math.sin(t * 2.4 + ratio * 2.2) * 18 * (1 - config.stiffness * 0.5)
              : Math.sin(t * 1.8 + ratio * 1.5) * config.windSway * 7 * ratio;
          const cx = anchorX + bendAngle;
          const cy = railY + l * (linkPx * 0.65) + dropOffset * ratio;

          ctx.strokeStyle = config.chainColor;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 4, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(cx, cy);
          ctx.stroke();

          prevX = cx;
          prevY = cy;
          if (anchorX === w / 2 && l === linkCount) {
            curtainTopY = cy;
          }
        }
      }

      // Draw pleated curtain fabric hanging from the chain bottom
      const folds = Math.max(3, Math.min(18, config.foldCount));
      const gatherFactor =
        config.motionPreset === 'fold_open'
          ? 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6))
          : 1 - config.openGatherRatio * 0.68;
      const curtainSpanW = (railRight - railLeft - 24) * gatherFactor;
      const startX = railLeft + 12;
      const foldW = curtainSpanW / folds;
      const curtainH = Math.min(h - curtainTopY - 16, (config.curtainHeight ?? 2.6) * 52);

      for (let f = 0; f < folds; f++) {
        const fx = startX + f * foldW;
        const swayTop = Math.sin(t * 1.8 + f * 0.4) * config.windSway * 4;
        const swayBottom =
          Math.sin(t * 2.1 + f * 0.55) *
          config.windSway *
          11 *
          (2 - (config.damping ?? 0.9));

        ctx.fillStyle = config.curtainColor;
        ctx.globalAlpha = f % 2 === 0 ? 0.92 : 0.74;
        ctx.beginPath();
        ctx.moveTo(fx + swayTop, curtainTopY);
        ctx.lineTo(fx + foldW + swayTop, curtainTopY);
        ctx.lineTo(fx + foldW + swayBottom, curtainTopY + curtainH);
        ctx.lineTo(fx + swayBottom, curtainTopY + curtainH);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, config]);

  if (!isOpen) return null;

  const handleInsertChainCurtainToScene = () => {
    try {
      const obj = createGameObjectFromAsset('chain_curtain', curtainName.trim() || 'Chain_Curtain');
      obj.chainCurtainConfig = { ...config };
      obj.material.color = config.curtainColor;
      obj.physicsSolidity = 'soft';
      addObject(obj);
      selectObject(obj.id);
      setChainCurtainCreatorOpen(false);
      showToast(`Added "${obj.name}" with custom chain & curtain physics to the active scene.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to insert Chain Curtain.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl bg-[#0D111A] border border-purple-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#222B3E] bg-[#141A29]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Custom Chain Curtain Animation Creator (2D &amp; 3D Physics Ready)
              </h2>
              <p className="text-[11px] text-slate-400">
                Design chain drop, link bend, curtain fold, wind sway, damping &amp; speed with live interactive preview
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setChainCurtainCreatorOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Live Interactive Canvas Preview (5 cols) */}
          <div className="md:col-span-5 flex flex-col gap-3">
            <div className="rounded-xl overflow-hidden border border-[#242F49] bg-[#070A12]">
              <canvas
                ref={canvasRef}
                width={320}
                height={260}
                className="w-full h-[250px] block"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['sway', 'drop', 'fold_open', 'bend'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      motionPreset: preset,
                      isDropping: preset === 'drop',
                    }))
                  }
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold border transition-all ${
                    config.motionPreset === preset
                      ? 'bg-purple-600/30 border-purple-400 text-purple-200'
                      : 'bg-[#121826] border-[#222C42] text-slate-300 hover:text-white'
                  }`}
                >
                  Preset: {preset.replace('_', ' ').toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Finer Chain & Curtain Controls (7 cols) */}
          <div className="md:col-span-7 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1">
                <span className="text-slate-300">Object Name</span>
                <input
                  type="text"
                  value={curtainName}
                  onChange={(e) => setCurtainName(e.target.value)}
                  className="w-full bg-[#090D16] border border-[#242F48] rounded-lg px-2.5 py-1.5 text-white outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">Curtain Fabric Color</span>
                <input
                  type="color"
                  value={config.curtainColor}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, curtainColor: e.target.value }))
                  }
                  className="w-full h-8 bg-[#090D16] border border-[#242F48] rounded-lg px-1 cursor-pointer"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">Metallic Chain Color</span>
                <input
                  type="color"
                  value={config.chainColor}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, chainColor: e.target.value }))
                  }
                  className="w-full h-8 bg-[#090D16] border border-[#242F48] rounded-lg px-1 cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#101624] border border-[#212B42]">
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">Chain Links Count</span>
                  <span className="text-purple-300 font-mono">{config.chainLinks}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={24}
                  step={1}
                  value={config.chainLinks}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, chainLinks: Number(e.target.value) }))
                  }
                  className="w-full accent-purple-500"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">Pleated Folds Count</span>
                  <span className="text-purple-300 font-mono">{config.foldCount}</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={18}
                  step={1}
                  value={config.foldCount}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, foldCount: Number(e.target.value) }))
                  }
                  className="w-full accent-purple-500"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">Wind Sway Force</span>
                  <span className="text-cyan-300 font-mono">{config.windSway.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3.5}
                  step={0.05}
                  value={config.windSway}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, windSway: Number(e.target.value) }))
                  }
                  className="w-full accent-cyan-400"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">Animation Speed</span>
                  <span className="text-cyan-300 font-mono">
                    {(config.animationSpeed ?? 1.35).toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  value={config.animationSpeed ?? 1.35}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      animationSpeed: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-cyan-400"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">Chain Stiffness / Bend</span>
                  <span className="text-amber-300 font-mono">{config.stiffness.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.0}
                  step={0.02}
                  value={config.stiffness}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, stiffness: Number(e.target.value) }))
                  }
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">Cloth Damping</span>
                  <span className="text-amber-300 font-mono">
                    {(config.damping ?? 0.92).toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={0.99}
                  step={0.01}
                  value={config.damping ?? 0.92}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, damping: Number(e.target.value) }))
                  }
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">Open / Gather Ratio</span>
                  <span className="text-emerald-300 font-mono">
                    {Math.round(config.openGatherRatio * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={config.openGatherRatio}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      openGatherRatio: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-emerald-400"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">Gravity Drop Pull</span>
                  <span className="text-emerald-300 font-mono">{config.gravity.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={0.5}
                  value={config.gravity}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, gravity: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-400"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={handleInsertChainCurtainToScene}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Add Chain Curtain to Current 2D/3D Scene</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
