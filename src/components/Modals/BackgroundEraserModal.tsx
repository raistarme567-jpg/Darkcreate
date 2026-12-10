import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, FolderOpen, Pipette, RefreshCw, X } from 'lucide-react';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const BackgroundEraserModal: React.FC = () => {
  const objectId = useRuntimeStore((s) => s.bgEraserObjectId);
  const setBgEraserObjectId = useRuntimeStore((s) => s.setBgEraserObjectId);
  const showToast = useRuntimeStore((s) => s.showToast);

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const replaceImageWithTransparentSprite = useSceneStore(
    (s) => s.replaceImageWithTransparentSprite
  );

  const obj = activeScene.objects.find((o) => o.id === objectId) ?? null;

  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [tolerance, setTolerance] = useState<number>(38);
  const [feather, setFeather] = useState<number>(12);
  const [keyColor, setKeyColor] = useState<[number, number, number]>([255, 255, 255]);
  const [autoCornerSample, setAutoCornerSample] = useState<boolean>(true);
  const [processedDataUrl, setProcessedDataUrl] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!obj) return;
    setSourceUrl(obj.spriteUrl || obj.material.textureUrl || '');
    setAutoCornerSample(true);
  }, [obj?.id]);

  useEffect(() => {
    if (!sourceUrl || !objectId) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 512;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(16, Math.round(img.width * scale));
      const h = Math.max(16, Math.round(img.height * scale));
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      let targetR = keyColor[0];
      let targetG = keyColor[1];
      let targetB = keyColor[2];
      if (autoCornerSample) {
        targetR = data[0];
        targetG = data[1];
        targetB = data[2];
      }

      const maxDist = Math.max(4, tolerance * 1.8);
      const featherBand = Math.max(1, feather * 1.6);

      for (let i = 0; i < data.length; i += 4) {
        const dr = data[i] - targetR;
        const dg = data[i + 1] - targetG;
        const db = data[i + 2] - targetB;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist <= maxDist) {
          data[i + 3] = 0;
        } else if (dist < maxDist + featherBand) {
          const factor = (dist - maxDist) / featherBand;
          data[i + 3] = Math.round(data[i + 3] * factor);
        }
      }

      ctx.putImageData(imageData, 0, 0);
      setProcessedDataUrl(canvas.toDataURL('image/png'));
    };
    img.src = sourceUrl;
  }, [sourceUrl, tolerance, feather, keyColor, autoCornerSample, objectId]);

  if (!objectId || !obj) return null;

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSourceUrl(String(reader.result));
      setAutoCornerSample(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCanvasEyedrop = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceUrl) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height)));
    // Reload clean source pixel before alpha removal
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = canvas.width;
      off.height = canvas.height;
      const octx = off.getContext('2d');
      if (!octx) return;
      octx.drawImage(img, 0, 0, off.width, off.height);
      const px = octx.getImageData(x, y, 1, 1).data;
      setAutoCornerSample(false);
      setKeyColor([px[0], px[1], px[2]]);
    };
    img.src = sourceUrl;
  };

  const handleApply = () => {
    if (!processedDataUrl) return;
    replaceImageWithTransparentSprite(obj.id, processedDataUrl);
    showToast(`Background removed cleanly for "${obj.name}" (transparent PNG applied).`);
    setBgEraserObjectId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-[#0F141E] border border-[#242C3D] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#242C3D] bg-[#161B26]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-300">
              <Eraser className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                2D Sprite &amp; Character Background Remover
              </h2>
              <p className="text-[11px] text-slate-400">
                Upload any character photo · Click backdrop to sample · Save crisp transparent PNG
              </p>
            </div>
          </div>
          <button
            onClick={() => setBgEraserObjectId(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Checkerboard Preview */}
          <div className="md:col-span-7 flex flex-col gap-2">
            <div
              className="relative w-full aspect-square rounded-xl border border-[#2A3347] overflow-hidden flex items-center justify-center"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #1E293B 25%, transparent 25%), linear-gradient(-45deg, #1E293B 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1E293B 75%), linear-gradient(-45deg, transparent 75%, #1E293B 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                backgroundColor: '#0F172A',
              }}
            >
              <canvas
                ref={canvasRef}
                onClick={handleCanvasEyedrop}
                title="Click background area on image to sample color to erase"
                className="max-w-full max-h-full object-contain cursor-crosshair"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <Pipette className="w-3 h-3 text-teal-400" /> Click anywhere on the photo to pick backdrop color
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUploadPhoto}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                <FolderOpen className="w-3 h-3" /> Open Photo
              </button>
            </div>
          </div>

          {/* Controls */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Eraser Tolerance</span>
                  <span className="font-mono text-teal-400 tabular-nums">{tolerance}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={140}
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="w-full accent-teal-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Edge Feather Smoothness</span>
                  <span className="font-mono text-teal-400 tabular-nums">{feather}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={feather}
                  onChange={(e) => setFeather(Number(e.target.value))}
                  className="w-full accent-teal-400"
                />
              </div>

              <button
                onClick={() => setAutoCornerSample(true)}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#161B26] border border-[#2A3347] hover:border-slate-500 text-xs text-slate-200"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Auto-Sample Outer Corner Backdrop
              </button>

              <div className="p-3 rounded-lg bg-[#161B26] border border-[#242C3D] text-[11px] text-slate-400 leading-relaxed">
                Strips solid studio or photo backgrounds into a clean transparent PNG cutout for{' '}
                <strong className="text-slate-200">{obj.name}</strong>.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#242C3D]">
              <button
                onClick={() => setBgEraserObjectId(null)}
                className="px-3.5 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleApply}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 text-white"
              >
                <Check className="w-3.5 h-3.5" /> Apply Cutout Sprite
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
