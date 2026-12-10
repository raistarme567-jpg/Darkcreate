import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  CameraOff,
  Cpu,
  Megaphone,
  Mic,
  MicOff,
  MoreVertical,
  Radio,
  Square,
  Video,
} from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import {
  formatAdLabel,
  isAdBlockedByAdmin,
  isAdChannelAllowed,
} from '../../services/AdRegistryService';
import { createGameObjectFromAsset } from '../../services/AssetService';
import { useInputStore } from '../../store/inputStore';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { GameObject } from '../../types/object';
import { AutoCroppedAdMedia } from '../Ads/AutoCroppedAdMedia';

function formatDuration(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface JoystickWidgetProps {
  obj: GameObject;
  size: number;
  opacity: number;
  isPlaying: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onCustomize: () => void;
  onDragPosition: (clientX: number, clientY: number) => void;
  onDragEnd: () => void;
}

const JoystickWidget: React.FC<JoystickWidgetProps> = React.memo(({
  obj,
  size,
  opacity,
  isPlaying,
  isSelected,
  onSelect,
  onCustomize,
  onDragPosition,
  onDragEnd,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const knobRafRef = useRef<number>(0);
  const pendingKnobRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const baseRectRef = useRef<DOMRect | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const movedDuringPress = useRef(false);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const activePointerId = useRef<number | null>(null);

  const deadZone = obj.hudLayout?.deadZone ?? 0.12;
  const maxRadius = size * 0.34;
  const accentColor = obj.material.color || '#3B82F6';
  const customImage = obj.hudLayout?.textureUrl;

  useEffect(() => {
    return () => {
      cancelAnimationFrame(knobRafRef.current);
    };
  }, []);

  const scheduleKnobTransform = (x: number, y: number) => {
    pendingKnobRef.current.x = x;
    pendingKnobRef.current.y = y;
    if (knobRafRef.current) return;
    knobRafRef.current = requestAnimationFrame(() => {
      knobRafRef.current = 0;
      if (knobRef.current) {
        knobRef.current.style.transform = `translate3d(${pendingKnobRef.current.x.toFixed(1)}px, ${pendingKnobRef.current.y.toFixed(1)}px, 0)`;
      }
    });
  };

  const resetKnobTransform = () => {
    cancelAnimationFrame(knobRafRef.current);
    knobRafRef.current = 0;
    pendingKnobRef.current.x = 0;
    pendingKnobRef.current.y = 0;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  const clearLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const updateStick = (clientX: number, clientY: number) => {
    const rect = baseRectRef.current ?? baseRef.current?.getBoundingClientRect() ?? null;
    if (!rect) return;
    baseRectRef.current = rect;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    scheduleKnobTransform(dx, dy);

    let nx = dx / maxRadius;
    let ny = -dy / maxRadius; // Up is +Y
    const mag = Math.hypot(nx, ny);
    if (mag < deadZone) {
      nx = 0;
      ny = 0;
    }
    useInputStore.getState().setJoystickAxes(nx, ny);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect();
        movedDuringPress.current = false;
        dragOriginRef.current = { x: e.clientX, y: e.clientY };
        baseRectRef.current = baseRef.current?.getBoundingClientRect() ?? null;
        activePointerId.current = e.pointerId;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        if (isPlaying) {
          updateStick(e.clientX, e.clientY);
        } else {
          clearLongPress();
          longPressTimer.current = window.setTimeout(() => {
            if (!movedDuringPress.current) {
              onCustomize();
            }
          }, 480);
        }
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        if (isPlaying) {
          movedDuringPress.current = true;
          clearLongPress();
          updateStick(e.clientX, e.clientY);
        } else {
          const origin = dragOriginRef.current;
          if (!movedDuringPress.current && origin) {
            if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) <= 4) {
              return;
            }
            movedDuringPress.current = true;
            clearLongPress();
          }
          onDragPosition(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        clearLongPress();
        if (activePointerId.current === e.pointerId) {
          activePointerId.current = null;
          dragOriginRef.current = null;
          baseRectRef.current = null;
          resetKnobTransform();
          if (isPlaying) {
            useInputStore.getState().setJoystickAxes(0, 0);
          } else {
            onDragEnd();
          }
        }
      }}
      onPointerCancel={() => {
        clearLongPress();
        activePointerId.current = null;
        dragOriginRef.current = null;
        baseRectRef.current = null;
        resetKnobTransform();
        if (isPlaying) {
          useInputStore.getState().setJoystickAxes(0, 0);
        } else {
          onDragEnd();
        }
      }}
      style={{
        width: size,
        height: size,
        opacity,
        borderColor: isSelected && !isPlaying ? '#FBBF24' : `${accentColor}99`,
        backgroundColor: customImage ? 'transparent' : `${accentColor}20`,
        backgroundImage: customImage ? `url(${customImage})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
      className="relative rounded-full border-2 flex items-center justify-center touch-none select-none"
    >
      <div
        ref={knobRef}
        style={{
          width: size * 0.42,
          height: size * 0.42,
          transform: 'translate3d(0px, 0px, 0)',
          willChange: 'transform',
          backgroundColor: customImage ? `${accentColor}AA` : `${accentColor}D8`,
        }}
        className="rounded-full border border-white/70 shadow-md pointer-events-none flex items-center justify-center"
      >
        <div className="w-2 h-2 rounded-full bg-white/85" />
      </div>

      {!isPlaying && isSelected && (
        <button
          type="button"
          title="Customize Image or Color"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onCustomize();
          }}
          className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#111723] border border-amber-400/70 text-amber-300 flex items-center justify-center shadow"
        >
          <MoreVertical className="w-3.5 h-3.5" />
        </button>
      )}

      {!isPlaying && (
        <span className="absolute -bottom-5 text-[10px] font-medium text-slate-300 whitespace-nowrap bg-slate-950/90 px-1.5 py-0.5 rounded">
          {obj.name}
        </span>
      )}
    </div>
  );
});

const FpsHudReadout: React.FC<{ isPlaying: boolean }> = React.memo(({ isPlaying }) => {
  const liveFps = useRuntimeStore((s) => s.liveFps);
  const liveFrameMs = useRuntimeStore((s) => s.liveFrameMs);
  return (
    <>
      <span className="font-semibold text-emerald-300 tabular-nums">
        {isPlaying ? `${liveFps} FPS` : '60 FPS'}
      </span>
      <span className="text-slate-400 tabular-nums">
        {isPlaying ? `${liveFrameMs.toFixed(1)}ms` : '· Live'}
      </span>
    </>
  );
});

const RecordingStripBadge: React.FC<{ micEnabled: boolean }> = React.memo(({ micEnabled }) => {
  const recordingSeconds = useRuntimeStore((s) => s.recordingSeconds);
  return (
    <div className="px-2.5 py-1 rounded-lg bg-black/75 border border-rose-500/50 text-[11px] font-mono-code text-rose-200 flex items-center gap-1.5 tabular-nums">
      <Video className="w-3.5 h-3.5 text-rose-400" />
      <span>REC {formatDuration(recordingSeconds)}</span>
      <span>· {micEnabled ? 'Mic ON' : 'Mic OFF'}</span>
    </div>
  );
});

const RecordButtonDurationLabel: React.FC = React.memo(() => {
  const recordingSeconds = useRuntimeStore((s) => s.recordingSeconds);
  return <>{formatDuration(recordingSeconds)}</>;
});

const FacecamAvatarFallback: React.FC = React.memo(() => {
  const avatarUrl = usePlatformStore((s) => s.creatorProfile.avatarUrl);
  return (
    <img
      src={avatarUrl}
      alt="Facecam"
      referrerPolicy="no-referrer"
      className="absolute inset-0 w-full h-full object-cover opacity-85"
    />
  );
});

const HudOverlayBase: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const coordBadgeRef = useRef<HTMLDivElement | null>(null);
  const hudWrapperRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const containerRectRef = useRef<DOMRect | null>(null);
  const dragRafRef = useRef<number>(0);
  const dragSessionRef = useRef<{
    id: string;
    name: string;
    origXPct: number;
    origYPct: number;
    curXPct: number;
    curYPct: number;
    rotation: number;
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const movedRef = useRef(false);
  const buttonDragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const widgetDragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const activeDragPointerIdRef = useRef<number | null>(null);
  const hudResizeSessionRef = useRef<{
    id: string;
    name: string;
    handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
    startX: number;
    startY: number;
    origSizePx: number;
  } | null>(null);
  const firePressDownTimeRef = useRef<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const facecamVideoRef = useRef<HTMLVideoElement | null>(null);
  const facecamStreamRef = useRef<MediaStream | null>(null);

  const [roundControlsOpen, setRoundControlsOpen] = useState(false);

  const projectScenes = useSceneStore((s) => s.project.scenes);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const selectedObjectId = useSceneStore((s) => s.selectedObjectId);
  const updateHudOrientationLayout = useSceneStore((s) => s.updateHudOrientationLayout);
  const updateObject = useSceneStore((s) => s.updateObject);
  const isPlaying = useRuntimeStore((s) => s.isPlaying);
  const viewportOrientation = useRuntimeStore((s) => s.viewportOrientation);
  const activeButtons = useInputStore((s) => s.activeButtons);
  const scopeOpen = useInputStore((s) => s.scopeOpen);
  const autoRunActive = useInputStore((s) => s.autoRunActive);
  const autoFireActive = useInputStore((s) => s.autoFireActive);
  const holdFireActive = useInputStore((s) => s.holdFireActive);
  const fireMode = useInputStore((s) => s.fireMode);
  const skillActiveUntil = useInputStore((s) => s.skillActiveUntil);

  const isRecording = useRuntimeStore((s) => s.isRecording);
  const micEnabled = useRuntimeStore((s) => s.micEnabled);
  const facecamEnabled = useRuntimeStore((s) => s.facecamEnabled);
  const isStreaming = useRuntimeStore((s) => s.isStreaming);
  const streamingPlatform = useRuntimeStore((s) => s.streamingPlatform);
  const streamingTitle = useRuntimeStore((s) => s.streamingTitle);

  const setRecordingState = useRuntimeStore((s) => s.setRecordingState);
  const setMicEnabled = useRuntimeStore((s) => s.setMicEnabled);
  const setFacecamEnabled = useRuntimeStore((s) => s.setFacecamEnabled);
  const setStreamingState = useRuntimeStore((s) => s.setStreamingState);
  const setButtonCustomizeObjId = useRuntimeStore((s) => s.setButtonCustomizeObjId);
  const setLiveStreamModalObjId = useRuntimeStore((s) => s.setLiveStreamModalObjId);
  const setAdBuilderOpen = useRuntimeStore((s) => s.setAdBuilderOpen);
  const setActiveAdPreview = useRuntimeStore((s) => s.setActiveAdPreview);
  const showToast = useRuntimeStore((s) => s.showToast);
  const stagedPointerDragId = useRuntimeStore((s) => s.stagedPointerDragId);
  const setStagedPointerDragId = useRuntimeStore((s) => s.setStagedPointerDragId);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(dragRafRef.current);
    };
  }, []);

  // Ensure existing 3D/2D game scenes have Fire_Btn and Skill_Btn available on HUD and in Script Tab
  useEffect(() => {
    if (activeScene.type !== '3d' && activeScene.type !== '2d') return;
    if (activeScene.quizData || activeScene.appSections || activeScene.codeFiles) return;
    const allSceneObjects = [
      ...activeScene.objects,
      ...projectScenes
        .filter((s) => s.isHudScene && s.linkedTarget3dId === activeScene.id)
        .flatMap((s) => s.objects),
    ];
    const hasHero = allSceneObjects.some(
      (o) => o.type === 'character_3d' || o.type === 'character_2d'
    );
    const hasControls = allSceneObjects.some(
      (o) => o.type === 'joystick' || o.type === 'button_run' || o.type === 'button_jump'
    );
    if (!hasHero && !hasControls) return;

    const hasFireBtn = allSceneObjects.some(
      (o) =>
        o.type === 'button_fire' ||
        o.name.toLowerCase() === 'fire_btn' ||
        o.name.toLowerCase() === 'shoot_btn'
    );
    const hasSkillBtn = allSceneObjects.some(
      (o) =>
        o.type === 'button_skill' ||
        o.type === 'button_custom' ||
        o.name.toLowerCase() === 'skill_btn'
    );

    const store = useSceneStore.getState();
    if (!hasFireBtn) {
      const fireObj = createGameObjectFromAsset('button_fire', 'Fire_Btn');
      store.addObject(fireObj);
    }
    if (!hasSkillBtn) {
      const skillObj = createGameObjectFromAsset('button_skill', 'Skill_Btn');
      store.addObject(skillObj);
    }
  }, [
    activeScene.id,
    activeScene.type,
    activeScene.quizData,
    activeScene.appSections,
    activeScene.codeFiles,
    projectScenes,
  ]);

  // Recording elapsed timer
  useEffect(() => {
    if (!isRecording || !isPlaying) return;
    const timer = window.setInterval(() => {
      const cur = useRuntimeStore.getState().recordingSeconds;
      useRuntimeStore.getState().setRecordingState(true, cur + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording, isPlaying]);

  // Cleanup recorder & facecam stream when leaving play mode
  useEffect(() => {
    if (!isPlaying) {
      setRoundControlsOpen(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      mediaRecorderRef.current = null;
      if (facecamStreamRef.current) {
        facecamStreamRef.current.getTracks().forEach((t) => t.stop());
        facecamStreamRef.current = null;
      }
    }
  }, [isPlaying]);

  // Attach live camera feed to Facecam preview when toggled ON
  useEffect(() => {
    if (!isPlaying || !facecamEnabled) {
      if (facecamStreamRef.current) {
        facecamStreamRef.current.getTracks().forEach((t) => t.stop());
        facecamStreamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { width: 240, height: 240 }, audio: false })
        .then((stream) => {
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          facecamStreamRef.current = stream;
          if (facecamVideoRef.current) {
            facecamVideoRef.current.srcObject = stream;
          }
        })
        .catch(() => {
          // Fallback cleanly to Creator Avatar card when camera permission isn't available
        });
    }

    return () => {
      cancelled = true;
    };
  }, [isPlaying, facecamEnabled]);

  const toggleScreenRecording = () => {
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      mediaRecorderRef.current = null;
      const elapsedSec = useRuntimeStore.getState().recordingSeconds;
      setRecordingState(false);
      showToast(`Saved gameplay recording (${formatDuration(elapsedSec)}).`);
      return;
    }

    recordedChunksRef.current = [];
    try {
      const canvasEl = document.querySelector('canvas') as
        | (HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream })
        | null;
      const stream = canvasEl?.captureStream?.(30);
      if (stream && typeof MediaRecorder !== 'undefined') {
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType: mime });
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recordedChunksRef.current.push(ev.data);
          }
        };
        recorder.onstop = () => {
          if (recordedChunksRef.current.length > 0) {
            const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `DarkCreate_${activeScene.name}_${Date.now()}.webm`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
          }
        };
        recorder.start(1000);
        mediaRecorderRef.current = recorder;
      }
    } catch {
      // Fallback gracefully to timer-tracked recording session
    }

    setRecordingState(true, 0);
    setRoundControlsOpen(true);
    showToast('Screen recording started · Mic & Facecam round control active.');
  };

  const layoutKey: 'portrait' | 'landscape' =
    viewportOrientation === 'portrait' ? 'portrait' : 'landscape';

  const localHudObjects = activeScene.objects.filter(
    (o) =>
      o.visible &&
      !o.stagedOnly &&
      o.hudLayout &&
      o.hudLayout[layoutKey].placed
  );

  const linkedOverlayObjects: GameObject[] = [];
  if (activeScene.type === '3d' && isPlaying) {
    const overlayIdSet = new Set(activeScene.hudOverlayIds || []);
    for (const s of projectScenes) {
      if (s.id === activeScene.id) continue;
      for (const o of s.objects) {
        const isOnScreenLinked =
          (o.linked3dSceneId === activeScene.id && o.linkMode === 'on_screen') ||
          (overlayIdSet.has(o.id) && o.linkMode !== 'connect');
        if (
          isOnScreenLinked &&
          o.visible &&
          !o.stagedOnly &&
          o.type !== 'background_2d' &&
          o.hudLayout &&
          o.hudLayout[layoutKey].placed
        ) {
          linkedOverlayObjects.push(o);
        }
      }
    }
  }

  const blockedAdRules = usePlatformStore((s) => s.blockedAdRules);
  const adPlaybackPolicy = useRuntimeStore((s) => s.adPlaybackPolicy);

  const visibleFilter = (o: GameObject) => {
    if (o.type === 'ad_widget' && isPlaying) {
      const cfg = o.adConfig;
      if (isAdBlockedByAdmin(cfg || {}, blockedAdRules)) return false;
      if (!isAdChannelAllowed(cfg?.format, adPlaybackPolicy)) return false;
    }
    return true;
  };

  const hudObjects = (
    activeScene.type === '3d' && !isPlaying
      ? localHudObjects.filter((o) => !o.linkMode || o.linkMode === 'none')
      : [...localHudObjects, ...linkedOverlayObjects]
  ).filter(visibleFilter);

  useEffect(() => {
    if (!isPlaying) return;
    const pStore = usePlatformStore.getState();
    for (const obj of hudObjects) {
      if (obj.type !== 'ad_widget' || !obj.visible) continue;
      const cfg = obj.adConfig || {
        adName: obj.name,
        format: 'banner' as const,
        setupMode: 'in_app' as const,
      };
      pStore.recordAdEvent({
        eventType: 'impression',
        adId20: cfg.adId20,
        adName: cfg.adName || obj.name,
        creatorEmail: cfg.creatorEmail,
        userAppId: cfg.userAppId,
        projectId: cfg.projectId,
        format: cfg.format,
        source: 'in_app_widget',
        isAdsCode: cfg.setupMode === 'code',
      });
    }
    // Intentionally scoped to play state and active scene changes to avoid per-frame re-triggers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, activeScene.id]);

  const moveHudControl = (
    objId: string,
    objName: string,
    clientX: number,
    clientY: number,
    origXPct: number,
    origYPct: number,
    rotation: number
  ) => {
    const container = containerRef.current;
    if (!container) return;
    if (!containerRectRef.current) {
      containerRectRef.current = container.getBoundingClientRect();
    }
    const rect = containerRectRef.current;
    if (!rect.width || !rect.height) return;

    const xPct = Number(
      Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100)).toFixed(1)
    );
    const yPct = Number(
      Math.max(6, Math.min(94, ((clientY - rect.top) / rect.height) * 100)).toFixed(1)
    );

    const existing = dragSessionRef.current;
    if (existing && existing.id === objId) {
      existing.curXPct = xPct;
      existing.curYPct = yPct;
    } else {
      dragSessionRef.current = {
        id: objId,
        name: objName,
        origXPct,
        origYPct,
        curXPct: xPct,
        curYPct: yPct,
        rotation,
      };
    }

    if (dragRafRef.current) return;
    dragRafRef.current = requestAnimationFrame(() => {
      dragRafRef.current = 0;
      const session = dragSessionRef.current;
      const cRect = containerRectRef.current;
      if (!session || !cRect) return;
      const wrapper = hudWrapperRefs.current.get(session.id);
      if (wrapper) {
        const dxPx = ((session.curXPct - session.origXPct) / 100) * cRect.width;
        const dyPx = ((session.curYPct - session.origYPct) / 100) * cRect.height;
        wrapper.style.willChange = 'transform';
        wrapper.style.transform = `translate3d(${dxPx.toFixed(1)}px, ${dyPx.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${session.rotation}deg)`;
      }
      if (coordBadgeRef.current) {
        coordBadgeRef.current.style.display = 'block';
        coordBadgeRef.current.textContent = `${session.name} · X ${session.curXPct}% · Y ${session.curYPct}%`;
      }
    });
  };

  const commitHudDrag = (objId?: string) => {
    cancelAnimationFrame(dragRafRef.current);
    dragRafRef.current = 0;
    const session = dragSessionRef.current;
    if (session && (!objId || session.id === objId)) {
      const wrapper = hudWrapperRefs.current.get(session.id);
      if (wrapper) {
        wrapper.style.willChange = 'auto';
        wrapper.style.transform = `translate3d(0px, 0px, 0) translate(-50%, -50%) rotate(${session.rotation}deg)`;
      }
      if (coordBadgeRef.current) {
        coordBadgeRef.current.style.display = 'none';
      }
      updateHudOrientationLayout(session.id, layoutKey, {
        xPct: session.curXPct,
        yPct: session.curYPct,
      });
      dragSessionRef.current = null;
    } else if (!objId && coordBadgeRef.current) {
      coordBadgeRef.current.style.display = 'none';
      dragSessionRef.current = null;
    }
    containerRectRef.current = null;
    buttonDragOriginRef.current = null;
    widgetDragOriginRef.current = null;
    activeDragPointerIdRef.current = null;
  };

  const placeDroppedObjectAtClientXY = (droppedObjectId: string, clientX: number, clientY: number) => {
    if (!containerRef.current) return false;
    const rect = containerRef.current.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return false;
    }

    const xPct = Number(
      Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100)).toFixed(1)
    );
    const yPct = Number(
      Math.max(8, Math.min(92, ((clientY - rect.top) / rect.height) * 100)).toFixed(1)
    );

    const droppedObj = activeScene.objects.find((o) => o.id === droppedObjectId);
    if (!droppedObj) return false;

    if (droppedObj.hudLayout || droppedObj.type === 'ad_widget' || activeScene.type === '3d' || activeScene.isHudScene) {
      updateObject(droppedObjectId, { stagedOnly: false, visible: true });
      if (droppedObj.hudLayout) {
        updateHudOrientationLayout(droppedObjectId, layoutKey, {
          placed: true,
          xPct,
          yPct,
        });
      } else if (droppedObj.type === 'ad_widget') {
        updateObject(droppedObjectId, {
          hudLayout: {
            portrait: { placed: true, xPct, yPct, sizePx: 240, opacity: 1, rotation: 0 },
            landscape: { placed: true, xPct, yPct, sizePx: 260, opacity: 1, rotation: 0 },
            deadZone: 0,
            label: droppedObj.name,
          },
        });
      } else {
        const offsetX = Math.round(((xPct - 50) / 100) * rect.width);
        const offsetY = Math.round(((yPct - 50) / 100) * rect.height);
        useSceneStore.getState().updateObjectTransform(droppedObjectId, {
          position: { x: offsetX, y: offsetY, z: 0 },
        });
      }
      useSceneStore.getState().selectObject(droppedObjectId);
      showToast(`Placed "${droppedObj.name}" at X:${xPct}% Y:${yPct}%. Drag or long-press to customize.`);
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (!stagedPointerDragId) return;
    const onWindowPointerUp = (ev: PointerEvent) => {
      const currentDragId = useRuntimeStore.getState().stagedPointerDragId;
      if (!currentDragId) return;
      const obj = activeScene.objects.find((o) => o.id === currentDragId);
      if (obj && (obj.hudLayout || activeScene.type === '3d' || activeScene.isHudScene)) {
        const placed = placeDroppedObjectAtClientXY(currentDragId, ev.clientX, ev.clientY);
        if (placed) {
          setStagedPointerDragId(null);
        }
      }
      window.setTimeout(() => {
        if (useRuntimeStore.getState().stagedPointerDragId === currentDragId) {
          useRuntimeStore.getState().setStagedPointerDragId(null);
        }
      }, 30);
    };
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
    return () => {
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
    };
  }, [stagedPointerDragId, activeScene, layoutKey]);

  const handleHierarchyDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const droppedObjectId = e.dataTransfer.getData('application/firescript-hud-id');
    if (!droppedObjectId || !containerRef.current) return;
    placeDroppedObjectAtClientXY(droppedObjectId, e.clientX, e.clientY);
  };

  const clearButtonLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleHierarchyDrop}
      onPointerUp={(e) => {
        clearButtonLongPress();
        commitHudDrag();
        if (stagedPointerDragId) {
          placeDroppedObjectAtClientXY(stagedPointerDragId, e.clientX, e.clientY);
          setStagedPointerDragId(null);
        }
      }}
      onPointerCancel={() => {
        clearButtonLongPress();
        commitHudDrag();
        if (stagedPointerDragId) setStagedPointerDragId(null);
      }}
      className={`absolute inset-0 z-10 overflow-hidden ${
        stagedPointerDragId ? 'pointer-events-auto cursor-copy' : 'pointer-events-none'
      }`}
    >
      {/* Coordinate guide readout while adjusting dropped HUD position (updated via DOM ref at 60fps) */}
      <div
        ref={coordBadgeRef}
        style={{ display: 'none' }}
        className="absolute top-12 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded bg-[#0F1420]/95 border border-amber-500/40 text-[11px] font-mono-code text-amber-300 tabular-nums pointer-events-none z-20"
      />

      {/* Active Live Broadcast / Recording Status Strip during Play Mode */}
      {isPlaying && (isStreaming || isRecording) && (
        <div className="absolute top-3 right-3 flex items-center gap-2 pointer-events-auto">
          {isRecording && <RecordingStripBadge micEnabled={micEnabled} />}
          {isStreaming && streamingPlatform && (
            <div className="px-2.5 py-1 rounded-lg bg-black/75 border border-rose-500/60 text-[11px] text-white flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-rose-400" />
              <span className="font-semibold uppercase">{streamingPlatform} LIVE</span>
              {streamingTitle && (
                <span className="text-slate-300 truncate max-w-[140px]">· {streamingTitle}</span>
              )}
              <button
                type="button"
                onClick={() => setStreamingState(false, null, '')}
                className="text-rose-300 hover:text-white underline text-[10px]"
              >
                End
              </button>
            </div>
          )}
        </div>
      )}

      {/* Facecam PiP Preview Window when Facecam is ON during Play Mode */}
      {isPlaying && facecamEnabled && (
        <div className="absolute top-14 right-3 w-28 h-28 rounded-2xl overflow-hidden border-2 border-cyan-400/70 bg-[#0D111A] shadow-xl pointer-events-auto flex flex-col items-center justify-center">
          <video
            ref={facecamVideoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
          />
          {!facecamStreamRef.current && <FacecamAvatarFallback />}
          <div className="absolute bottom-0 inset-x-0 bg-black/65 px-1.5 py-0.5 text-[9px] text-cyan-200 flex items-center justify-between">
            <span className="truncate">Facecam</span>
            <span>{micEnabled ? 'Mic' : 'Muted'}</span>
          </div>
        </div>
      )}

      {/* Tactical FPS Scope Reticle Overlay when Scope is toggled OPEN (z-0 so HUD buttons remain clickable at z-20) */}
      {isPlaying && scopeOpen && (
        <div className="absolute inset-0 z-0 pointer-events-none flex items-center justify-center">
          {/* Outer dark tactical vignette */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(6, 182, 212, 0.06) 0%, rgba(15, 23, 42, 0.18) 34%, rgba(2, 6, 14, 0.84) 64%, rgba(2, 4, 10, 0.94) 100%)',
            }}
          />

          {/* Scope lens ring + mil-dot crosshairs */}
          <div className="relative w-[270px] h-[270px] sm:w-[340px] sm:h-[340px] rounded-full border-2 border-cyan-400/80 shadow-[0_0_45px_rgba(34,211,238,0.28)] flex items-center justify-center">
            <div className="absolute inset-3 rounded-full border border-purple-400/40" />
            {/* Horizontal crosshair line */}
            <div className="absolute inset-x-4 h-[1.5px] bg-cyan-400/75" />
            {/* Vertical crosshair line */}
            <div className="absolute inset-y-4 w-[1.5px] bg-cyan-400/75" />
            {/* Mil-dot ticks */}
            <div className="w-16 h-16 rounded-full border border-rose-400/75 flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_10px_#f43f5e]" />
            </div>
            <div className="absolute bottom-4 px-2 py-0.5 rounded bg-slate-950/85 border border-cyan-500/40 text-[10px] font-mono-code text-cyan-300">
              ADS SCOPE 2.65x · LOCK READY
            </div>
          </div>

          {/* Quick Close Scope Pill at top-center (in addition to persistent Scope_Btn) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              useInputStore.getState().setScopeOpen(false);
              runtimeManager.dispatchButtonEvent('Scope_Btn', false);
            }}
            className="absolute top-12 left-1/2 -translate-x-1/2 pointer-events-auto px-3 py-1 rounded-full bg-purple-600/90 hover:bg-purple-500 border border-purple-300/70 text-[11px] font-bold text-white shadow-lg flex items-center gap-1.5"
          >
            <span>SCOPE OPEN (2.65x)</span>
            <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[10px]">Tap to Close ✕</span>
          </button>
        </div>
      )}

      {/* Play-Mode Weapon Mode Selector & Active Combat Status Strip */}
      {isPlaying && (activeScene.type === '3d' || activeScene.type === '2d') && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex items-center gap-1.5 flex-wrap justify-center px-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const nextMode = fireMode === 'toggle' ? 'hold' : 'toggle';
              useInputStore.getState().setFireMode(nextMode);
              runtimeManager.dispatchButtonEvent('Fire_Btn', false);
              showToast(
                nextMode === 'toggle'
                  ? 'Gun Mode: Click Fire button once to Auto-Fire, click again to Stop'
                  : 'Gun Mode: Hold-to-Fire (fires only while Fire button is pressed)'
              );
            }}
            className={`px-2.5 py-1 rounded-full border text-[10px] font-semibold shadow-md transition-colors flex items-center gap-1.5 ${
              fireMode === 'toggle'
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 hover:bg-amber-500/30'
                : 'bg-rose-500/20 border-rose-400/60 text-rose-200 hover:bg-rose-500/30'
            }`}
            title="Switch between Click-Toggle Auto-Fire Gun and Hold-to-Fire Gun"
          >
            <span>
              {fireMode === 'toggle'
                ? '🔫 Rifle: Click Auto-Fire (ON/OFF)'
                : '⚡ SMG: Hold-to-Fire (Press & Hold)'}
            </span>
            <span className="px-1 rounded bg-black/45 text-[9px] text-slate-200">Switch Gun</span>
          </button>

          {autoRunActive && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-600/30 border border-emerald-400/60 text-[10px] font-bold text-emerald-200">
              RUN: ON
            </span>
          )}
          {(autoFireActive || holdFireActive) && (
            <span className="px-2 py-0.5 rounded-full bg-rose-600/35 border border-rose-400/70 text-[10px] font-bold text-rose-200">
              FIRING ●
            </span>
          )}
          {skillActiveUntil > Date.now() && (
            <span className="px-2 py-0.5 rounded-full bg-cyan-600/35 border border-cyan-400/70 text-[10px] font-bold text-cyan-200">
              ⚡ SKILL ACTIVE
            </span>
          )}
        </div>
      )}

      {hudObjects.map((obj) => {
        const layout = obj.hudLayout![layoutKey];
        const isSelected = selectedObjectId === obj.id;
        const lowerObjName = obj.name.toLowerCase();
        const isScopeBtn = obj.type === 'button_scope' || lowerObjName.includes('scope');
        const isRunBtn = obj.type === 'button_run' || lowerObjName === 'run_btn';
        const isFireBtn =
          obj.type === 'button_fire' ||
          lowerObjName.includes('fire') ||
          lowerObjName.includes('shoot');
        const isSkillBtn =
          obj.type === 'button_skill' ||
          obj.type === 'button_custom' ||
          lowerObjName.includes('skill');
        const isRecordBtn = obj.type === 'button_record';
        const isLiveBtn = obj.type === 'button_live';
        const isSkillActive = isSkillBtn && skillActiveUntil > Date.now();
        const isPressed =
          Boolean(activeButtons[obj.name]) ||
          (isScopeBtn && scopeOpen) ||
          (isRunBtn && autoRunActive) ||
          (isFireBtn && (autoFireActive || holdFireActive)) ||
          isSkillActive;
        const customImage = obj.hudLayout?.textureUrl;
        const baseColor = obj.material.color || '#3B82F6';

        return (
          <div
            key={obj.id}
            ref={(el) => {
              if (el) {
                hudWrapperRefs.current.set(obj.id, el);
              } else {
                hudWrapperRefs.current.delete(obj.id);
              }
            }}
            style={{
              left: `${layout.xPct}%`,
              top: `${layout.yPct}%`,
              transform: `translate3d(0px, 0px, 0) translate(-50%, -50%) rotate(${layout.rotation}deg)`,
            }}
            className="absolute z-20 pointer-events-auto flex items-center gap-2"
          >
            {obj.type === 'joystick' ? (
              <JoystickWidget
                obj={obj}
                size={layout.sizePx}
                opacity={layout.opacity}
                isPlaying={isPlaying}
                isSelected={isSelected}
                onSelect={() => useSceneStore.getState().selectObject(obj.id)}
                onCustomize={() => setButtonCustomizeObjId(obj.id)}
                onDragPosition={(cx, cy) =>
                  moveHudControl(obj.id, obj.name, cx, cy, layout.xPct, layout.yPct, layout.rotation)
                }
                onDragEnd={() => commitHudDrag(obj.id)}
              />
            ) : obj.type === 'fps_counter' ? (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  useSceneStore.getState().selectObject(obj.id);
                  activeDragPointerIdRef.current = e.pointerId;
                  widgetDragOriginRef.current = { x: e.clientX, y: e.clientY };
                  try {
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
                onPointerMove={(e) => {
                  if (!isPlaying && activeDragPointerIdRef.current === e.pointerId) {
                    const origin = widgetDragOriginRef.current;
                    if (origin && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) <= 4) {
                      return;
                    }
                    widgetDragOriginRef.current = null;
                    moveHudControl(
                      obj.id,
                      obj.name,
                      e.clientX,
                      e.clientY,
                      layout.xPct,
                      layout.yPct,
                      layout.rotation
                    );
                  }
                }}
                onPointerUp={() => commitHudDrag(obj.id)}
                onPointerCancel={() => commitHudDrag(obj.id)}
                style={{ opacity: layout.opacity }}
                className={`px-2.5 py-1.5 rounded-lg bg-[#0D1119]/92 border text-[11px] font-mono-code select-none touch-none cursor-grab active:cursor-grabbing flex items-center gap-1.5 ${
                  isSelected && !isPlaying ? 'border-amber-400' : 'border-emerald-500/40'
                }`}
              >
                <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <FpsHudReadout isPlaying={isPlaying} />
              </div>
            ) : obj.type === 'ad_widget' ? (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  useSceneStore.getState().selectObject(obj.id);
                  movedRef.current = false;
                  activeDragPointerIdRef.current = e.pointerId;
                  widgetDragOriginRef.current = { x: e.clientX, y: e.clientY };
                  try {
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  if (!isPlaying) {
                    clearButtonLongPress();
                    longPressTimerRef.current = window.setTimeout(() => {
                      if (!movedRef.current) {
                        useSceneStore.getState().selectObject(obj.id);
                        useRuntimeStore.getState().openScriptEditor();
                        showToast(`Opened FireScript for "${obj.name}".`);
                      }
                    }, 450);
                  }
                }}
                onPointerMove={(e) => {
                  if (!isPlaying && activeDragPointerIdRef.current === e.pointerId) {
                    const origin = widgetDragOriginRef.current;
                    if (!movedRef.current && origin) {
                      if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) <= 6) {
                        return;
                      }
                    }
                    movedRef.current = true;
                    clearButtonLongPress();
                    moveHudControl(
                      obj.id,
                      obj.name,
                      e.clientX,
                      e.clientY,
                      layout.xPct,
                      layout.yPct,
                      layout.rotation
                    );
                  }
                }}
                onPointerUp={() => {
                  clearButtonLongPress();
                  commitHudDrag(obj.id);
                  if (isPlaying && !movedRef.current) {
                    const cfg = obj.adConfig || {
                      adName: obj.name,
                      format: 'banner' as const,
                      setupMode: 'in_app' as const,
                      linkUrl: 'https://darkcreate.studio',
                    };
                    if (isAdBlockedByAdmin(cfg, blockedAdRules)) {
                      showToast(`Ad "${cfg.adName}" blocked by Admin Ads API policy.`);
                      return;
                    }
                    if (!isAdChannelAllowed(cfg.format, adPlaybackPolicy)) {
                      showToast(`Ad channel (${cfg.format}) disabled by On PlayAds script.`);
                      return;
                    }
                    usePlatformStore.getState().recordAdEvent({
                      eventType: 'click',
                      adId20: cfg.adId20,
                      adName: cfg.adName || obj.name,
                      creatorEmail: cfg.creatorEmail,
                      userAppId: cfg.userAppId,
                      projectId: cfg.projectId,
                      format: cfg.format,
                      source: 'in_app_widget',
                      isAdsCode: cfg.setupMode === 'code',
                    });
                    setActiveAdPreview(cfg);
                    runtimeManager.dispatchClickEvent(obj.id);
                  }
                }}
                onPointerCancel={() => {
                  clearButtonLongPress();
                  commitHudDrag(obj.id);
                }}
                style={{
                  minWidth: Math.max(150, Math.min(340, layout.sizePx)),
                  opacity: layout.opacity,
                }}
                className={`relative rounded-xl bg-[#0F141F]/95 border px-3 py-2 shadow-xl select-none touch-none flex items-center gap-2.5 ${
                  isSelected && !isPlaying
                    ? 'border-amber-400 ring-2 ring-amber-400/30 cursor-grab active:cursor-grabbing'
                    : isPlaying
                    ? 'border-emerald-500/50 cursor-pointer hover:border-emerald-400'
                    : 'border-emerald-500/35 cursor-grab active:cursor-grabbing'
                }`}
              >
                {obj.adConfig?.mediaUrl || obj.adConfig?.videoUrl ? (
                  <AutoCroppedAdMedia
                    format={obj.adConfig.format}
                    photoUrl={obj.adConfig.mediaUrl}
                    videoUrl={obj.adConfig.videoUrl}
                    title={obj.name}
                    compact
                    className="w-10 h-8 pointer-events-none shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 shrink-0 pointer-events-none">
                    <Megaphone className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1 text-left pointer-events-none">
                  <div className="text-[9px] uppercase tracking-wider font-semibold text-emerald-300">
                    {formatAdLabel(obj.adConfig?.format)} ·{' '}
                    {obj.adConfig?.setupMode === 'in_app'
                      ? 'IN-APP AD'
                      : obj.adConfig?.setupMode === 'admob'
                      ? 'ADMOB'
                      : 'CODE'}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">
                    {obj.textContent || obj.adConfig?.adName || obj.name}
                  </div>
                </div>
                {!isPlaying && isSelected && (
                  <button
                    type="button"
                    title="Configure Ad"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      useSceneStore.getState().selectObject(obj.id);
                      setAdBuilderOpen(true);
                    }}
                    className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-[10px] font-medium text-amber-200"
                  >
                    Edit
                  </button>
                )}
              </div>
            ) : obj.type === 'logic_node' ? (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  useSceneStore.getState().selectObject(obj.id);
                  activeDragPointerIdRef.current = e.pointerId;
                  widgetDragOriginRef.current = { x: e.clientX, y: e.clientY };
                  try {
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
                onPointerMove={(e) => {
                  if (!isPlaying && activeDragPointerIdRef.current === e.pointerId) {
                    const origin = widgetDragOriginRef.current;
                    if (origin && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) <= 4) {
                      return;
                    }
                    widgetDragOriginRef.current = null;
                    moveHudControl(
                      obj.id,
                      obj.name,
                      e.clientX,
                      e.clientY,
                      layout.xPct,
                      layout.yPct,
                      layout.rotation
                    );
                  }
                }}
                onPointerUp={() => commitHudDrag(obj.id)}
                onPointerCancel={() => commitHudDrag(obj.id)}
                className={`px-2.5 py-1.5 rounded-lg bg-[#141926]/85 border text-[11px] text-indigo-200 select-none touch-none cursor-grab active:cursor-grabbing flex items-center gap-1.5 ${
                  isSelected && !isPlaying ? 'border-amber-400' : 'border-indigo-500/40'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                <span>{obj.name}</span>
              </div>
            ) : obj.nodeClass &&
              obj.nodeClass !== 'VirtualJoystick' &&
              obj.nodeClass !== 'Button' &&
              obj.nodeClass !== 'BaseButton' &&
              obj.nodeClass !== 'TextureButton' &&
              obj.nodeClass !== 'TouchScreenButton' &&
              obj.type === 'hud_element' ? (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  useSceneStore.getState().selectObject(obj.id);
                  activeDragPointerIdRef.current = e.pointerId;
                  widgetDragOriginRef.current = { x: e.clientX, y: e.clientY };
                  try {
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
                onPointerMove={(e) => {
                  if (!isPlaying && activeDragPointerIdRef.current === e.pointerId) {
                    const origin = widgetDragOriginRef.current;
                    if (origin && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) <= 4) {
                      return;
                    }
                    widgetDragOriginRef.current = null;
                    moveHudControl(
                      obj.id,
                      obj.name,
                      e.clientX,
                      e.clientY,
                      layout.xPct,
                      layout.yPct,
                      layout.rotation
                    );
                  }
                }}
                onPointerUp={() => commitHudDrag(obj.id)}
                onPointerCancel={() => commitHudDrag(obj.id)}
                style={{
                  minWidth: Math.max(120, Math.min(260, layout.sizePx)),
                  opacity: layout.opacity,
                }}
                className={`rounded-xl bg-[#0F1523]/95 border p-2.5 shadow-xl select-none touch-none ${
                  isSelected && !isPlaying
                    ? 'border-amber-400 ring-2 ring-amber-400/25 cursor-grab active:cursor-grabbing'
                    : 'border-cyan-500/40 cursor-grab active:cursor-grabbing'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[10px] font-bold text-cyan-300 font-mono truncate">
                    {obj.nodeClass}
                  </span>
                  <span className="text-[10px] text-slate-300 truncate">{obj.name}</span>
                </div>

                {/* Slider / ScrollBar / ProgressBar / Range */}
                {(obj.nodeClass.includes('Slider') ||
                  obj.nodeClass.includes('ScrollBar') ||
                  obj.nodeClass.includes('ProgressBar') ||
                  obj.nodeClass === 'Range') && (
                  <div className="space-y-1">
                    <input
                      type="range"
                      min={obj.nodeConfig?.minValue ?? 0}
                      max={obj.nodeConfig?.maxValue ?? 100}
                      value={obj.nodeConfig?.value ?? 60}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value);
                        updateObject(obj.id, {
                          nodeConfig: {
                            ...(obj.nodeConfig || {
                              nodeClass: obj.nodeClass || 'Range',
                              parentClass: 'Control',
                              domain: 'ui_control',
                              categoryPath: ['Node', 'CanvasItem', 'Control', 'Range'],
                              description: '',
                            }),
                            value: nextVal,
                          },
                        });
                      }}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                    <div className="flex justify-between text-[9px] font-mono text-slate-400">
                      <span>{obj.nodeConfig?.minValue ?? 0}</span>
                      <span className="text-cyan-300 font-bold">
                        {obj.nodeConfig?.value ?? 60}%
                      </span>
                      <span>{obj.nodeConfig?.maxValue ?? 100}</span>
                    </div>
                  </div>
                )}

                {/* SpinBox */}
                {obj.nodeClass === 'SpinBox' && (
                  <input
                    type="number"
                    value={obj.nodeConfig?.value ?? 50}
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      updateObject(obj.id, {
                        nodeConfig: {
                          ...(obj.nodeConfig || {
                            nodeClass: 'SpinBox',
                            parentClass: 'Range',
                            domain: 'ui_control',
                            categoryPath: ['Node', 'CanvasItem', 'Control', 'Range', 'SpinBox'],
                            description: '',
                          }),
                          value: Number(e.target.value),
                        },
                      });
                    }}
                    className="w-full px-2 py-1 rounded bg-[#090D16] border border-[#26324B] text-xs text-white font-mono"
                  />
                )}

                {/* CheckButton / CheckBox */}
                {(obj.nodeClass === 'CheckButton' || obj.nodeClass === 'CheckBox') && (
                  <label
                    onPointerDown={(e) => e.stopPropagation()}
                    className="flex items-center justify-between gap-2 text-xs text-white cursor-pointer"
                  >
                    <span>{obj.textContent || obj.name}</span>
                    <input
                      type="checkbox"
                      checked={obj.nodeConfig?.checked ?? true}
                      onChange={(e) => {
                        updateObject(obj.id, {
                          nodeConfig: {
                            ...(obj.nodeConfig || {
                              nodeClass: obj.nodeClass || 'CheckBox',
                              parentClass: 'Button',
                              domain: 'ui_control',
                              categoryPath: ['Node', 'CanvasItem', 'Control', 'BaseButton', 'Button'],
                              description: '',
                            }),
                            checked: e.target.checked,
                          },
                        });
                      }}
                      className="w-4 h-4 accent-emerald-400"
                    />
                  </label>
                )}

                {/* ColorPicker / ColorPickerButton */}
                {(obj.nodeClass === 'ColorPicker' || obj.nodeClass === 'ColorPickerButton') && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="flex items-center justify-between gap-2"
                  >
                    <input
                      type="color"
                      value={obj.material.color || '#EC4899'}
                      onChange={(e) =>
                        useSceneStore
                          .getState()
                          .updateObjectMaterial(obj.id, { color: e.target.value })
                      }
                      className="w-8 h-6 rounded cursor-pointer bg-transparent"
                    />
                    <span className="text-[10px] font-mono text-slate-300">
                      {obj.material.color}
                    </span>
                  </div>
                )}

                {/* LineEdit / TextEdit / CodeEdit */}
                {(obj.nodeClass === 'LineEdit' ||
                  obj.nodeClass === 'TextEdit' ||
                  obj.nodeClass === 'CodeEdit') && (
                  <input
                    type="text"
                    value={obj.textContent || ''}
                    placeholder={obj.nodeConfig?.placeholderText || obj.nodeClass}
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) => updateObject(obj.id, { textContent: e.target.value })}
                    className="w-full px-2 py-1 rounded bg-[#090C14] border border-[#25314B] text-[11px] font-mono text-emerald-200"
                  />
                )}

                {/* HInspector / VInspector / Inspector */}
                {(obj.nodeClass === 'HInspector' ||
                  obj.nodeClass === 'VInspector' ||
                  obj.nodeClass === 'Inspector') && (
                  <div
                    className={`gap-1.5 text-[10px] font-mono text-cyan-200 ${
                      obj.nodeClass === 'HInspector' ? 'flex items-center' : 'flex flex-col'
                    }`}
                  >
                    <span className="px-1.5 py-0.5 rounded bg-[#090D16] border border-[#22304A]">
                      X:{obj.position.x.toFixed(0)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#090D16] border border-[#22304A]">
                      Y:{obj.position.y.toFixed(0)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#090D16] border border-[#22304A]">
                      Z:{obj.zIndex}
                    </span>
                  </div>
                )}

                {/* Window / AcceptDialog / ConfirmationDialog / FileDialog / Popup */}
                {(obj.nodeClass === 'Window' ||
                  obj.nodeClass.includes('Dialog') ||
                  obj.nodeClass.startsWith('Popup')) && (
                  <div className="space-y-1.5 text-[11px]">
                    <div className="text-slate-300">
                      {obj.nodeConfig?.dialogText || obj.textContent || `${obj.nodeClass} Ready`}
                    </div>
                    <div className="flex items-center justify-end gap-1">
                      <span className="px-2 py-0.5 rounded bg-blue-600 text-[10px] font-semibold text-white">
                        OK
                      </span>
                      {obj.nodeClass === 'ConfirmationDialog' && (
                        <span className="px-2 py-0.5 rounded bg-slate-700 text-[10px] text-slate-200">
                          Cancel
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="relative flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    useSceneStore.getState().selectObject(obj.id);
                    movedRef.current = false;
                    activeDragPointerIdRef.current = e.pointerId;
                    buttonDragOriginRef.current = { x: e.clientX, y: e.clientY };
                    try {
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    if (isPlaying) {
                      const inStore = useInputStore.getState();
                      if (isScopeBtn) {
                        const nextScope = !inStore.scopeOpen;
                        inStore.setScopeOpen(nextScope);
                        runtimeManager.dispatchButtonEvent(obj.name, nextScope, obj.id);
                        runtimeManager.dispatchClickEvent(obj.id);
                      } else if (isRunBtn) {
                        const nextRun = !inStore.autoRunActive;
                        inStore.setAutoRunActive(nextRun);
                        runtimeManager.dispatchButtonEvent(obj.name, nextRun, obj.id);
                        runtimeManager.dispatchClickEvent(obj.id);
                      } else if (isFireBtn) {
                        if (inStore.fireMode === 'hold') {
                          firePressDownTimeRef.current = performance.now();
                          inStore.setHoldFireActive(true);
                          inStore.setAutoFireActive(false);
                          runtimeManager.dispatchButtonEvent(obj.name, true, obj.id);
                        } else {
                          if (inStore.autoFireActive) {
                            firePressDownTimeRef.current = 0;
                            inStore.setAutoFireActive(false);
                            inStore.setHoldFireActive(false);
                            runtimeManager.dispatchButtonEvent(obj.name, false, obj.id);
                          } else {
                            firePressDownTimeRef.current = performance.now();
                            inStore.setAutoFireActive(true);
                            inStore.setHoldFireActive(true);
                            runtimeManager.dispatchButtonEvent(obj.name, true, obj.id);
                          }
                        }
                        runtimeManager.dispatchClickEvent(obj.id);
                      } else {
                        runtimeManager.dispatchButtonEvent(obj.name, true, obj.id);
                        runtimeManager.dispatchClickEvent(obj.id);
                        if (isRecordBtn) {
                          toggleScreenRecording();
                        } else if (isLiveBtn) {
                          setLiveStreamModalObjId(obj.id);
                        }
                      }
                    } else {
                      clearButtonLongPress();
                      longPressTimerRef.current = window.setTimeout(() => {
                        if (!movedRef.current) {
                          setButtonCustomizeObjId(obj.id);
                        }
                      }, 480);
                    }
                  }}
                  onPointerMove={(e) => {
                    if (!isPlaying && activeDragPointerIdRef.current === e.pointerId) {
                      const origin = buttonDragOriginRef.current;
                      if (!movedRef.current && origin) {
                        if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) <= 4) {
                          return;
                        }
                      }
                      movedRef.current = true;
                      clearButtonLongPress();
                      moveHudControl(
                        obj.id,
                        obj.name,
                        e.clientX,
                        e.clientY,
                        layout.xPct,
                        layout.yPct,
                        layout.rotation
                      );
                    }
                  }}
                  onPointerUp={() => {
                    clearButtonLongPress();
                    commitHudDrag(obj.id);
                    if (isPlaying) {
                      if (isScopeBtn || isRunBtn) {
                        // Toggle buttons stay active until clicked again
                        return;
                      }
                      if (isFireBtn) {
                        const inStore = useInputStore.getState();
                        inStore.setHoldFireActive(false);
                        const heldMs =
                          firePressDownTimeRef.current > 0
                            ? performance.now() - firePressDownTimeRef.current
                            : 0;
                        firePressDownTimeRef.current = 0;
                        if (inStore.fireMode === 'hold' || heldMs >= 260) {
                          inStore.setAutoFireActive(false);
                          runtimeManager.dispatchButtonEvent(obj.name, false, obj.id);
                        }
                        return;
                      }
                      runtimeManager.dispatchButtonEvent(obj.name, false, obj.id);
                    }
                  }}
                  onPointerCancel={() => {
                    clearButtonLongPress();
                    commitHudDrag(obj.id);
                    if (isPlaying) {
                      if (isScopeBtn || isRunBtn) return;
                      if (isFireBtn) {
                        const inStore = useInputStore.getState();
                        inStore.setHoldFireActive(false);
                        if (inStore.fireMode === 'hold') {
                          inStore.setAutoFireActive(false);
                          runtimeManager.dispatchButtonEvent(obj.name, false, obj.id);
                        }
                        return;
                      }
                      runtimeManager.dispatchButtonEvent(obj.name, false, obj.id);
                    }
                  }}
                  style={{
                    width: layout.sizePx,
                    height: layout.sizePx,
                    opacity: layout.opacity,
                    backgroundColor: customImage
                      ? 'transparent'
                      : isPressed || (isRecordBtn && isRecording) || (isLiveBtn && isStreaming)
                      ? baseColor
                      : `${baseColor}38`,
                    borderColor:
                      isSelected && !isPlaying
                        ? '#FBBF24'
                        : isPressed && isPlaying
                        ? '#FFFFFF'
                        : `${baseColor}CC`,
                    boxShadow:
                      isPressed && isPlaying ? `0 0 18px ${baseColor}` : undefined,
                    backgroundImage: customImage ? `url(${customImage})` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                  className="relative rounded-full border-2 flex flex-col items-center justify-center touch-none select-none transition-transform active:scale-95"
                >
                  {!customImage && (
                    <span className="text-[10px] font-bold tracking-wide text-white drop-shadow flex flex-col items-center leading-tight">
                      <span className="flex items-center gap-1">
                        {isRecordBtn && isRecording ? (
                          <Square className="w-3.5 h-3.5 fill-current" />
                        ) : isLiveBtn ? (
                          <Radio className="w-3.5 h-3.5" />
                        ) : null}
                        <span>
                          {isRecordBtn && isRecording ? (
                            <RecordButtonDurationLabel />
                          ) : isLiveBtn && isStreaming ? (
                            'LIVE'
                          ) : isScopeBtn && isPlaying && scopeOpen ? (
                            'SCOPE ON'
                          ) : isRunBtn && isPlaying && autoRunActive ? (
                            'RUN ON'
                          ) : isFireBtn && isPlaying && (autoFireActive || holdFireActive) ? (
                            'FIRING'
                          ) : isSkillActive ? (
                            'SKILL ON'
                          ) : (
                            obj.hudLayout?.label || obj.name.slice(0, 5)
                          )}
                        </span>
                      </span>
                      {isPlaying && (isScopeBtn || isRunBtn || isFireBtn) && (
                        <span className="text-[8px] font-semibold text-white/85">
                          {isScopeBtn
                            ? scopeOpen
                              ? 'TAP CLOSE'
                              : 'ZOOM'
                            : isRunBtn
                            ? autoRunActive
                              ? 'TAP STOP'
                              : 'SPRINT'
                            : autoFireActive || holdFireActive
                            ? 'TAP STOP'
                            : fireMode === 'hold'
                            ? 'HOLD'
                            : 'SHOOT'}
                        </span>
                      )}
                    </span>
                  )}

                  {!isPlaying && (
                    <span className="absolute -bottom-5 text-[10px] font-medium text-slate-300 whitespace-nowrap bg-slate-950/90 px-1.5 py-0.5 rounded">
                      {obj.name}
                    </span>
                  )}
                </button>

                {/* Edit-mode 3-dot customize trigger */}
                {!isPlaying && isSelected && (
                  <button
                    type="button"
                    title="Customize Image or Color"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setButtonCustomizeObjId(obj.id);
                    }}
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#111723] border border-amber-400/70 text-amber-300 flex items-center justify-center shadow"
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                  </button>
                )}

                {/* Adjacent Round Quick Control Button beside Record_Btn for Mic & Facecam */}
                {isRecordBtn && isPlaying && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRoundControlsOpen((v) => !v);
                      }}
                      title="Mic & Facecam Controls"
                      className="w-10 h-10 rounded-full bg-[#111723]/90 border border-cyan-400/60 text-cyan-200 flex items-center justify-center shadow-lg hover:bg-[#192234]"
                    >
                      <Camera className="w-4 h-4" />
                    </button>

                    {(roundControlsOpen || isRecording) && (
                      <div className="flex items-center gap-1.5 p-1 rounded-full bg-[#0D111A]/90 border border-[#2B354D] shadow-xl">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = !micEnabled;
                            setMicEnabled(next);
                            showToast(`Microphone ${next ? 'ON' : 'OFF'}`);
                          }}
                          title={micEnabled ? 'Mute Mic' : 'Enable Mic'}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                            micEnabled
                              ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/50'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                          }`}
                        >
                          {micEnabled ? (
                            <Mic className="w-3.5 h-3.5" />
                          ) : (
                            <MicOff className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = !facecamEnabled;
                            setFacecamEnabled(next);
                            showToast(`Facecam ${next ? 'ON' : 'OFF'}`);
                          }}
                          title={facecamEnabled ? 'Turn Facecam Off' : 'Turn Facecam On'}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                            facecamEnabled
                              ? 'bg-cyan-600/30 text-cyan-200 border border-cyan-500/50'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                          }`}
                        >
                          {facecamEnabled ? (
                            <Camera className="w-3.5 h-3.5" />
                          ) : (
                            <CameraOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Interactive Corner & Edge Resize Grips for Selected HUD / UI Control / Button / Joystick */}
            {!isPlaying && isSelected && (
              <div className="absolute -inset-2 border border-dashed border-amber-400/90 rounded-xl pointer-events-none">
                {(
                  [
                    { id: 'nw', pos: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                    { id: 'n', pos: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                    { id: 'ne', pos: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                    { id: 'e', pos: 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize' },
                    { id: 'se', pos: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                    { id: 's', pos: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                    { id: 'sw', pos: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                    { id: 'w', pos: 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize' },
                  ] as const
                ).map((grip) => (
                  <div
                    key={grip.id}
                    title={`Drag to resize ${obj.name} (${layout.sizePx}px)`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      clearButtonLongPress();
                      hudResizeSessionRef.current = {
                        id: obj.id,
                        name: obj.name,
                        handle: grip.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origSizePx: layout.sizePx || 72,
                      };
                      try {
                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      } catch {
                        // ignore
                      }
                    }}
                    onPointerMove={(e) => {
                      const rs = hudResizeSessionRef.current;
                      if (!rs || rs.id !== obj.id) return;
                      e.stopPropagation();
                      const dx = e.clientX - rs.startX;
                      const dy = e.clientY - rs.startY;
                      let delta = 0;
                      if (rs.handle.includes('e')) delta += dx * 1.4;
                      if (rs.handle.includes('w')) delta -= dx * 1.4;
                      if (rs.handle.includes('s')) delta += dy * 1.4;
                      if (rs.handle.includes('n')) delta -= dy * 1.4;
                      const maxLimit = obj.type === 'ad_widget' || obj.type === 'hud_element' ? 360 : 240;
                      const minLimit = 36;
                      const nextSize = Math.round(
                        Math.max(minLimit, Math.min(maxLimit, rs.origSizePx + delta))
                      );
                      updateHudOrientationLayout(obj.id, layoutKey, {
                        sizePx: nextSize,
                      });
                      if (coordBadgeRef.current) {
                        coordBadgeRef.current.style.display = 'block';
                        coordBadgeRef.current.textContent = `${rs.name} · Size ${nextSize}px`;
                      }
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      hudResizeSessionRef.current = null;
                      if (coordBadgeRef.current) {
                        coordBadgeRef.current.style.display = 'none';
                      }
                    }}
                    onPointerCancel={(e) => {
                      e.stopPropagation();
                      hudResizeSessionRef.current = null;
                      if (coordBadgeRef.current) {
                        coordBadgeRef.current.style.display = 'none';
                      }
                    }}
                    className={`absolute ${grip.pos} w-3 h-3 bg-amber-400 border border-white rounded-sm shadow pointer-events-auto`}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const HudOverlay = React.memo(HudOverlayBase);

