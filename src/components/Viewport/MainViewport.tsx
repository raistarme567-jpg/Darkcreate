import React, { useEffect, useRef } from 'react';
import { ExternalLink, Megaphone, Monitor, Smartphone, Maximize2 } from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import {
  formatAdLabel,
  isAdBlockedByAdmin,
  isAdChannelAllowed,
} from '../../services/AdRegistryService';
import { securityGuardService } from '../../services/SecurityGuardService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import { AutoCroppedAdMedia } from '../Ads/AutoCroppedAdMedia';
import { AnimationStudioDock } from './AnimationStudioDock';
import { CodeEditorWorkspace } from './CodeEditorWorkspace';
import { HudOverlay } from '../HUDControls/HudOverlay';
import { QuizAppCanvas } from './QuizAppCanvas';
import { ScreenDisplayOverlay } from './ScreenDisplayOverlay';
import { Viewport2D } from './Viewport2D';
import { Viewport3D } from './Viewport3D';
import { Viewport3DOverlays } from './Viewport3DOverlays';
import { VisualNodeGraph } from './VisualNodeGraph';

const MobileLiteThermalBadge: React.FC = React.memo(() => {
  const editionMode = useRuntimeStore((s) => s.editionMode);
  const thermalMetrics = useRuntimeStore((s) => s.thermalMetrics);
  if (editionMode !== 'mobile_lite') return null;
  return (
    <div
      className={`bg-[#121620]/92 border rounded-lg px-2.5 py-1 text-[11px] font-medium tabular-nums ${
        thermalMetrics.throttled
          ? 'border-amber-500/50 text-amber-300'
          : 'border-cyan-500/35 text-cyan-300'
      }`}
    >
      Lite · {thermalMetrics.fps} FPS · {thermalMetrics.status}
      {thermalMetrics.throttled ? ' · Guarded' : ''}
    </div>
  );
});

const MainViewportBase: React.FC = () => {
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const setSceneAspectRatio = useSceneStore((s) => s.setSceneAspectRatio);
  const editorView = useRuntimeStore((s) => s.editorView);
  const viewportOrientation = useRuntimeStore((s) => s.viewportOrientation);
  const setViewportOrientation = useRuntimeStore((s) => s.setViewportOrientation);
  const isPlaying = useRuntimeStore((s) => s.isPlaying);
  const activeAdPreview = useRuntimeStore((s) => s.activeAdPreview);
  const adPlaybackPolicy = useRuntimeStore((s) => s.adPlaybackPolicy);
  const setActiveAdPreview = useRuntimeStore((s) => s.setActiveAdPreview);
  const showToast = useRuntimeStore((s) => s.showToast);

  const blockedAdRules = usePlatformStore((s) => s.blockedAdRules);

  const isPortrait = viewportOrientation === 'portrait';
  const isQuizOrApp = activeScene.type === 'quiz_game' || activeScene.type === 'create_app';
  const isCodeEditor = activeScene.type === 'code_editor';

  const canRenderAdPreview =
    Boolean(activeAdPreview) &&
    !isAdBlockedByAdmin(activeAdPreview || {}, blockedAdRules) &&
    isAdChannelAllowed(activeAdPreview?.format, adPlaybackPolicy);

  const safeAdLink = (() => {
    if (!activeAdPreview?.linkUrl) return null;
    const check = securityGuardService.validateExternalUrl(activeAdPreview.linkUrl);
    return check.allowed ? check.normalizedUrl || activeAdPreview.linkUrl : null;
  })();

  const adPreviewStartRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isPlaying || !canRenderAdPreview || !activeAdPreview) {
      adPreviewStartRef.current = null;
      return;
    }
    const startMs = performance.now();
    adPreviewStartRef.current = startMs;
    const capturedAd = activeAdPreview;
    usePlatformStore.getState().recordAdEvent({
      eventType: 'impression',
      adId20: capturedAd.adId20,
      adName: capturedAd.adName,
      creatorEmail: capturedAd.creatorEmail,
      userAppId: capturedAd.userAppId,
      projectId: capturedAd.projectId,
      format: capturedAd.format,
      source: 'in_app_preview',
      isAdsCode: capturedAd.setupMode === 'code',
    });

    return () => {
      const elapsedSec = (performance.now() - startMs) / 1000;
      if (elapsedSec >= 0.3) {
        usePlatformStore.getState().recordAdEvent({
          eventType: 'watch',
          adId20: capturedAd.adId20,
          adName: capturedAd.adName,
          creatorEmail: capturedAd.creatorEmail,
          userAppId: capturedAd.userAppId,
          projectId: capturedAd.projectId,
          format: capturedAd.format,
          source: 'in_app_preview',
          watchDurationSec: elapsedSec,
          isAdsCode: activeAdPreview.setupMode === 'code',
        });
      }
      adPreviewStartRef.current = null;
    };
  }, [isPlaying, canRenderAdPreview, activeAdPreview]);

  return (
    <div className="relative flex-1 h-full bg-[#090B10] flex items-center justify-center overflow-hidden">
      {/* Top-Left Aspect & Orientation Selector */}
      {!isCodeEditor && (
        <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-[#121620]/92 border border-[#252C3D] rounded-lg p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setViewportOrientation('landscape');
              setSceneAspectRatio('16:9');
            }}
            className={`px-2 py-1 rounded flex items-center gap-1 ${
              viewportOrientation === 'landscape'
                ? 'bg-blue-600/25 text-blue-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">16:9</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setViewportOrientation('portrait');
              setSceneAspectRatio('9:16');
            }}
            className={`px-2 py-1 rounded flex items-center gap-1 ${
              viewportOrientation === 'portrait'
                ? 'bg-blue-600/25 text-blue-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">9:16</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setViewportOrientation('custom');
              setSceneAspectRatio('4:3');
            }}
            className={`px-2 py-1 rounded flex items-center gap-1 ${
              viewportOrientation === 'custom'
                ? 'bg-blue-600/25 text-blue-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">4:3</span>
          </button>
        </div>
      )}

      {/* Top-Right Telemetry & Play Bar */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        <MobileLiteThermalBadge />
        {isPlaying && !isCodeEditor && (
          <div className="bg-[#121620]/92 border border-emerald-500/40 rounded-lg px-3 py-1 text-[11px] text-emerald-300 font-medium">
            {isQuizOrApp
              ? 'Live Play · Interactive Quiz & App Runtime'
              : 'Live Play · WASD / Arrows + Space + Touch HUD'}
          </div>
        )}
      </div>

      {isCodeEditor ? (
        <div className="w-full h-full">
          <CodeEditorWorkspace />
        </div>
      ) : editorView === 'node_graph' ? (
        <VisualNodeGraph />
      ) : (
        <div
          className={`relative overflow-hidden transition-all duration-200 ${
            isPortrait
              ? 'h-[94%] aspect-[9/16] max-w-[95%] rounded-2xl border-2 border-[#2A3346] shadow-2xl'
              : viewportOrientation === 'custom'
              ? 'h-[92%] aspect-[4/3] max-w-[96%] rounded-xl border border-[#242B3C]'
              : 'w-full h-full'
          }`}
        >
          {isQuizOrApp ? (
            <QuizAppCanvas />
          ) : (
            <>
              {activeScene.type === '3d' || editorView === 'animation' ? (
                <Viewport3D />
              ) : (
                <Viewport2D />
              )}

              {editorView !== 'animation' && <HudOverlay />}
              <Viewport3DOverlays />
              <AnimationStudioDock />
            </>
          )}
          <ScreenDisplayOverlay />
        </div>
      )}

      {/* Unified Play Mode Ad Simulation Overlay (Works across 2D, 3D, Quiz & App) */}
      {isPlaying && canRenderAdPreview && activeAdPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md bg-[#0F141E] border border-emerald-500/40 rounded-xl p-5 space-y-4 text-center shadow-2xl">
            <div className="flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-widest text-emerald-400 font-semibold">
              <Megaphone className="w-3.5 h-3.5" />
              <span>
                {formatAdLabel(activeAdPreview.format).toUpperCase()} ·{' '}
                {activeAdPreview.setupMode === 'in_app'
                  ? 'IN-APP AUTO-CROP'
                  : activeAdPreview.setupMode === 'admob'
                  ? 'ADMOB'
                  : 'CUSTOM CODE'}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-white">{activeAdPreview.adName}</h3>

            {activeAdPreview.setupMode === 'in_app' ? (
              <div className="space-y-3">
                <AutoCroppedAdMedia
                  format={activeAdPreview.format}
                  photoUrl={activeAdPreview.mediaUrl}
                  videoUrl={activeAdPreview.videoUrl}
                  title={activeAdPreview.adName}
                  controls
                />
                {safeAdLink && (
                  <a
                    href={safeAdLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      usePlatformStore.getState().recordAdEvent({
                        eventType: 'click',
                        adId20: activeAdPreview.adId20,
                        adName: activeAdPreview.adName,
                        creatorEmail: activeAdPreview.creatorEmail,
                        userAppId: activeAdPreview.userAppId,
                        projectId: activeAdPreview.projectId,
                        format: activeAdPreview.format,
                        source: 'in_app_preview',
                        isAdsCode: activeAdPreview.setupMode === 'code',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-xs font-medium text-blue-200 hover:bg-blue-600/35"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Visit Sponsor</span>
                  </a>
                )}
              </div>
            ) : activeAdPreview.setupMode === 'admob' ? (
              <div className="p-3 rounded-lg bg-[#161B26] text-[11px] font-mono text-slate-400 break-all">
                Unit: {activeAdPreview.admobUnitId}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-[#161B26] text-xs text-cyan-300 font-mono break-words">
                {activeAdPreview.adCode?.slice(0, 140)}
              </div>
            )}

            <div className="flex items-center justify-center gap-2 pt-2">
              {activeAdPreview.format === 'reward' && (
                <button
                  type="button"
                  onClick={() => {
                    runtimeManager.grantAdReward(activeAdPreview.adName);
                    setActiveAdPreview(null);
                    showToast('Reward Ad Completed! FireScript On ad reward triggered.');
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold"
                >
                  Claim Reward &amp; Close
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveAdPreview(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
              >
                Close Ad
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const MainViewport = React.memo(MainViewportBase);

