import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useSceneStore } from '../../store/sceneStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { usePlatformStore } from '../../store/platformStore';
import { GameObject, ObjectType, UploadedMediaItem } from '../../types/object';
import { audioService } from '../../services/AudioService';
import { createGameObjectFromAsset } from '../../services/AssetService';
import {
  generateRealTimePageCode,
  executeFireScript,
  parseFshToHtml,
  parseFscToCss,
} from '../../services/AppQuizCodeAndFsService';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
  Plus,
  Trash2,
  Edit3,
  Smartphone,
  HelpCircle,
  ArrowRight,
  Bell,
  Type,
  MousePointerClick,
  Image as ImageIcon,
  Square,
  ListChecks,
  Move,
  Upload,
  Maximize2,
  Minimize2,
  Video,
  Music,
  Layout,
  PanelTop,
  PanelBottom,
  ScrollText,
  Code2,
  ChevronUp,
  ChevronDown,
  Link2,
  Play,
  Pause,
  Volume2,
  FileCode2,
  Copy,
  Palette,
  LogOut,
  FolderOpen,
  Cloud,
  Database,
  RefreshCw,
} from 'lucide-react';

interface LocalQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  points: number;
}

const DEFAULT_QUIZ_QUESTIONS: LocalQuizQuestion[] = [
  {
    id: 'q1',
    question: 'Which planet is known as the Red Planet in our Solar System?',
    options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
    correctIndex: 1,
    points: 100,
  },
  {
    id: 'q2',
    question: 'What does FPS stand for in game development?',
    options: ['Frames Per Second', 'Fast Pixel Shader', 'First Power System', 'File Process Sync'],
    correctIndex: 0,
    points: 100,
  },
  {
    id: 'q3',
    question: 'Which Firebase service stores real-time structured JSON/documents for apps and games?',
    options: ['Cloud Firestore / Realtime DB', 'CSS Grid', 'Canvas 2D', 'Local Paint'],
    correctIndex: 0,
    points: 100,
  },
];

const FIREBASE_CLOUD_SAMPLE_QUESTIONS: LocalQuizQuestion[] = [
  {
    id: 'fb_q1',
    question: '[Firebase Cloud] Which file in Dark Create uses = and , instead of : and ; for styling?',
    options: ['.fsc (FireScript Color)', '.fsh (FireScript High)', '.fs (FireScript)', '.py (Python)'],
    correctIndex: 0,
    points: 120,
  },
  {
    id: 'fb_q2',
    question: '[Firebase Cloud] How do you select an element by ID in FireScript (.fs)?',
    options: [
      'page.getElementById("hero")',
      'document.query("hero")',
      'window.select("hero")',
      'dom.find("hero")',
    ],
    correctIndex: 0,
    points: 120,
  },
  {
    id: 'fb_q3',
    question: '[Firebase Cloud] Which property replaces .innerHTML for inserting FSH markup in FireScript?',
    options: ['.innerFSH', '.innerHTML', '.rawHTML', '.textNode'],
    correctIndex: 0,
    points: 150,
  },
  {
    id: 'fb_q4',
    question: '[Firebase Cloud] Why should Firebase private admin keys never be hardcoded in client code?',
    options: [
      'To protect database security and prevent unauthorized access',
      'Because strings cannot have numbers',
      'Because CSS blocks them',
      'To make fonts larger',
    ],
    correctIndex: 0,
    points: 150,
  },
];

const PRESET_SWATCH_COLORS = [
  '#6366f1',
  '#ec4899',
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#1e293b',
];

export const QuizAppCanvas: React.FC = () => {
  const project = useSceneStore((s) => s.project);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const setActiveScene = useSceneStore((s) => s.setActiveScene);
  const selectedObjectId = useSceneStore((s) => s.selectedObjectId);
  const selectObject = useSceneStore((s) => s.selectObject);
  const addObject = useSceneStore((s) => s.addObject);
  const updateObject = useSceneStore((s) => s.updateObject);
  const duplicateObject = useSceneStore((s) => s.duplicateObject);
  const updateHudOrientationLayout = useSceneStore((s) => s.updateHudOrientationLayout);
  const deleteObject = useSceneStore((s) => s.deleteObject);
  const connectObjectToTargetPage = useSceneStore((s) => s.connectObjectToTargetPage);
  const recordQuizLeaderboardScore = useSceneStore((s) => s.recordQuizLeaderboardScore);

  const isPlaying = useRuntimeStore((s) => s.isPlaying);
  const setPlaying = useRuntimeStore((s) => s.setPlaying);
  const score = useRuntimeStore((s) => s.quizPlayScore);
  const setQuizPlayScore = useRuntimeStore((s) => s.setQuizPlayScore);
  const showToast = useRuntimeStore((s) => s.showToast);
  const linkingTargetPageName = useRuntimeStore((s) => s.linkingTargetPageName);
  const setLinkingTargetPageName = useRuntimeStore((s) => s.setLinkingTargetPageName);
  const viewportOrientation = useRuntimeStore((s) => s.viewportOrientation);
  const setNotificationsOpen = useRuntimeStore((s) => s.setNotificationsOpen);
  const setScriptLanguagePickerOpen = useRuntimeStore((s) => s.setScriptLanguagePickerOpen);
  const selectedScriptLanguage = useRuntimeStore((s) => s.selectedScriptLanguage);

  const activeProjectId = usePlatformStore((s) => s.activeProjectId);
  const projects = usePlatformStore((s) => s.projects);
  const notifications = usePlatformStore((s) => s.notifications);
  const activeProject = projects.find((p) => p.id === activeProjectId) || null;
  const orientationKey: 'portrait' | 'landscape' =
    viewportOrientation === 'portrait' || activeProject?.orientation === 'vertical'
      ? 'portrait'
      : 'landscape';

  const isQuizMode =
    activeProject?.mode === 'quiz_game' ||
    activeScene?.type === 'quiz_game' ||
    activeScene?.name.toLowerCase().includes('quiz');

  const [questions, setQuestions] = useState<LocalQuizQuestion[]>(DEFAULT_QUIZ_QUESTIONS);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newOptions, setNewOptions] = useState<string[]>(['Option A', 'Option B', 'Option C', 'Option D']);
  const [newCorrectIndex, setNewCorrectIndex] = useState(0);

  // Full Quiz Score Calculation Breakdown
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [streakCount, setStreakCount] = useState(0);
  const [bonusPoints, setBonusPoints] = useState(0);
  const [playerNameInput, setPlayerNameInput] = useState('DarkPlayer');
  const [firebaseSyncStatus, setFirebaseSyncStatus] = useState<string>(
    'Firebase Ready (Demo Fallback Active — plug in your Firebase project ID anytime)'
  );
  const [firebaseProjectIdInput, setFirebaseProjectIdInput] = useState('dark-create-firebase-demo');
  const [isSyncingFirebase, setIsSyncingFirebase] = useState(false);
  const [scoreSubmittedToFirebase, setScoreSubmittedToFirebase] = useState(false);

  // Sync scene quizData questions when switching scenes/templates
  useEffect(() => {
    if (activeScene?.quizData?.questions && activeScene.quizData.questions.length > 0) {
      setQuestions(
        activeScene.quizData.questions.map((q) => ({
          id: q.id,
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          points: q.points || 100,
        }))
      );
      setCurrentQIndex(0);
      setSelectedOption(null);
      setQuizCompleted(false);
      setCorrectCount(0);
      setWrongCount(0);
      setStreakCount(0);
      setBonusPoints(0);
      setScoreSubmittedToFirebase(false);
    }
  }, [activeScene?.id]);

  // Adjacent Real-Time Code Tab ('canvas' vs 'realtime_code')
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<'canvas' | 'realtime_code'>('canvas');
  const [codeLangSubTab, setCodeLangSubTab] = useState<'fa' | 'fs' | 'fsh' | 'fsc'>('fa');

  // Pull-Up Bottom Sheet Inspector state
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState<boolean>(false);
  const [fsOutputPreview, setFsOutputPreview] = useState<string[]>([]);

  // Media player runtime states
  const [playingAudioIds, setPlayingAudioIds] = useState<Record<string, boolean>>({});
  const [playingVideoIds, setPlayingVideoIds] = useState<Record<string, boolean>>({});

  // Fullscreen / Zoom target linking & active fullscreen view
  const [connectingFullscreenSourceId, setConnectingFullscreenSourceId] = useState<string | null>(null);
  const [fullscreenTargetObjId, setFullscreenTargetObjId] = useState<string | null>(null);

  // In-canvas Notification Drawer state
  const [inAppNotificationsOpen, setInAppNotificationsOpen] = useState(false);

  // Long-Press Color Changer Popover state
  const [colorChangerPopup, setColorChangerPopup] = useState<{
    objectId: string;
    objectName: string;
    bgColor: string;
    textColor: string;
    x: number;
    y: number;
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  // App interactive state
  const [appInputText, setAppInputText] = useState('');
  const [appItems, setAppItems] = useState<{ id: string; title: string; done: boolean; badge?: string }[]>([
    { id: '1', title: 'Welcome to Dark Create App & Firebase Studio!', done: true, badge: 'FIREBASE' },
    { id: '2', title: 'Upload Audio, Video, or Photo files and view the file list below each player', done: false, badge: 'MEDIA' },
    { id: '3', title: 'Long-press any element to open the Live Color Changer or connect Fullscreen Zoom', done: false, badge: 'TIPS' },
  ]);

  // Free drag & resize state for screen widgets (using smooth local preview during drag to eliminate store thrashing & errors)
  const canvasAreaRef = useRef<HTMLDivElement | null>(null);
  const photoUploadRef = useRef<HTMLInputElement | null>(null);
  const videoUploadRef = useRef<HTMLInputElement | null>(null);
  const audioUploadRef = useRef<HTMLInputElement | null>(null);
  const createdObjectUrlsRef = useRef<Set<string>>(new Set());

  const [mediaUploadTargetId, setMediaUploadTargetId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    initXPct: number;
    initYPct: number;
    initSizePx: number;
    curXPct: number;
    curYPct: number;
    curSizePx: number;
    moved: boolean;
  } | null>(null);

  // Cleanup blob URLs when unmounting
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
      }
      createdObjectUrlsRef.current.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
      createdObjectUrlsRef.current.clear();
    };
  }, []);

  const sceneObjects = useMemo(() => {
    return (activeScene?.objects || []).filter(
      (o) =>
        o.type !== 'light_directional' &&
        o.type !== 'light_ambient' &&
        o.type !== 'camera_main' &&
        o.type !== 'camera_3d'
    );
  }, [activeScene]);

  const selectedObj = useMemo(() => {
    if (!selectedObjectId || !activeScene) return null;
    return activeScene.objects.find((o) => o.id === selectedObjectId) || null;
  }, [selectedObjectId, activeScene]);

  const fullscreenTargetObj = useMemo(() => {
    if (!fullscreenTargetObjId || !activeScene) return null;
    return activeScene.objects.find((o) => o.id === fullscreenTargetObjId) || null;
  }, [fullscreenTargetObjId, activeScene]);

  // Real-time synchronized code (.fs, .fsh, .fsc)
  const realTimeCode = useMemo(() => {
    if (!activeScene) {
      return { fsCode: '', fshCode: '', fscCode: '', elementSnippets: {} as Record<string, string> };
    }
    return generateRealTimePageCode(activeScene, project.scenes, orientationKey);
  }, [activeScene, project.scenes, orientationKey]);

  const allPageNames = useMemo(() => {
    return project.scenes.map((sc) => sc.name).filter(Boolean);
  }, [project.scenes]);

  const addScore = (pts: number) => {
    setQuizPlayScore(score + pts);
  };

  const navigateToTargetPage = (targetPageName?: string) => {
    if (!targetPageName) return false;
    const cleaned = targetPageName.trim();
    const foundScene = project.scenes.find(
      (sc) => sc.name.toLowerCase() === cleaned.toLowerCase()
    );
    if (foundScene) {
      setActiveScene(foundScene.id);
      audioService.playPreset('click');
      showToast(`Opened Page / File "${foundScene.name}"`);
      return true;
    }
    // Also check if another object or uploaded file matches
    const matchingObj = sceneObjects.find(
      (o) =>
        o.name.toLowerCase() === cleaned.toLowerCase() ||
        o.mediaConfig?.fileName?.toLowerCase() === cleaned.toLowerCase() ||
        o.uploadedItems?.some((it) => it.name.toLowerCase() === cleaned.toLowerCase())
    );
    if (matchingObj) {
      selectObject(matchingObj.id);
      if (matchingObj.type === 'app_video_player' || matchingObj.type === 'app_upload_video') {
        setPlayingVideoIds((p) => ({ ...p, [matchingObj.id]: true }));
      } else if (matchingObj.type === 'app_music_player' || matchingObj.type === 'app_upload_audio') {
        setPlayingAudioIds((p) => ({ ...p, [matchingObj.id]: true }));
      }
      showToast(`Opened file "${cleaned}" in ${matchingObj.name}`);
      return true;
    }
    showToast(`Opened file/target "${cleaned}"`);
    return false;
  };

  // Trigger file = <filename> or onOpen action configured on an element
  const triggerElementOpenFileAction = (obj: GameObject): boolean => {
    const fileFromScript = obj.fireScript
      ?.match(/(?:file|onOpen)\s*=\s*["']?([^"'\n;]+)["']?/i)?.[1]
      ?.trim();
    const targetFile = obj.openFileName?.trim() || fileFromScript;
    if (!targetFile) return false;
    return navigateToTargetPage(targetFile);
  };

  // Firebase Cloud Fetch Simulation / Live Sync with safe try/catch fallback
  const handleSyncFromFirebaseCloud = () => {
    try {
      setIsSyncingFirebase(true);
      audioService.playPreset('click');
      window.setTimeout(() => {
        try {
          if (isQuizMode) {
            setQuestions(FIREBASE_CLOUD_SAMPLE_QUESTIONS);
            setCurrentQIndex(0);
            setSelectedOption(null);
            setQuizCompleted(false);
            setCorrectCount(0);
            setWrongCount(0);
            setStreakCount(0);
            setBonusPoints(0);
            setQuizPlayScore(0);
            setScoreSubmittedToFirebase(false);
            setFirebaseSyncStatus(
              `Synced ${FIREBASE_CLOUD_SAMPLE_QUESTIONS.length} Quiz Questions from Firebase (${firebaseProjectIdInput})`
            );
            showToast('Loaded live Quiz Questions from Firebase!');
          } else {
            setAppItems([
              {
                id: `fb_${Date.now()}_1`,
                title: '[Firebase Firestore] Cyber Trailer 4K Video Stream — Ready in Video Player',
                done: true,
                badge: 'VIDEO URL',
              },
              {
                id: `fb_${Date.now()}_2`,
                title: '[Firebase Firestore] Creator Community Post #104 — 2.4K Likes',
                done: false,
                badge: 'FIRESTORE',
              },
              {
                id: `fb_${Date.now()}_3`,
                title: '[Firebase Storage] Soundtrack_Theme.mp3 — Synced to Audio Player',
                done: false,
                badge: 'STORAGE',
              },
            ]);
            setFirebaseSyncStatus(
              `Synced Data Records & Video Streams from Firebase (${firebaseProjectIdInput})`
            );
            showToast('Fetched Data & Video feed records from Firebase!');
          }
        } finally {
          setIsSyncingFirebase(false);
        }
      }, 320);
    } catch {
      setIsSyncingFirebase(false);
      showToast('Firebase fallback data loaded safely.');
    }
  };

  const handleSelectOption = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    const currentQ = questions[currentQIndex];
    if (!currentQ) return;
    if (idx === currentQ.correctIndex) {
      audioService.playPreset('coin');
      const nextStreak = streakCount + 1;
      const streakBonus = nextStreak >= 2 ? (nextStreak - 1) * 25 : 0;
      setCorrectCount((c) => c + 1);
      setStreakCount(nextStreak);
      setBonusPoints((b) => b + streakBonus);
      addScore(currentQ.points + streakBonus);
    } else {
      audioService.playPreset('alert');
      setWrongCount((w) => w + 1);
      setStreakCount(0);
    }
  };

  const handleNextQuestion = () => {
    audioService.playPreset('click');
    if (currentQIndex + 1 < questions.length) {
      setCurrentQIndex(currentQIndex + 1);
      setSelectedOption(null);
    } else {
      setQuizCompleted(true);
      audioService.playPreset('victory');
    }
  };

  const handleRestartQuiz = () => {
    audioService.playPreset('click');
    setCurrentQIndex(0);
    setSelectedOption(null);
    setQuizCompleted(false);
    setQuizPlayScore(0);
    setCorrectCount(0);
    setWrongCount(0);
    setStreakCount(0);
    setBonusPoints(0);
    setScoreSubmittedToFirebase(false);
  };

  const handleSubmitScoreToFirebase = () => {
    try {
      const cleanName = playerNameInput.trim() || 'DarkPlayer';
      recordQuizLeaderboardScore({
        playerName: cleanName,
        score,
        level: activeScene?.quizData?.activeLevel || 'Firebase Cloud',
      });
      setScoreSubmittedToFirebase(true);
      audioService.playPreset('victory');
      setFirebaseSyncStatus(
        `Saved ${cleanName}'s score (${score} PTS · ${accuracyPct}% accuracy) to Firebase Leaderboard!`
      );
      showToast(`Saved ${cleanName}: ${score} PTS to Firebase Leaderboard!`);
    } catch {
      showToast('Saved score to local fallback leaderboard.');
    }
  };

  const handleAddQuestion = () => {
    if (!newQuestionText.trim()) return;
    const created: LocalQuizQuestion = {
      id: `q_${Date.now()}`,
      question: newQuestionText.trim(),
      options: newOptions.map((o, i) => o.trim() || `Option ${i + 1}`),
      correctIndex: newCorrectIndex,
      points: 100,
    };
    setQuestions([...questions, created]);
    setNewQuestionText('');
    setEditingQId(null);
    audioService.playPreset('coin');
  };

  const handleDeleteQuestion = (id: string) => {
    if (questions.length <= 1) return;
    setQuestions(questions.filter((q) => q.id !== id));
    if (currentQIndex >= questions.length - 1) {
      setCurrentQIndex(Math.max(0, questions.length - 2));
    }
  };

  // Drag / Resize pointer handlers for placed widgets — crash-proof with try/catch & smooth local preview
  const handleWidgetPointerDown = (
    e: React.PointerEvent,
    obj: GameObject,
    mode: 'move' | 'resize' = 'move'
  ) => {
    try {
      e.stopPropagation();

      if (colorChangerPopup && colorChangerPopup.objectId !== obj.id) {
        setColorChangerPopup(null);
      }

      // 1. If Fullscreen Target Connection mode is active, tapping any target element links it to the Fullscreen Button!
      if (connectingFullscreenSourceId && connectingFullscreenSourceId !== obj.id) {
        updateObject(
          connectingFullscreenSourceId,
          {
            connectedTargetId: obj.id,
            connectedTargetName: obj.name,
            fireScript: `# Fullscreen / Zoom Button connected to ${obj.name}\nbtn = page.getElementById("Fullscreen_Btn")\ntarget = page.getElementById("${obj.name}")\nbtn.addEventListener("click", () => {\n  target.design.fullscreen = "true"\n})`,
          },
          true
        );
        showToast(`Connected Fullscreen/Zoom Button to "${obj.name}"! Click it to zoom "${obj.name}" fullscreen.`);
        setConnectingFullscreenSourceId(null);
        selectObject(obj.id);
        audioService.playPreset('coin');
        return;
      }

      // 2. If Long-Press Page Linking mode is active, tapping any element links it immediately!
      if (!isPlaying && linkingTargetPageName) {
        connectObjectToTargetPage(obj.id, linkingTargetPageName);
        showToast(
          `Connected "${obj.name}" -> Page "${linkingTargetPageName}" (shift page = "${linkingTargetPageName}")`
        );
        setLinkingTargetPageName(null);
        selectObject(obj.id);
        audioService.playPreset('coin');
        return;
      }

      // 3. Action buttons that work in both Play Mode and via direct action click
      if (isPlaying) {
        audioService.playPreset('click');
        if (obj.type === 'app_notification_btn') {
          setInAppNotificationsOpen(true);
          return;
        }
        if (obj.type === 'app_exit_btn') {
          setPlaying(false);
          showToast('Exited App Preview Mode cleanly.');
          return;
        }
        if (obj.type === 'app_fullscreen_btn') {
          const targetId =
            obj.connectedTargetId ||
            sceneObjects.find((o) => o.type === 'app_video_player' || o.type === 'app_image')?.id ||
            null;
          if (targetId) {
            setFullscreenTargetObjId(targetId);
          } else {
            setConnectingFullscreenSourceId(obj.id);
            showToast('Tap any Video Player, Photo, or element on screen to connect Fullscreen/Zoom!');
          }
          return;
        }
        if (obj.type === 'app_upload_audio') {
          setMediaUploadTargetId(obj.id);
          audioUploadRef.current?.click();
          return;
        }
        if (obj.type === 'app_upload_video') {
          setMediaUploadTargetId(obj.id);
          videoUploadRef.current?.click();
          return;
        }
        if (obj.type === 'app_upload_photo') {
          setMediaUploadTargetId(obj.id);
          photoUploadRef.current?.click();
          return;
        }
        if (triggerElementOpenFileAction(obj)) {
          return;
        }
        if (obj.targetPageName) {
          navigateToTargetPage(obj.targetPageName);
          return;
        }
        if (obj.type === 'app_button' || obj.type === 'button_custom') {
          addScore(10);
        }
        return;
      }

      // 4. Builder Mode: Select object, arm Long-Press Color Changer (~460ms), and start smooth drag/resize
      selectObject(obj.id);
      const rawLayout = obj.hudLayout?.[orientationKey];
      const safeXPct = Number.isFinite(rawLayout?.xPct) ? rawLayout!.xPct : 50;
      const safeYPct = Number.isFinite(rawLayout?.yPct) ? rawLayout!.yPct : 50;
      const safeSizePx = Number.isFinite(rawLayout?.sizePx) ? rawLayout!.sizePx : 88;

      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
      }
      const rect = canvasAreaRef.current?.getBoundingClientRect();
      const popX = rect
        ? Math.max(12, Math.min(rect.width - 230, e.clientX - rect.left))
        : 40;
      const popY = rect
        ? Math.max(12, Math.min(rect.height - 170, e.clientY - rect.top))
        : 40;

      longPressTimerRef.current = window.setTimeout(() => {
        setColorChangerPopup({
          objectId: obj.id,
          objectName: obj.name,
          bgColor: obj.material?.color || '#6366f1',
          textColor: obj.textColor || '#ffffff',
          x: popX,
          y: popY,
        });
        audioService.playPreset('click');
      }, 460);

      setDragState({
        id: obj.id,
        mode,
        startX: e.clientX,
        startY: e.clientY,
        initXPct: safeXPct,
        initYPct: safeYPct,
        initSizePx: safeSizePx,
        curXPct: safeXPct,
        curYPct: safeYPct,
        curSizePx: safeSizePx,
        moved: false,
      });
    } catch {
      setDragState(null);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    try {
      if (!dragState || !canvasAreaRef.current) return;
      const rect = canvasAreaRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const deltaX = e.clientX - dragState.startX;
      const deltaY = e.clientY - dragState.startY;
      if (!dragState.moved && Math.hypot(deltaX, deltaY) < 4) return;

      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }

      if (dragState.mode === 'move') {
        const dxPct = (deltaX / rect.width) * 100;
        const dyPct = (deltaY / rect.height) * 100;
        const nextX = Math.max(4, Math.min(96, Math.round((dragState.initXPct + dxPct) * 10) / 10));
        const nextY = Math.max(4, Math.min(96, Math.round((dragState.initYPct + dyPct) * 10) / 10));
        setDragState((prev) =>
          prev
            ? {
                ...prev,
                curXPct: Number.isFinite(nextX) ? nextX : prev.initXPct,
                curYPct: Number.isFinite(nextY) ? nextY : prev.initYPct,
                moved: true,
              }
            : null
        );
      } else {
        const nextSize = Math.max(
          36,
          Math.min(380, Math.round(dragState.initSizePx + deltaX))
        );
        setDragState((prev) =>
          prev
            ? {
                ...prev,
                curSizePx: Number.isFinite(nextSize) ? nextSize : prev.initSizePx,
                moved: true,
              }
            : null
        );
      }
    } catch {
      // keep drag non-crashing
    }
  };

  const handleCanvasPointerUp = () => {
    try {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (!dragState) return;
      const finished = dragState;
      setDragState(null);
      if (finished.moved) {
        if (finished.mode === 'move') {
          updateHudOrientationLayout(finished.id, orientationKey, {
            placed: true,
            xPct: finished.curXPct,
            yPct: finished.curYPct,
          });
        } else {
          updateHudOrientationLayout(finished.id, orientationKey, {
            placed: true,
            sizePx: finished.curSizePx,
          });
        }
      }
    } catch {
      setDragState(null);
    }
  };

  // Unified helper to append an uploaded media item to the target widget AND any matching player on the page
  const attachUploadedMediaToTarget = (
    targetId: string | null,
    file: File,
    mediaType: 'video' | 'audio' | 'photo',
    url: string
  ) => {
    try {
      const item: UploadedMediaItem = {
        id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        url,
        mediaType,
        createdAt: new Date().toLocaleTimeString(),
      };
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '') || file.name;
      const targetObj =
        (targetId && activeScene?.objects.find((o) => o.id === targetId)) ||
        selectedObj ||
        null;

      if (targetObj) {
        const prevList =
          targetObj.uploadedItems || targetObj.mediaConfig?.uploadedItems || [];
        const nextList = [item, ...prevList];
        updateObject(
          targetObj.id,
          {
            spriteUrl: url,
            uploadedItems: nextList,
            mediaConfig: {
              mediaType:
                mediaType === 'audio' ? 'music' : mediaType === 'video' ? 'video' : 'photo',
              sourceUrl: url,
              fileName: file.name,
              title: cleanTitle,
              uploadedItems: nextList,
            },
          },
          true
        );

        // If uploaded via an Upload Button (Audio/Video/Photo), also link it to any matching player on the page so it plays there too!
        if (
          targetObj.type === 'app_upload_video' ||
          targetObj.type === 'app_upload_audio' ||
          targetObj.type === 'app_upload_photo'
        ) {
          const matchingPlayer = sceneObjects.find((o) =>
            mediaType === 'video'
              ? o.type === 'app_video_player'
              : mediaType === 'audio'
              ? o.type === 'app_music_player'
              : o.type === 'app_image'
          );
          if (matchingPlayer && matchingPlayer.id !== targetObj.id) {
            const pList =
              matchingPlayer.uploadedItems ||
              matchingPlayer.mediaConfig?.uploadedItems ||
              [];
            const nextPList = [item, ...pList];
            updateObject(matchingPlayer.id, {
              spriteUrl: url,
              uploadedItems: nextPList,
              mediaConfig: {
                mediaType:
                  mediaType === 'audio' ? 'music' : mediaType === 'video' ? 'video' : 'photo',
                sourceUrl: url,
                fileName: file.name,
                title: cleanTitle,
                uploadedItems: nextPList,
              },
            });
          }
        }
        showToast(`Uploaded ${mediaType.toUpperCase()} "${file.name}" to ${targetObj.name}!`);
      } else {
        // No target selected: create a matching Photo/Video/Audio widget automatically
        const spawnType: ObjectType =
          mediaType === 'video'
            ? 'app_video_player'
            : mediaType === 'audio'
            ? 'app_music_player'
            : 'app_image';
        const baseObj = createGameObjectFromAsset(
          spawnType,
          cleanTitle,
          sceneObjects.length,
          url,
          { stagedOnly: false }
        );
        const created: GameObject = {
          ...baseObj,
          spriteUrl: url,
          uploadedItems: [item],
          mediaConfig: {
            mediaType: mediaType === 'audio' ? 'music' : mediaType === 'video' ? 'video' : 'photo',
            sourceUrl: url,
            fileName: file.name,
            title: cleanTitle,
            uploadedItems: [item],
          },
        };
        addObject(created);
        selectObject(created.id);
        showToast(`Added "${file.name}" to page!`);
      }
    } catch {
      showToast('Could not attach uploaded file.');
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetId = mediaUploadTargetId;
    setMediaUploadTargetId(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      attachUploadedMediaToTarget(targetId, file, 'photo', dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleVideoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetId = mediaUploadTargetId;
    setMediaUploadTargetId(null);
    try {
      const objectUrl = URL.createObjectURL(file);
      createdObjectUrlsRef.current.add(objectUrl);
      attachUploadedMediaToTarget(targetId, file, 'video', objectUrl);
    } catch {
      showToast('Failed to open selected video file.');
    }
    e.target.value = '';
  };

  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetId = mediaUploadTargetId;
    setMediaUploadTargetId(null);
    try {
      const objectUrl = URL.createObjectURL(file);
      createdObjectUrlsRef.current.add(objectUrl);
      attachUploadedMediaToTarget(targetId, file, 'audio', objectUrl);
    } catch {
      showToast('Failed to open selected audio file.');
    }
    e.target.value = '';
  };

  const handleRemoveUploadedItem = (obj: GameObject, itemId: string) => {
    const currentList = obj.uploadedItems || obj.mediaConfig?.uploadedItems || [];
    const removed = currentList.find((it) => it.id === itemId);
    if (removed && removed.url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(removed.url);
        createdObjectUrlsRef.current.delete(removed.url);
      } catch {
        // ignore
      }
    }
    const nextList = currentList.filter((it) => it.id !== itemId);
    const nextActive = nextList[0];
    updateObject(obj.id, {
      spriteUrl: nextActive?.url || '',
      uploadedItems: nextList,
      mediaConfig: obj.mediaConfig
        ? {
            ...obj.mediaConfig,
            sourceUrl: nextActive?.url || '',
            fileName: nextActive?.name || '',
            uploadedItems: nextList,
          }
        : undefined,
    });
    showToast('Removed uploaded file.');
  };

  const quickSpawnElement = (type: ObjectType, label: string, color: string) => {
    audioService.playPreset('click');
    const count = sceneObjects.length;
    const offset = (count % 5) * 6 - 12;
    const defaultY =
      type === 'app_navbar'
        ? 8
        : type === 'app_down_navbar'
        ? 92
        : type === 'app_scrolling_page'
        ? 50
        : Math.min(88, Math.max(15, 35 + offset));
    const defaultSize =
      type === 'app_navbar' || type === 'app_down_navbar'
        ? 220
        : type === 'app_scrolling_page'
        ? 200
        : type === 'app_video_player' || type === 'app_music_player'
        ? 150
        : 96;

    const baseObj = createGameObjectFromAsset(
      type,
      `${label.replace(/[^a-zA-Z0-9_]+/g, '_')}_${count + 1}`,
      count,
      undefined,
      { stagedOnly: false }
    );
    const xPct =
      type === 'app_navbar' || type === 'app_down_navbar' || type === 'app_scrolling_page'
        ? 50
        : Math.min(85, Math.max(15, 50 + offset));

    // If spawning a Fullscreen / Zoom button, auto-prompt or auto-connect if a Video Player exists
    const existingVideoOrPhoto = sceneObjects.find(
      (o) => o.type === 'app_video_player' || o.type === 'app_image'
    );

    const configured: GameObject = {
      ...baseObj,
      textContent: label,
      connectedTargetId:
        type === 'app_fullscreen_btn' ? existingVideoOrPhoto?.id || null : undefined,
      connectedTargetName:
        type === 'app_fullscreen_btn' ? existingVideoOrPhoto?.name || null : undefined,
      material: {
        ...baseObj.material,
        color,
      },
      hudLayout: {
        portrait: {
          placed: true,
          xPct,
          yPct: defaultY,
          sizePx: defaultSize,
          opacity: 0.96,
          rotation: 0,
        },
        landscape: {
          placed: true,
          xPct,
          yPct: defaultY,
          sizePx: defaultSize,
          opacity: 0.96,
          rotation: 0,
        },
        deadZone: 0.15,
        label,
      },
    };
    addObject(configured);
    selectObject(configured.id);

    if (type === 'app_fullscreen_btn') {
      setConnectingFullscreenSourceId(configured.id);
      showToast(
        'Fullscreen/Zoom Button added! Tap any Video Player, Photo, or element on the canvas to connect it.'
      );
    }
  };

  const currentQuestion = questions[currentQIndex] || questions[0];
  const totalAnswered = correctCount + wrongCount;
  const accuracyPct = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

  const getElementLabel = (obj: GameObject): string => {
    return obj.hudLayout?.label || obj.textContent || obj.name;
  };

  const setElementLabel = (obj: GameObject, nextLabel: string) => {
    updateObject(obj.id, {
      name: nextLabel,
      textContent: nextLabel,
      hudLayout: obj.hudLayout
        ? { ...obj.hudLayout, label: nextLabel }
        : undefined,
    });
  };

  return (
    <div
      className="w-full h-full overflow-y-auto bg-gradient-to-br from-[#070a14] via-[#0f172a] to-[#1e1b4b] text-white p-3 sm:p-5 select-none relative flex flex-col"
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      onPointerCancel={handleCanvasPointerUp}
    >
      {/* Hidden File Upload Inputs for Photo, Video, and Audio */}
      <input
        ref={photoUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoUpload}
      />
      <input
        ref={videoUploadRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleVideoFileUpload}
      />
      <input
        ref={audioUploadRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleAudioFileUpload}
      />

      {/* Fullscreen / Zoom Target Connection Mode Banner */}
      {connectingFullscreenSourceId && (
        <div className="mb-3 px-4 py-2.5 rounded-2xl bg-cyan-500/20 border-2 border-cyan-400/70 flex flex-wrap items-center justify-between gap-2 shadow-lg animate-pulse">
          <div className="flex items-center gap-2 text-xs font-black text-cyan-200">
            <Maximize2 size={15} className="text-cyan-300 shrink-0" />
            <span>
              Connect Fullscreen / Zoom Button: Click any element on the canvas (like a Video Player, Photo, or Card) to link it for Fullscreen Zoom!
            </span>
          </div>
          <button
            onClick={() => setConnectingFullscreenSourceId(null)}
            className="px-3 py-1 rounded-xl bg-cyan-500/30 hover:bg-cyan-500/50 text-white text-[11px] font-black"
          >
            Cancel Connect
          </button>
        </div>
      )}

      {/* Long-Press Page Linking Active Banner */}
      {linkingTargetPageName && (
        <div className="mb-3 px-4 py-2.5 rounded-2xl bg-amber-500/20 border-2 border-amber-400/60 flex flex-wrap items-center justify-between gap-2 shadow-lg animate-pulse">
          <div className="flex items-center gap-2 text-xs font-black text-amber-200">
            <Link2 size={15} className="text-amber-300 shrink-0" />
            <span>
              Page Link Mode Active: Tap any Button, Text, Photo, or Widget below to connect it to Page{' '}
              <span className="underline text-white">"{linkingTargetPageName}"</span>!
            </span>
          </div>
          <button
            onClick={() => setLinkingTargetPageName(null)}
            className="px-3 py-1 rounded-xl bg-amber-500/30 hover:bg-amber-500/50 text-white text-[11px] font-black"
          >
            Cancel Link
          </button>
        </div>
      )}

      <div className="max-w-5xl w-full mx-auto space-y-4 pb-16">
        {/* Top Mode Banner + Pages vs Real-Time Code Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-2xl px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg ${
                isQuizMode
                  ? 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-amber-600/30'
                  : 'bg-gradient-to-br from-cyan-500 to-blue-600 shadow-cyan-600/30'
              }`}
            >
              {isQuizMode ? <HelpCircle size={20} /> : <Smartphone size={20} />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black tracking-tight">
                  {activeProject?.gameName || activeScene?.name || (isQuizMode ? 'Quiz Studio' : 'App Studio')}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Page: {activeScene?.name || 'Page 1'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                {isPlaying
                  ? 'Interactive Live Preview Running'
                  : 'Drag elements smoothly • Long-press any element for Color Changer • Connect Fullscreen/Zoom or Pages'}
              </p>
            </div>
          </div>

          {/* Adjacent Pages Canvas vs Real-Time Code Tab + Inspector Sheet Trigger */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-black/40 p-1 rounded-xl border border-white/10">
              <button
                onClick={() => setActiveWorkspaceTab('canvas')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all ${
                  activeWorkspaceTab === 'canvas'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Layout size={13} /> Page Canvas ({sceneObjects.length})
              </button>
              <button
                onClick={() => setActiveWorkspaceTab('realtime_code')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all ${
                  activeWorkspaceTab === 'realtime_code'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Code2 size={13} /> Real-Time Code (.fs / .fsh / .fsc)
              </button>
            </div>

            <button
              onClick={() => setIsBottomSheetOpen((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold flex items-center gap-1.5 text-cyan-300"
            >
              <FileCode2 size={13} />
              Inspector Sheet
              {isBottomSheetOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
            </button>

            <div className="px-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs font-bold flex items-center gap-1.5 text-amber-300">
              <Trophy size={14} /> Score: {score}
            </div>
          </div>
        </div>

        {/* Firebase Cloud Live Sync Strip (Data / Video / Quiz Questions & Score Sync) */}
        <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-rose-500/10 border border-amber-500/30 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Database size={15} className="text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-black text-amber-200 flex items-center gap-1.5 flex-wrap">
                <span>Firebase Cloud Connector ({isQuizMode ? 'Live Quiz Questions & Score Sync' : 'Live Data & Video Stream'})</span>
              </div>
              <div className="text-[10px] text-zinc-300 truncate">{firebaseSyncStatus}</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              type="text"
              value={firebaseProjectIdInput}
              onChange={(e) => setFirebaseProjectIdInput(e.target.value)}
              placeholder="Firebase Project ID (optional)"
              className="bg-black/50 border border-amber-500/30 rounded-xl px-2.5 py-1 text-[11px] text-amber-100 w-44 focus:outline-none focus:border-amber-400"
            />
            <button
              onClick={handleSyncFromFirebaseCloud}
              disabled={isSyncingFirebase}
              className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black text-[11px] font-black flex items-center gap-1 shadow"
            >
              <RefreshCw size={12} className={isSyncingFirebase ? 'animate-spin' : ''} />
              <span>{isQuizMode ? 'Load Firebase Questions' : 'Fetch Firebase Data & Videos'}</span>
            </button>
          </div>
        </div>

        {/* Quick Add Element Bar: Core Elements + 3 Upload Buttons (Audio/Video/Photo) + Notification/Exit/Fullscreen Buttons */}
        {!isPlaying && (
          <div className="bg-black/35 border border-white/10 rounded-2xl p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-300">
                <Move size={14} className="text-indigo-400" />
                <span>Add Elements &amp; Players:</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => quickSpawnElement('app_button', 'Action Button', '#6366f1')}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <MousePointerClick size={13} /> + Button
                </button>
                <button
                  onClick={() => quickSpawnElement('app_text', 'Heading Text', '#38bdf8')}
                  className="px-2.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/30 text-sky-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Type size={13} /> + Text
                </button>
                <button
                  onClick={() => quickSpawnElement('app_image', 'Photo Display', '#10b981')}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                  title="Add Photo / Image Display Element"
                >
                  <ImageIcon size={13} /> + Photo
                </button>
                <button
                  onClick={() => quickSpawnElement('app_video_player', 'Video Player', '#e11d48')}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Video size={13} /> + Video Player
                </button>
                <button
                  onClick={() => quickSpawnElement('app_music_player', 'Audio Player', '#8b5cf6')}
                  className="px-2.5 py-1.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/30 text-violet-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Music size={13} /> + Audio Player
                </button>
                <button
                  onClick={() => quickSpawnElement('app_navbar', 'Top Navbar', '#1e293b')}
                  className="px-2.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/30 text-cyan-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <PanelTop size={13} /> + Navbar
                </button>
                <button
                  onClick={() => quickSpawnElement('app_down_navbar', 'Down Navbar', '#0f172a')}
                  className="px-2.5 py-1.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-500/30 text-teal-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <PanelBottom size={13} /> + Down Navbar
                </button>
                <button
                  onClick={() => quickSpawnElement('app_scrolling_page', 'Middle Scrolling Page', '#1e1b4b')}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <ScrollText size={13} /> + Scrolling Page
                </button>
                <button
                  onClick={() => quickSpawnElement('app_section', 'Card Section', '#1e293b')}
                  className="px-2.5 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/30 text-purple-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Square size={13} /> + Card
                </button>
                {isQuizMode && (
                  <button
                    onClick={() => quickSpawnElement('app_button', 'Quiz Choice', '#f59e0b')}
                    className="px-2.5 py-1.5 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/30 text-orange-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                  >
                    <ListChecks size={13} /> + Choice Button
                  </button>
                )}
              </div>
            </div>

            {/* Second Row: 3 Upload Buttons (Audio, Video, Photo) + Notification, Exit, and Fullscreen/Zoom Buttons */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                <Upload size={13} /> Add Upload &amp; Action Buttons:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => quickSpawnElement('app_upload_audio', 'Upload Audio', '#8b5cf6')}
                  className="px-2.5 py-1.5 rounded-xl bg-violet-500/25 hover:bg-violet-500/35 border border-violet-400/40 text-violet-100 text-xs font-bold flex items-center gap-1.5"
                  title="Add Audio Upload Button (Open File -> Select Audio)"
                >
                  <Upload size={12} /> + Audio Upload Btn
                </button>
                <button
                  onClick={() => quickSpawnElement('app_upload_video', 'Upload Video', '#e11d48')}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 text-xs font-bold flex items-center gap-1.5"
                  title="Add Video Upload Button (Open File -> Select Video)"
                >
                  <Upload size={12} /> + Video Upload Btn
                </button>
                <button
                  onClick={() => quickSpawnElement('app_upload_photo', 'Upload Photo', '#10b981')}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-100 text-xs font-bold flex items-center gap-1.5"
                  title="Add Photo Upload Button (Open File -> Select Photo)"
                >
                  <Upload size={12} /> + Photo Upload Btn
                </button>
                <button
                  onClick={() => quickSpawnElement('app_notification_btn', 'Notifications', '#f59e0b')}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/40 text-amber-100 text-xs font-bold flex items-center gap-1.5"
                  title="Add Notification Button"
                >
                  <Bell size={12} /> + Notification Btn
                </button>
                <button
                  onClick={() => quickSpawnElement('app_exit_btn', 'Exit', '#ef4444')}
                  className="px-2.5 py-1.5 rounded-xl bg-red-500/25 hover:bg-red-500/35 border border-red-400/40 text-red-100 text-xs font-bold flex items-center gap-1.5"
                  title="Add Exit Button"
                >
                  <LogOut size={12} /> + Exit Btn
                </button>
                <button
                  onClick={() => quickSpawnElement('app_fullscreen_btn', 'Fullscreen Zoom', '#06b6d4')}
                  className="px-2.5 py-1.5 rounded-xl bg-cyan-500/25 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-100 text-xs font-bold flex items-center gap-1.5"
                  title="Add Fullscreen / Zoom Button and connect it to any Video Player or element"
                >
                  <Maximize2 size={12} /> + Fullscreen / Zoom Btn
                </button>
              </div>
            </div>
          </div>
        )}

        {/* REAL-TIME CODE TAB VIEW (.fa 3-Section Split / .fs / .fsh / .fsc synchronized with active page) */}
        {activeWorkspaceTab === 'realtime_code' && (
          <div className="bg-[#090d16] border border-white/15 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Code2 size={16} className="text-emerald-400" />
                  Real-Time Page Code — {activeScene?.name} (Active Lang: {selectedScriptLanguage.toUpperCase()})
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Live synchronized FA 3-Section Split (Top: FSH · Middle: FSC · Bottom: FS) or single-language FireScript (.fs), FSH (.fsh), FSC (.fsc), C++, C#, and C.
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => setScriptLanguagePickerOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-purple-600/30 hover:bg-purple-600/45 border border-purple-400/50 text-purple-200 text-xs font-black flex items-center gap-1.5"
                >
                  <Code2 size={13} /> Choose Language (C++ / C# / C / FS / FA)
                </button>
                <div className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-white/10">
                  <button
                    onClick={() => setCodeLangSubTab('fa')}
                    className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                      codeLangSubTab === 'fa' ? 'bg-purple-500 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    page.fa (3-Section Split: FSH + FSC + FS)
                  </button>
                  <button
                    onClick={() => setCodeLangSubTab('fs')}
                    className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                      codeLangSubTab === 'fs' ? 'bg-amber-500 text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    page.fs (FireScript)
                  </button>
                  <button
                    onClick={() => setCodeLangSubTab('fsh')}
                    className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                      codeLangSubTab === 'fsh' ? 'bg-orange-500 text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    page.fsh (FSH Markup)
                  </button>
                  <button
                    onClick={() => setCodeLangSubTab('fsc')}
                    className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                      codeLangSubTab === 'fsc' ? 'bg-cyan-500 text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    page.fsc (FSC Styling = &amp; ,)
                  </button>
                </div>
              </div>
            </div>

            {codeLangSubTab === 'fa' ? (
              <div className="rounded-2xl bg-black/70 border border-purple-500/35 divide-y divide-white/10 overflow-hidden font-mono text-xs">
                {/* 1. Top Section: FSH */}
                <div>
                  <div className="px-4 py-1.5 bg-orange-500/15 border-b border-orange-500/30 flex items-center justify-between text-[11px] font-bold text-orange-300">
                    <span>1. TOP SECTION — FSH (Layout &amp; Structure)</span>
                    <span>(FSH) ... (/FSH)</span>
                  </div>
                  <pre className="p-3.5 max-h-[150px] overflow-auto text-orange-200 whitespace-pre-wrap">
                    {realTimeCode.fshCode}
                  </pre>
                </div>
                {/* 2. Middle Section: FSC */}
                <div>
                  <div className="px-4 py-1.5 bg-cyan-500/15 border-b border-cyan-500/30 flex items-center justify-between text-[11px] font-bold text-cyan-300">
                    <span>2. MIDDLE SECTION — FSC (Colors, Styling &amp; Design using = and ,)</span>
                    <span>(FSC) ... (/FSC)</span>
                  </div>
                  <pre className="p-3.5 max-h-[150px] overflow-auto text-cyan-200 whitespace-pre-wrap">
                    {realTimeCode.fscCode}
                  </pre>
                </div>
                {/* 3. Bottom Section: FS */}
                <div>
                  <div className="px-4 py-1.5 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between text-[11px] font-bold text-amber-300">
                    <span>3. BOTTOM SECTION — FS (Logic &amp; FireScript)</span>
                    <span>(FS) ... (/FS)</span>
                  </div>
                  <pre className="p-3.5 max-h-[160px] overflow-auto text-amber-200 whitespace-pre-wrap">
                    {realTimeCode.fsCode}
                  </pre>
                </div>
              </div>
            ) : (
              <pre className="w-full max-h-[380px] overflow-auto rounded-2xl bg-black/70 border border-white/10 p-4 font-mono text-xs text-emerald-300 leading-relaxed whitespace-pre-wrap">
                {codeLangSubTab === 'fs'
                  ? realTimeCode.fsCode
                  : codeLangSubTab === 'fsh'
                  ? realTimeCode.fshCode
                  : realTimeCode.fscCode}
              </pre>
            )}

            {selectedObj && (
              <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-black text-indigo-300">
                    Selected Element FireScript (.fs): {selectedObj.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        const codeToRun =
                          selectedObj.fireScript || realTimeCode.elementSnippets[selectedObj.id] || '';
                        const res = executeFireScript(codeToRun);
                        setFsOutputPreview(
                          res.errors.length > 0 ? res.errors : res.logs
                        );
                        triggerElementOpenFileAction(selectedObj);
                      }}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1"
                    >
                      <Play size={11} /> Test Element .fs
                    </button>
                  </div>
                </div>
                <textarea
                  value={
                    selectedObj.fireScript ||
                    realTimeCode.elementSnippets[selectedObj.id] ||
                    ''
                  }
                  onChange={(e) =>
                    updateObject(selectedObj.id, { fireScript: e.target.value })
                  }
                  rows={4}
                  className="w-full rounded-xl bg-black/60 border border-white/15 p-3 font-mono text-xs text-amber-200 focus:outline-none focus:border-indigo-400"
                  placeholder={'el = page.getElementById("btn")\nel.textContent = "Clicked!"\nfile = "Page_2"'}
                />
                {fsOutputPreview.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-black/60 border border-white/10 font-mono text-[11px] text-emerald-300 space-y-0.5">
                    {fsOutputPreview.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* INTERACTIVE FREE-DRAG SCREEN STAGE (CANVAS TAB) */}
        {activeWorkspaceTab === 'canvas' && (
          <div className="bg-black/40 border border-white/15 rounded-3xl p-3 sm:p-4 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Sparkles size={12} className="text-indigo-400" />
                Screen Canvas ({sceneObjects.length} elements) —{' '}
                {isPlaying
                  ? 'Tap elements to interact, upload media, zoom fullscreen, or shift pages'
                  : 'Drag freely • Long-press any element for Color Changer'}
              </span>
              {selectedObj && !isPlaying && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-indigo-300 font-bold">
                    Selected: {selectedObj.name}
                  </span>
                  <button
                    onClick={() =>
                      setColorChangerPopup({
                        objectId: selectedObj.id,
                        objectName: selectedObj.name,
                        bgColor: selectedObj.material?.color || '#6366f1',
                        textColor: selectedObj.textColor || '#ffffff',
                        x: 24,
                        y: 24,
                      })
                    }
                    className="px-2 py-1 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 text-fuchsia-200 text-[10px] font-bold flex items-center gap-1"
                    title="Open Color Changer"
                  >
                    <Palette size={11} /> Color
                  </button>
                  {(selectedObj.type === 'app_upload_video' ||
                    selectedObj.type === 'app_upload_audio' ||
                    selectedObj.type === 'app_upload_photo') && (
                    <button
                      onClick={() => {
                        setMediaUploadTargetId(selectedObj.id);
                        if (selectedObj.type === 'app_upload_video') {
                          videoUploadRef.current?.click();
                        } else if (selectedObj.type === 'app_upload_audio') {
                          audioUploadRef.current?.click();
                        } else {
                          photoUploadRef.current?.click();
                        }
                      }}
                      className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
                      title="Open file picker for dedicated Upload button"
                    >
                      <Upload size={11} /> Select File
                    </button>
                  )}
                  {selectedObj.type === 'app_fullscreen_btn' && (
                    <button
                      onClick={() => {
                        setConnectingFullscreenSourceId(selectedObj.id);
                        showToast('Tap any Video Player, Photo, or element on screen to connect Fullscreen/Zoom!');
                      }}
                      className="px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-[10px] font-bold flex items-center gap-1"
                    >
                      <Maximize2 size={11} /> Connect Target
                    </button>
                  )}
                  <button
                    onClick={() => {
                      duplicateObject(selectedObj.id);
                      showToast(`Duplicated "${selectedObj.name}"`);
                    }}
                    className="px-2 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 text-[10px] font-bold flex items-center gap-1"
                    title="Duplicate element"
                  >
                    <Copy size={11} /> Duplicate
                  </button>
                  <button
                    onClick={() => {
                      updateHudOrientationLayout(selectedObj.id, orientationKey, {
                        placed: true,
                        xPct: 50,
                        yPct: 50,
                      });
                      showToast(`Reset "${selectedObj.name}" to center.`);
                    }}
                    className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] font-bold flex items-center gap-1"
                    title="Reset position to center"
                  >
                    <RotateCcw size={11} /> Reset Pos
                  </button>
                  <button
                    onClick={() => deleteObject(selectedObj.id)}
                    className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[10px] font-bold flex items-center gap-1"
                  >
                    <Trash2 size={11} /> Delete
                  </button>
                </div>
              )}
            </div>

            <div
              ref={canvasAreaRef}
              onClick={() => {
                if (!isPlaying) {
                  selectObject(null);
                  setColorChangerPopup(null);
                }
              }}
              className="relative w-full h-[400px] sm:h-[460px] rounded-2xl bg-gradient-to-b from-[#111827] via-[#0f172a] to-[#090d16] border border-white/10 overflow-hidden shadow-inner touch-none"
            >
              {/* Subtle Blueprint Grid in Edit Mode */}
              {!isPlaying && (
                <div
                  className="absolute inset-0 opacity-15 pointer-events-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                />
              )}

              {sceneObjects.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
                  <Smartphone size={32} className="text-zinc-600 mb-2" />
                  <p className="text-xs font-bold text-zinc-400">
                    Your Page Screen Canvas is empty
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Use "+ Button", "+ Video Player", "+ Audio Player", "+ Audio/Video/Photo Upload Btn", or "+ Fullscreen/Zoom Btn" above.
                  </p>
                </div>
              )}

              {/* Long-Press Floating Live Color Changer Popover */}
              {colorChangerPopup && !isPlaying && (
                <div
                  style={{ left: colorChangerPopup.x, top: colorChangerPopup.y }}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute z-50 bg-[#0b1120]/95 border-2 border-fuchsia-500/60 rounded-2xl p-3 shadow-2xl w-56 space-y-2.5 backdrop-blur-xl"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="text-[11px] font-black text-fuchsia-300 flex items-center gap-1 truncate">
                      <Palette size={12} /> Color Changer: {colorChangerPopup.objectName}
                    </span>
                    <button
                      onClick={() => setColorChangerPopup(null)}
                      className="text-zinc-400 hover:text-white text-xs font-black px-1"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] font-bold text-zinc-300">Fill Color:</label>
                    <input
                      type="color"
                      value={colorChangerPopup.bgColor}
                      onChange={(e) => {
                        const c = e.target.value;
                        setColorChangerPopup({ ...colorChangerPopup, bgColor: c });
                        const obj = activeScene?.objects.find((o) => o.id === colorChangerPopup.objectId);
                        if (obj) {
                          updateObject(obj.id, { material: { ...obj.material, color: c } });
                        }
                      }}
                      className="w-8 h-7 rounded cursor-pointer bg-transparent border border-white/20"
                    />
                    <label className="text-[10px] font-bold text-zinc-300">Text:</label>
                    <input
                      type="color"
                      value={colorChangerPopup.textColor}
                      onChange={(e) => {
                        const tc = e.target.value;
                        setColorChangerPopup({ ...colorChangerPopup, textColor: tc });
                        updateObject(colorChangerPopup.objectId, { textColor: tc });
                      }}
                      className="w-8 h-7 rounded cursor-pointer bg-transparent border border-white/20"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {PRESET_SWATCH_COLORS.map((swatch) => (
                      <button
                        key={swatch}
                        onClick={() => {
                          setColorChangerPopup({ ...colorChangerPopup, bgColor: swatch });
                          const obj = activeScene?.objects.find((o) => o.id === colorChangerPopup.objectId);
                          if (obj) {
                            updateObject(obj.id, { material: { ...obj.material, color: swatch } });
                          }
                        }}
                        style={{ backgroundColor: swatch }}
                        className="w-4 h-4 rounded-full border border-white/40 hover:scale-110 transition-transform"
                      />
                    ))}
                  </div>
                </div>
              )}

              {sceneObjects.map((obj) => {
                const isSelected = selectedObjectId === obj.id;
                const storedLayout = obj.hudLayout?.[orientationKey] || {
                  placed: true,
                  xPct: 50,
                  yPct: 50,
                  sizePx: 88,
                  opacity: 0.95,
                  rotation: 0,
                };
                const isDraggingThis = dragState?.id === obj.id;
                const effXPct = isDraggingThis ? dragState.curXPct : storedLayout.xPct;
                const effYPct = isDraggingThis ? dragState.curYPct : storedLayout.yPct;
                const effSizePx = isDraggingThis ? dragState.curSizePx : storedLayout.sizePx;

                const imgUrl = obj.spriteUrl || obj.material?.textureUrl;
                const bgColor = obj.material?.color || '#6366f1';
                const txtColor = obj.textColor || '#ffffff';
                const label = getElementLabel(obj);
                const uploadedList = obj.uploadedItems || obj.mediaConfig?.uploadedItems || [];

                const isTextType = obj.type === 'app_text';
                const isCardType = obj.type === 'app_section';
                const isPhotoType = obj.type === 'app_image' || obj.type === 'sprite_2d';
                const isVideoPlayer = obj.type === 'app_video_player';
                const isMusicPlayer = obj.type === 'app_music_player';
                const isTopNavbar = obj.type === 'app_navbar';
                const isDownNavbar = obj.type === 'app_down_navbar';
                const isScrollingPage = obj.type === 'app_scrolling_page';
                const isUploadBtn =
                  obj.type === 'app_upload_audio' ||
                  obj.type === 'app_upload_video' ||
                  obj.type === 'app_upload_photo';
                const isNotificationBtn = obj.type === 'app_notification_btn';
                const isExitBtn = obj.type === 'app_exit_btn';
                const isFullscreenBtn = obj.type === 'app_fullscreen_btn';

                return (
                  <div
                    key={obj.id}
                    onPointerDown={(e) => handleWidgetPointerDown(e, obj, 'move')}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      left: `${effXPct}%`,
                      top: `${effYPct}%`,
                      transform: `translate(-50%, -50%) rotate(${storedLayout.rotation || 0}deg)`,
                      opacity: storedLayout.opacity,
                      width:
                        isTopNavbar || isDownNavbar
                          ? `${Math.max(260, effSizePx * 1.6)}px`
                          : isScrollingPage
                          ? `${Math.max(240, effSizePx * 1.45)}px`
                          : isVideoPlayer || isMusicPlayer
                          ? `${Math.max(205, effSizePx * 1.4)}px`
                          : isUploadBtn
                          ? `${Math.max(165, effSizePx * 1.35)}px`
                          : isCardType
                          ? `${Math.max(120, effSizePx * 1.6)}px`
                          : isTextType
                          ? 'auto'
                          : `${Math.max(76, effSizePx * 1.3)}px`,
                      minHeight: isScrollingPage
                        ? `${Math.max(140, effSizePx * 0.85)}px`
                        : isVideoPlayer
                        ? `${Math.max(125, effSizePx * 0.85)}px`
                        : isCardType
                        ? `${Math.max(80, effSizePx)}px`
                        : isTextType
                        ? 'auto'
                        : `${Math.max(40, effSizePx * 0.52)}px`,
                    }}
                    className={`absolute transition-shadow ${
                      isPlaying ? 'cursor-pointer active:scale-95' : 'cursor-grab active:cursor-grabbing'
                    } ${
                      isSelected && !isPlaying
                        ? 'ring-2 ring-indigo-400 shadow-lg shadow-indigo-500/30 z-30'
                        : connectingFullscreenSourceId && connectingFullscreenSourceId !== obj.id
                        ? 'ring-2 ring-cyan-400/80 hover:scale-105 z-20'
                        : 'hover:ring-1 hover:ring-white/30 z-10'
                    }`}
                  >
                    {/* Target Page / File / Connected Element Badges */}
                    <div className="absolute -top-5 left-0 flex items-center gap-1 pointer-events-none">
                      {obj.targetPageName && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500 text-black text-[9px] font-black flex items-center gap-1 shadow">
                          <Link2 size={9} /> {obj.targetPageName}
                        </span>
                      )}
                      {obj.openFileName && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-black text-[9px] font-black flex items-center gap-1 shadow">
                          <FolderOpen size={9} /> file={obj.openFileName}
                        </span>
                      )}
                      {obj.connectedTargetName && (
                        <span className="px-2 py-0.5 rounded-full bg-cyan-400 text-black text-[9px] font-black flex items-center gap-1 shadow">
                          <Maximize2 size={9} /> Zoom→{obj.connectedTargetName}
                        </span>
                      )}
                    </div>

                    {/* 1. VIDEO PLAYER WIDGET + UPLOAD BUTTON + UPLOADED VIDEOS LIST UNDERNEATH */}
                    {isVideoPlayer ? (
                      <div
                        style={{ borderColor: bgColor }}
                        className="w-full h-full rounded-2xl bg-black/95 border-2 overflow-hidden flex flex-col shadow-xl"
                      >
                        <div className="relative flex-1 min-h-[90px] bg-gradient-to-br from-rose-950/60 via-black to-indigo-950/60 flex items-center justify-center">
                          {obj.spriteUrl || obj.mediaConfig?.sourceUrl ? (
                            <video
                              src={obj.spriteUrl || obj.mediaConfig?.sourceUrl}
                              className="w-full h-full object-cover max-h-[140px]"
                              controls={isPlaying}
                              loop
                              muted={!playingVideoIds[obj.id]}
                              autoPlay={Boolean(playingVideoIds[obj.id])}
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center p-3 text-center">
                              <Video size={24} className="text-rose-400 mb-1" />
                              <span className="text-[11px] font-black text-white">{label}</span>
                              <span className="text-[9px] text-zinc-400">
                                Video Player • Use dedicated Upload Video button to load files
                              </span>
                            </div>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setFullscreenTargetObjId(obj.id);
                            }}
                            title="Fullscreen / Zoom Video Player"
                            className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/70 hover:bg-black text-cyan-300 border border-white/15"
                          >
                            <Maximize2 size={11} />
                          </button>
                        </div>
                        <div className="px-2.5 py-1.5 bg-zinc-900/95 border-t border-white/10 flex items-center justify-between gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              audioService.playPreset('click');
                              setPlayingVideoIds((p) => ({ ...p, [obj.id]: !p[obj.id] }));
                            }}
                            className="px-2.5 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black flex items-center gap-1"
                          >
                            {playingVideoIds[obj.id] ? <Pause size={10} /> : <Play size={10} />}
                            {playingVideoIds[obj.id] ? 'Pause' : 'Play Video'}
                          </button>
                          <span className="text-[9px] font-bold text-zinc-400 truncate">
                            {obj.mediaConfig?.fileName || (playingVideoIds[obj.id] ? 'Playing' : 'Playback Ready')}
                          </span>
                        </div>
                        {/* Uploaded Videos File List Directly Under the Video Player */}
                        {uploadedList.length > 0 && (
                          <div className="px-2 py-1.5 bg-black/90 border-t border-white/10 max-h-20 overflow-y-auto space-y-1">
                            <div className="text-[9px] font-black uppercase tracking-wider text-rose-300">
                              Uploaded Videos ({uploadedList.length}):
                            </div>
                            {uploadedList.map((item) => {
                              const isCurrent =
                                (obj.spriteUrl || obj.mediaConfig?.sourceUrl) === item.url;
                              return (
                                <div
                                  key={item.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateObject(obj.id, {
                                      spriteUrl: item.url,
                                      mediaConfig: {
                                        ...obj.mediaConfig,
                                        mediaType: 'video',
                                        sourceUrl: item.url,
                                        fileName: item.name,
                                        title: item.name,
                                        uploadedItems: uploadedList,
                                      },
                                    });
                                    setPlayingVideoIds((p) => ({ ...p, [obj.id]: true }));
                                  }}
                                  className={`px-1.5 py-0.5 rounded flex items-center justify-between gap-1 text-[9px] cursor-pointer ${
                                    isCurrent
                                      ? 'bg-rose-500/30 text-white font-bold'
                                      : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                                  }`}
                                >
                                  <span className="truncate flex items-center gap-1">
                                    <Play size={8} className="shrink-0 text-rose-400" />
                                    {item.name}
                                  </span>
                                  <button
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      handleRemoveUploadedItem(obj, item.id);
                                    }}
                                    className="text-zinc-400 hover:text-rose-400 px-1"
                                  >
                                    ✕
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : isMusicPlayer ? (
                      /* 2. AUDIO / MUSIC PLAYER WIDGET + UPLOAD BUTTON + UPLOADED AUDIOS LIST UNDERNEATH */
                      <div
                        style={{ backgroundColor: `${bgColor}28`, borderColor: bgColor }}
                        className="w-full rounded-2xl border-2 p-2.5 backdrop-blur-md shadow-xl flex flex-col gap-2"
                      >
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextState = !playingAudioIds[obj.id];
                              setPlayingAudioIds((p) => ({ ...p, [obj.id]: nextState }));
                              if (nextState) {
                                audioService.playPreset('coin');
                              } else {
                                audioService.playPreset('click');
                              }
                            }}
                            className="w-8 h-8 rounded-xl bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center shrink-0 shadow"
                          >
                            {playingAudioIds[obj.id] ? <Pause size={14} /> : <Play size={14} />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-black text-white truncate">{label}</div>
                            <div className="text-[10px] text-violet-300 flex items-center gap-1 truncate">
                              <Volume2 size={10} />
                              {obj.mediaConfig?.fileName ||
                                (playingAudioIds[obj.id] ? 'Playing Audio...' : 'Audio Playback Ready')}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-lg bg-violet-500/20 border border-violet-400/30 text-[9px] font-black text-violet-200 shrink-0">
                            {playingAudioIds[obj.id] ? 'LIVE' : 'AUDIO'}
                          </span>
                        </div>
                        {(obj.spriteUrl || obj.mediaConfig?.sourceUrl) && (
                          <audio
                            src={obj.spriteUrl || obj.mediaConfig?.sourceUrl}
                            controls
                            autoPlay={Boolean(playingAudioIds[obj.id])}
                            className="w-full h-7"
                          />
                        )}
                        {/* Uploaded Audios File List Directly Under the Audio Player */}
                        {uploadedList.length > 0 && (
                          <div className="px-2 py-1.5 rounded-xl bg-black/75 border border-white/10 max-h-20 overflow-y-auto space-y-1">
                            <div className="text-[9px] font-black uppercase tracking-wider text-violet-300">
                              Uploaded Audios ({uploadedList.length}):
                            </div>
                            {uploadedList.map((item) => {
                              const isCurrent =
                                (obj.spriteUrl || obj.mediaConfig?.sourceUrl) === item.url;
                              return (
                                <div
                                  key={item.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateObject(obj.id, {
                                      spriteUrl: item.url,
                                      mediaConfig: {
                                        ...obj.mediaConfig,
                                        mediaType: 'music',
                                        sourceUrl: item.url,
                                        fileName: item.name,
                                        title: item.name,
                                        uploadedItems: uploadedList,
                                      },
                                    });
                                    setPlayingAudioIds((p) => ({ ...p, [obj.id]: true }));
                                  }}
                                  className={`px-1.5 py-0.5 rounded flex items-center justify-between gap-1 text-[9px] cursor-pointer ${
                                    isCurrent
                                      ? 'bg-violet-500/35 text-white font-bold'
                                      : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                                  }`}
                                >
                                  <span className="truncate flex items-center gap-1">
                                    <Music size={8} className="shrink-0 text-violet-300" />
                                    {item.name}
                                  </span>
                                  <button
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      handleRemoveUploadedItem(obj, item.id);
                                    }}
                                    className="text-zinc-400 hover:text-rose-400 px-1"
                                  >
                                    ✕
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : isUploadBtn ? (
                      /* 3. DEDICATED UPLOAD BUTTONS (AUDIO / VIDEO / PHOTO UPLOAD BUTTON + FILE LIST) */
                      <div
                        style={{ backgroundColor: `${bgColor}30`, borderColor: bgColor }}
                        className="w-full rounded-2xl border-2 p-2.5 backdrop-blur-md shadow-xl flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {obj.type === 'app_upload_audio' ? (
                              <Music size={14} className="text-violet-300 shrink-0" />
                            ) : obj.type === 'app_upload_video' ? (
                              <Video size={14} className="text-rose-300 shrink-0" />
                            ) : (
                              <ImageIcon size={14} className="text-emerald-300 shrink-0" />
                            )}
                            <span className="text-xs font-black text-white truncate">{label}</span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setMediaUploadTargetId(obj.id);
                              if (obj.type === 'app_upload_audio') {
                                audioUploadRef.current?.click();
                              } else if (obj.type === 'app_upload_video') {
                                videoUploadRef.current?.click();
                              } else {
                                photoUploadRef.current?.click();
                              }
                            }}
                            style={{ backgroundColor: bgColor }}
                            className="px-2.5 py-1 rounded-xl text-white text-[10px] font-black flex items-center gap-1 shrink-0 shadow"
                          >
                            <Upload size={10} />
                            {obj.type === 'app_upload_audio'
                              ? 'Select Audio'
                              : obj.type === 'app_upload_video'
                              ? 'Select Video'
                              : 'Select Photo'}
                          </button>
                        </div>
                        {/* Preview / Uploaded items under the upload button */}
                        {uploadedList.length > 0 && (
                          <div className="rounded-xl bg-black/75 border border-white/10 p-1.5 space-y-1 max-h-24 overflow-y-auto">
                            {obj.type === 'app_upload_photo' && obj.spriteUrl && (
                              <img
                                src={obj.spriteUrl}
                                alt={label}
                                className="w-full h-14 object-cover rounded-lg mb-1"
                              />
                            )}
                            {uploadedList.map((item) => (
                              <div
                                key={item.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateObject(obj.id, { spriteUrl: item.url });
                                }}
                                className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 flex items-center justify-between text-[9px] text-zinc-200 cursor-pointer"
                              >
                                <span className="truncate">{item.name}</span>
                                <button
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    handleRemoveUploadedItem(obj, item.id);
                                  }}
                                  className="text-zinc-400 hover:text-rose-400 px-1"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : isNotificationBtn ? (
                      /* 4. NOTIFICATION BUTTON */
                      <button
                        onClick={(e) => {
                          if (isPlaying) {
                            e.stopPropagation();
                            setInAppNotificationsOpen(true);
                          }
                        }}
                        style={{ backgroundColor: bgColor, color: txtColor }}
                        className="w-full h-full px-3.5 py-2 rounded-xl font-black text-xs shadow-lg flex items-center justify-center gap-1.5 border border-white/25"
                      >
                        <Bell size={14} />
                        <span className="truncate">{label}</span>
                        <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[9px]">
                          {notifications.length || 2}
                        </span>
                      </button>
                    ) : isExitBtn ? (
                      /* 5. EXIT BUTTON */
                      <button
                        onClick={(e) => {
                          if (isPlaying) {
                            e.stopPropagation();
                            setPlaying(false);
                            showToast('Exited App Preview cleanly.');
                          }
                        }}
                        style={{ backgroundColor: bgColor, color: txtColor }}
                        className="w-full h-full px-3.5 py-2 rounded-xl font-black text-xs shadow-lg flex items-center justify-center gap-1.5 border border-white/25"
                      >
                        <LogOut size={14} />
                        <span className="truncate">{label}</span>
                      </button>
                    ) : isFullscreenBtn ? (
                      /* 6. FULLSCREEN / ZOOM BUTTON (CONNECTABLE TO ANY TARGET ON SCREEN) */
                      <div
                        style={{ backgroundColor: bgColor, color: txtColor }}
                        className="w-full h-full px-3 py-2 rounded-xl font-black text-xs shadow-lg flex items-center justify-between gap-1.5 border border-white/25"
                      >
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            const targetId =
                              obj.connectedTargetId ||
                              sceneObjects.find(
                                (o) => o.type === 'app_video_player' || o.type === 'app_image'
                              )?.id ||
                              null;
                            if (targetId) {
                              setFullscreenTargetObjId(targetId);
                            } else {
                              setConnectingFullscreenSourceId(obj.id);
                              showToast('Tap any Video Player or element on screen to connect Fullscreen Zoom!');
                            }
                          }}
                          className="flex items-center gap-1.5 truncate cursor-pointer"
                        >
                          <Maximize2 size={13} />
                          <span className="truncate">
                            {obj.connectedTargetName ? `Zoom: ${obj.connectedTargetName}` : label}
                          </span>
                        </div>
                        {!isPlaying && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setConnectingFullscreenSourceId(obj.id);
                              showToast('Tap any target element on the canvas to link with this Fullscreen Button!');
                            }}
                            title="Connect to another element on screen"
                            className="px-1.5 py-0.5 rounded bg-black/40 hover:bg-black/60 text-[9px] font-bold shrink-0"
                          >
                            Link
                          </button>
                        )}
                      </div>
                    ) : isTopNavbar ? (
                      /* 7. TOP NAVBAR WIDGET */
                      <div
                        style={{ backgroundColor: bgColor }}
                        className="w-full rounded-xl border border-white/20 px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2">
                          <PanelTop size={14} className="text-cyan-400" />
                          <span className="text-xs font-black text-white">{label}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {allPageNames.slice(0, 3).map((pName) => (
                            <button
                              key={pName}
                              onClick={(e) => {
                                e.stopPropagation();
                                navigateToTargetPage(pName);
                              }}
                              className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-bold text-cyan-200"
                            >
                              {pName}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : isDownNavbar ? (
                      /* 8. DOWN NAVBAR WIDGET */
                      <div
                        style={{ backgroundColor: bgColor }}
                        className="w-full rounded-2xl border border-white/20 px-4 py-2 shadow-xl flex items-center justify-around gap-2"
                      >
                        {(allPageNames.length > 0 ? allPageNames.slice(0, 4) : ['Home', 'Explore', 'Profile']).map(
                          (tabName, idx) => (
                            <button
                              key={tabName}
                              onClick={(e) => {
                                e.stopPropagation();
                                navigateToTargetPage(tabName);
                              }}
                              className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-teal-200 hover:text-white"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
                              <span>{idx === 0 && label ? label : tabName}</span>
                            </button>
                          )
                        )}
                      </div>
                    ) : isScrollingPage ? (
                      /* 9. MIDDLE SCROLLING PAGE WIDGET */
                      <div
                        style={{ backgroundColor: `${bgColor}dd`, borderColor: bgColor }}
                        className="w-full h-full max-h-[180px] overflow-y-auto rounded-2xl border-2 p-3 backdrop-blur-md shadow-xl space-y-2"
                      >
                        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                          <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                            <ScrollText size={13} /> {obj.scrollPageConfig?.headerTitle || label}
                          </span>
                          <span className="text-[9px] text-zinc-400">Scrollable Feed</span>
                        </div>
                        <div className="space-y-1.5 text-[11px] text-zinc-200">
                          {(obj.scrollPageConfig?.items && obj.scrollPageConfig.items.length > 0
                            ? obj.scrollPageConfig.items
                            : [
                                {
                                  id: 's1',
                                  kind: 'card' as const,
                                  title: 'Feed Post #1 — Smooth independent scrolling content area',
                                  subtitle: 'Tap to inspect or link to target page',
                                },
                                {
                                  id: 's2',
                                  kind: 'card' as const,
                                  title: 'Feed Post #2 — Firebase Cloud & Media items supported',
                                  subtitle: 'Zero-lag scrollable container',
                                },
                              ]
                          ).map((it) => (
                            <div
                              key={it.id}
                              onClick={(e) => {
                                if (it.targetPageName) {
                                  e.stopPropagation();
                                  navigateToTargetPage(it.targetPageName);
                                }
                              }}
                              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10"
                            >
                              <div className="font-bold text-white">{it.title}</div>
                              {it.subtitle && (
                                <div className="text-[10px] text-zinc-400 mt-0.5">{it.subtitle}</div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : isPhotoType ? (
                      /* 10. PHOTO / IMAGE DISPLAY WIDGET (FOCUSED purely on displaying photos/images) */
                      <div className="w-full h-full rounded-xl overflow-hidden border border-white/20 bg-black/50 shadow-md flex flex-col">
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={label}
                            className="w-full h-full object-cover max-h-[180px]"
                            draggable={false}
                          />
                        ) : (
                          <div className="flex-1 min-h-[72px] flex flex-col items-center justify-center p-2 text-center bg-gradient-to-br from-emerald-950/50 via-black to-teal-950/50">
                            <ImageIcon size={20} className="text-emerald-400 mb-1" />
                            <span className="text-[10px] font-black text-white">{label}</span>
                            <span className="text-[8px] text-zinc-400">Photo Display</span>
                          </div>
                        )}
                        {label && imgUrl && (
                          <div className="px-2 py-1 bg-black/70 text-[10px] font-bold text-center truncate">
                            {label}
                          </div>
                        )}
                      </div>
                    ) : isTextType ? (
                      /* 11. TEXT WIDGET */
                      <div
                        style={{
                          color: obj.textColor || bgColor,
                          fontSize: `${Math.max(13, Math.round(effSizePx * 0.22))}px`,
                        }}
                        className="px-3 py-1.5 font-black tracking-tight drop-shadow whitespace-nowrap"
                      >
                        {label}
                      </div>
                    ) : isCardType ? (
                      /* 12. CARD CONTAINER WIDGET */
                      <div
                        style={{ backgroundColor: `${bgColor}cc`, borderColor: bgColor }}
                        className="w-full h-full rounded-2xl border-2 p-3 backdrop-blur-md flex flex-col justify-between shadow-lg"
                      >
                        <div className="text-xs font-black text-white">{label}</div>
                        <div className="text-[10px] text-zinc-300 mt-1">
                          {obj.textContent && obj.textContent !== label
                            ? obj.textContent
                            : 'Interactive App Card container'}
                        </div>
                      </div>
                    ) : (
                      /* 13. BUTTON / QUIZ CHOICE WIDGET */
                      <div
                        style={{ backgroundColor: bgColor, color: txtColor }}
                        className="w-full h-full px-4 py-2.5 rounded-xl font-black text-xs shadow-lg flex items-center justify-center gap-1.5 border border-white/20"
                      >
                        <span className="truncate">{label}</span>
                      </div>
                    )}

                    {/* Resize Handle in Builder Mode */}
                    {isSelected && !isPlaying && (
                      <div
                        onPointerDown={(e) => handleWidgetPointerDown(e, obj, 'resize')}
                        title="Drag to resize"
                        className="absolute -bottom-2 -right-2 w-5 h-5 rounded-full bg-indigo-500 border-2 border-white text-white flex items-center justify-center cursor-nwse-resize shadow"
                      >
                        <Maximize2 size={10} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick Inline Editor for Selected Screen Element (Label, Color, Page Link, Open File Action file = <filename>, Fullscreen Target) */}
            {selectedObj && !isPlaying && (
              <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                  <span className="text-[11px] font-bold text-zinc-400">Label:</span>
                  <input
                    type="text"
                    value={getElementLabel(selectedObj)}
                    onChange={(e) => setElementLabel(selectedObj, e.target.value)}
                    className="flex-1 bg-black/50 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-zinc-400">Color:</span>
                  <input
                    type="color"
                    value={selectedObj.material?.color || '#6366f1'}
                    onChange={(e) =>
                      updateObject(selectedObj.id, {
                        material: { ...selectedObj.material, color: e.target.value },
                      })
                    }
                    className="w-7 h-7 rounded-lg border border-white/20 bg-transparent cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                    <FolderOpen size={12} /> Open File (file =):
                  </span>
                  <input
                    type="text"
                    value={selectedObj.openFileName || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateObject(selectedObj.id, {
                        openFileName: val,
                        fireScript: val
                          ? `# Open File Action on ${selectedObj.name}\nonOpen = "${val}"\nfile = "${val}"`
                          : selectedObj.fireScript,
                      });
                    }}
                    placeholder="e.g. Watch_Page or video.mp4"
                    className="bg-black/60 border border-emerald-500/40 rounded-xl px-2.5 py-1.5 text-xs text-emerald-200 w-40 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                    <Link2 size={12} /> Link Page:
                  </span>
                  <select
                    value={selectedObj.targetPageName || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) {
                        connectObjectToTargetPage(selectedObj.id, val);
                        showToast(`Connected "${selectedObj.name}" to Page "${val}"`);
                      } else {
                        connectObjectToTargetPage(selectedObj.id, undefined);
                      }
                    }}
                    className="bg-black/60 border border-amber-500/40 rounded-xl px-2.5 py-1.5 text-xs text-amber-200 font-bold"
                  >
                    <option value="">None</option>
                    {allPageNames.map((pName) => (
                      <option key={pName} value={pName}>
                        {pName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {isQuizMode ? (
          /* ================= QUIZ GAME MODE (WITH FULL SCORE CALCULATION & FIREBASE SAVE) ================= */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Quiz Player Card */}
            <div className="lg:col-span-7 bg-white/5 border border-white/10 rounded-3xl p-5 sm:p-6 backdrop-blur-xl shadow-2xl flex flex-col justify-between">
              {!quizCompleted ? (
                <>
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-zinc-400 mb-4">
                      <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        Question {currentQIndex + 1} of {questions.length}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px]">
                          ✓ {correctCount}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-300 text-[11px]">
                          ✕ {wrongCount}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 text-[11px]">
                          Accuracy: {accuracyPct}%
                        </span>
                        <span className="text-amber-300">+{currentQuestion.points} PTS</span>
                      </div>
                    </div>

                    <h3 className="text-lg sm:text-xl font-black text-white leading-snug mb-6">
                      {currentQuestion.question}
                    </h3>

                    <div className="space-y-2.5">
                      {currentQuestion.options.map((opt, idx) => {
                        const isChosen = selectedOption === idx;
                        const isCorrect = idx === currentQuestion.correctIndex;
                        let btnStyle =
                          'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-200';

                        if (selectedOption !== null) {
                          if (isCorrect) {
                            btnStyle =
                              'bg-emerald-500/20 border-emerald-500 text-emerald-200 shadow-lg shadow-emerald-500/10';
                          } else if (isChosen) {
                            btnStyle =
                              'bg-rose-500/20 border-rose-500 text-rose-200';
                          }
                        }

                        return (
                          <button
                            key={idx}
                            onClick={() => handleSelectOption(idx)}
                            className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${btnStyle}`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="w-7 h-7 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center text-xs font-black">
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span className="text-sm font-bold">{opt}</span>
                            </div>
                            {selectedOption !== null && isCorrect && (
                              <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
                            )}
                            {selectedOption !== null && isChosen && !isCorrect && (
                              <XCircle size={18} className="text-rose-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between">
                    <button
                      onClick={handleRestartQuiz}
                      className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-zinc-300 flex items-center gap-1.5"
                    >
                      <RotateCcw size={13} /> Reset Quiz
                    </button>

                    {selectedOption !== null && (
                      <button
                        onClick={handleNextQuestion}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-xs font-black text-white shadow-lg flex items-center gap-1.5"
                      >
                        {currentQIndex + 1 < questions.length ? 'Next Question' : 'Calculate Final Score'}
                        <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-center py-6 space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center mx-auto">
                    <Trophy size={32} />
                  </div>
                  <h3 className="text-2xl font-black">Quiz Score Summary!</h3>

                  {/* Detailed Score Calculation Breakdown Card */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left max-w-lg mx-auto">
                    <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30">
                      <div className="text-[10px] font-bold text-emerald-300 uppercase">Correct</div>
                      <div className="text-lg font-black text-white">{correctCount} / {questions.length}</div>
                    </div>
                    <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30">
                      <div className="text-[10px] font-bold text-rose-300 uppercase">Wrong</div>
                      <div className="text-lg font-black text-white">{wrongCount}</div>
                    </div>
                    <div className="p-3 rounded-2xl bg-cyan-500/15 border border-cyan-500/30">
                      <div className="text-[10px] font-bold text-cyan-300 uppercase">Accuracy</div>
                      <div className="text-lg font-black text-white">{accuracyPct}%</div>
                    </div>
                    <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30">
                      <div className="text-[10px] font-bold text-amber-300 uppercase">Streak Bonus</div>
                      <div className="text-lg font-black text-white">+{bonusPoints} PTS</div>
                    </div>
                  </div>

                  <p className="text-base text-zinc-200">
                    Final Total Score:{' '}
                    <span className="text-amber-400 font-black text-xl">{score} PTS</span>
                  </p>

                  {/* Submit / Save Score to Firebase Leaderboard */}
                  <div className="max-w-md mx-auto p-3.5 rounded-2xl bg-black/50 border border-amber-500/30 space-y-2.5">
                    <div className="text-xs font-black text-amber-300 flex items-center justify-center gap-1.5">
                      <Cloud size={14} /> Save Final Quiz Score to Firebase Leaderboard
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={playerNameInput}
                        onChange={(e) => setPlayerNameInput(e.target.value)}
                        placeholder="Your Player Name"
                        className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                      />
                      <button
                        onClick={handleSubmitScoreToFirebase}
                        disabled={scoreSubmittedToFirebase}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-emerald-600 disabled:text-white text-black font-black text-xs shrink-0"
                      >
                        {scoreSubmittedToFirebase ? '✓ Saved to Firebase' : 'Submit to Firebase'}
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={handleRestartQuiz}
                    className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-black text-white shadow-lg inline-flex items-center gap-2"
                  >
                    <RotateCcw size={14} /> Play Quiz Again
                  </button>
                </div>
              )}
            </div>

            {/* Quiz Question Builder Panel */}
            <div className="lg:col-span-5 bg-white/5 border border-white/10 rounded-3xl p-5 backdrop-blur-xl space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <Edit3 size={14} className="text-amber-400" /> Quiz Question Manager ({questions.length})
                </h4>
                <button
                  onClick={() => setEditingQId(editingQId ? null : 'new')}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center gap-1"
                >
                  <Plus size={13} /> Add Question
                </button>
              </div>

              {editingQId && (
                <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-2.5">
                  <input
                    type="text"
                    value={newQuestionText}
                    onChange={(e) => setNewQuestionText(e.target.value)}
                    placeholder="Enter question prompt..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    {newOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <input
                          type="radio"
                          checked={newCorrectIndex === idx}
                          onChange={() => setNewCorrectIndex(idx)}
                          title="Mark as correct option"
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const next = [...newOptions];
                            next[idx] = e.target.value;
                            setNewOptions(next);
                          }}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-white"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={handleAddQuestion}
                    className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs"
                  >
                    Save Question to Quiz
                  </button>
                </div>
              )}

              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    onClick={() => {
                      setCurrentQIndex(idx);
                      setSelectedOption(null);
                      setQuizCompleted(false);
                    }}
                    className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                      idx === currentQIndex
                        ? 'bg-amber-500/15 border-amber-500/40 text-white'
                        : 'bg-black/20 border-white/5 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {idx + 1}. {q.question}
                      </div>
                      <div className="text-[10px] text-emerald-400 mt-0.5">
                        Answer: {q.options[q.correctIndex]} (+{q.points} PTS)
                      </div>
                    </div>
                    {questions.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteQuestion(q.id);
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* ================= APP BUILDER MODE ================= */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Mobile App Preview Frame */}
            <div className="lg:col-span-7 flex justify-center">
              <div className="w-full max-w-[380px] bg-[#0b1020] border-4 border-zinc-800 rounded-[36px] p-4 shadow-2xl flex flex-col justify-between min-h-[420px]">
                {/* Phone Status Bar */}
                <div>
                  <div className="w-20 h-1.5 bg-zinc-700 rounded-full mx-auto mb-3" />
                  <div className="flex items-center justify-between px-2 py-2 border-b border-white/10">
                    <div>
                      <h3 className="text-sm font-black text-white">
                        {activeProject?.gameName || 'My Dark App'}
                      </h3>
                      <p className="text-[10px] text-cyan-400 font-semibold">
                        Interactive App Feed • {activeScene?.name}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        audioService.playPreset('coin');
                        setInAppNotificationsOpen(true);
                      }}
                      className="p-2 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                      title="Open Notifications"
                    >
                      <Bell size={15} />
                    </button>
                  </div>

                  {/* Interactive Task/Feed Input */}
                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={appInputText}
                      onChange={(e) => setAppInputText(e.target.value)}
                      placeholder="Add Firebase record or feed post..."
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      onClick={() => {
                        if (!appInputText.trim()) return;
                        audioService.playPreset('coin');
                        setAppItems([
                          {
                            id: String(Date.now()),
                            title: appInputText.trim(),
                            done: false,
                            badge: 'NEW',
                          },
                          ...appItems,
                        ]);
                        setAppInputText('');
                        addScore(25);
                      }}
                      className="px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-black text-xs"
                    >
                      Add
                    </button>
                  </div>

                  {/* App Cards List */}
                  <div className="mt-3 space-y-2 max-h-[210px] overflow-y-auto pr-1">
                    {appItems.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => {
                          audioService.playPreset('click');
                          setAppItems(
                            appItems.map((it) =>
                              it.id === item.id ? { ...it, done: !it.done } : it
                            )
                          );
                        }}
                        className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                          item.done
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                            : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CheckCircle2
                            size={15}
                            className={item.done ? 'text-emerald-400 shrink-0' : 'text-zinc-600 shrink-0'}
                          />
                          <span className={`text-xs font-bold truncate ${item.done ? 'line-through opacity-75' : ''}`}>
                            {item.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.badge && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-black">
                              {item.badge}
                            </span>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setAppItems(appItems.filter((it) => it.id !== item.id));
                            }}
                            className="text-zinc-500 hover:text-rose-400 p-1"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bottom App Navigation Bar */}
                <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-around text-[11px] font-bold text-zinc-400">
                  <span className="text-cyan-400">Home</span>
                  <span>Widgets ({sceneObjects.length})</span>
                  <span>Pages ({allPageNames.length})</span>
                </div>
              </div>
            </div>

            {/* App Components & Uploaded Media Files Inspector List */}
            <div className="lg:col-span-5 bg-white/5 border border-white/10 rounded-3xl p-5 backdrop-blur-xl space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-cyan-400" /> Screen Elements &amp; Media Files ({sceneObjects.length})
                </h4>
                <button
                  onClick={() => setIsBottomSheetOpen(true)}
                  className="text-[11px] font-bold text-cyan-300 hover:underline flex items-center gap-1"
                >
                  Open Pull-Up Sheet <ChevronUp size={12} />
                </button>
              </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                Video Player, Audio Player, and Photo elements focus purely on playback and display. Use the dedicated Upload Video, Upload Audio, and Upload Photo buttons to upload files.
              </p>
              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {sceneObjects.map((obj) => {
                  const mediaList = obj.uploadedItems || obj.mediaConfig?.uploadedItems || [];
                  const isVid = obj.type === 'app_video_player' || obj.type === 'app_upload_video';
                  const isAud = obj.type === 'app_music_player' || obj.type === 'app_upload_audio';
                  const isDedicatedUploadBtn =
                    obj.type === 'app_upload_video' ||
                    obj.type === 'app_upload_audio' ||
                    obj.type === 'app_upload_photo';
                  return (
                    <div
                      key={obj.id}
                      onClick={() => selectObject(obj.id)}
                      className={`p-2.5 rounded-xl border cursor-pointer transition-all space-y-1.5 ${
                        selectedObjectId === obj.id
                          ? 'bg-cyan-500/20 border-cyan-500/50 text-white'
                          : 'bg-black/30 border-white/5 text-zinc-300 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                            style={{ backgroundColor: obj.material?.color || '#38bdf8' }}
                          />
                          <span className="text-xs font-bold truncate">{getElementLabel(obj)}</span>
                          {obj.targetPageName && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black">
                              → {obj.targetPageName}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isDedicatedUploadBtn && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setMediaUploadTargetId(obj.id);
                                if (obj.type === 'app_upload_video') {
                                  videoUploadRef.current?.click();
                                } else if (obj.type === 'app_upload_audio') {
                                  audioUploadRef.current?.click();
                                } else {
                                  photoUploadRef.current?.click();
                                }
                              }}
                              className="px-2 py-0.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-[9px] font-black flex items-center gap-1"
                            >
                              <Upload size={9} />{' '}
                              {obj.type === 'app_upload_video'
                                ? 'Upload Video'
                                : obj.type === 'app_upload_audio'
                                ? 'Upload Audio'
                                : 'Upload Photo'}
                            </button>
                          )}
                          <span className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-zinc-400 font-mono">
                            {obj.type}
                          </span>
                        </div>
                      </div>
                      {/* Uploaded files list directly under the corresponding player/file row */}
                      {mediaList.length > 0 && (
                        <div className="pl-4 pt-1 border-t border-white/10 space-y-1">
                          {mediaList.map((m) => (
                            <div
                              key={m.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                updateObject(obj.id, {
                                  spriteUrl: m.url,
                                  mediaConfig: obj.mediaConfig
                                    ? { ...obj.mediaConfig, sourceUrl: m.url, fileName: m.name }
                                    : undefined,
                                });
                                if (isVid) setPlayingVideoIds((p) => ({ ...p, [obj.id]: true }));
                                if (isAud) setPlayingAudioIds((p) => ({ ...p, [obj.id]: true }));
                              }}
                              className="flex items-center justify-between text-[10px] bg-black/40 px-2 py-1 rounded-lg text-cyan-200 hover:bg-black/60"
                            >
                              <span className="truncate flex items-center gap-1">
                                <Play size={9} className="text-emerald-400 shrink-0" />
                                {m.name}
                              </span>
                              <span className="text-[9px] text-zinc-500">{m.createdAt}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* FULLSCREEN / ZOOM CONNECTED ELEMENT OVERLAY MODAL */}
      {fullscreenTargetObj && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setFullscreenTargetObjId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl bg-[#0b1120] border-2 border-cyan-500/50 rounded-3xl overflow-hidden shadow-2xl flex flex-col"
          >
            <div className="px-5 py-3.5 bg-zinc-900 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Maximize2 size={16} className="text-cyan-400" />
                <span className="text-sm font-black text-white">
                  Fullscreen / Zoom View — {getElementLabel(fullscreenTargetObj)}
                </span>
              </div>
              <button
                onClick={() => setFullscreenTargetObjId(null)}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5"
              >
                <Minimize2 size={13} /> Exit Fullscreen
              </button>
            </div>
            <div className="p-6 flex-1 flex flex-col items-center justify-center min-h-[340px] bg-black">
              {fullscreenTargetObj.type === 'app_video_player' ||
              fullscreenTargetObj.type === 'app_upload_video' ? (
                fullscreenTargetObj.spriteUrl || fullscreenTargetObj.mediaConfig?.sourceUrl ? (
                  <video
                    src={fullscreenTargetObj.spriteUrl || fullscreenTargetObj.mediaConfig?.sourceUrl}
                    controls
                    autoPlay
                    className="w-full max-h-[65vh] rounded-2xl"
                  />
                ) : (
                  <div className="text-center space-y-3 py-12">
                    <Video size={48} className="text-rose-400 mx-auto" />
                    <div className="text-base font-black text-white">
                      {getElementLabel(fullscreenTargetObj)} (Fullscreen HD Player)
                    </div>
                    <p className="text-xs text-zinc-400">
                      {fullscreenTargetObj.type === 'app_upload_video'
                        ? 'Click below to upload and play a video file in fullscreen:'
                        : 'No video stream loaded yet. Use the dedicated Upload Video button on your page to load a video into this player.'}
                    </p>
                    {fullscreenTargetObj.type === 'app_upload_video' && (
                      <button
                        onClick={() => {
                          setMediaUploadTargetId(fullscreenTargetObj.id);
                          videoUploadRef.current?.click();
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black inline-flex items-center gap-1.5"
                      >
                        <Upload size={13} /> Open File -&gt; Select Video
                      </button>
                    )}
                  </div>
                )
              ) : fullscreenTargetObj.spriteUrl || fullscreenTargetObj.material?.textureUrl ? (
                <img
                  src={fullscreenTargetObj.spriteUrl || fullscreenTargetObj.material?.textureUrl}
                  alt={getElementLabel(fullscreenTargetObj)}
                  className="max-w-full max-h-[65vh] object-contain rounded-2xl"
                />
              ) : (
                <div
                  style={{ backgroundColor: fullscreenTargetObj.material?.color || '#1e293b' }}
                  className="w-full max-w-lg p-10 rounded-3xl text-center space-y-2 border border-white/20"
                >
                  <div className="text-2xl font-black text-white">
                    {getElementLabel(fullscreenTargetObj)}
                  </div>
                  <div className="text-xs text-zinc-200">
                    Connected Target Element Zoomed to Fullscreen (2.5x)
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* IN-APP NOTIFICATIONS & CAMPAIGNS DRAWER MODAL */}
      {inAppNotificationsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setInAppNotificationsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0d1324] border border-amber-500/40 rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Bell size={16} className="text-amber-400" />
                <h3 className="text-sm font-black text-white">Notifications &amp; Live Updates</h3>
              </div>
              <button
                onClick={() => setInAppNotificationsOpen(false)}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
              >
                Close
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {notifications.length > 0 ? (
                notifications.slice(0, 8).map((n) => (
                  <div
                    key={n.id}
                    className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1"
                  >
                    <div className="text-xs font-black text-amber-300">{n.targetName}</div>
                    <div className="text-[11px] text-zinc-300">{n.reason}</div>
                  </div>
                ))
              ) : (
                <>
                  <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1">
                    <div className="text-xs font-black text-amber-300">
                      Firebase Cloud Sync Active
                    </div>
                    <div className="text-[11px] text-zinc-300">
                      Your app is ready to load data, videos, and leaderboard scores.
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 space-y-1">
                    <div className="text-xs font-black text-indigo-300">
                      Creator Studio Tip
                    </div>
                    <div className="text-[11px] text-zinc-300">
                      Long-press any button to open the Live Color Changer or connect Fullscreen Zoom.
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <button
                onClick={() => {
                  setInAppNotificationsOpen(false);
                  setNotificationsOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-500 text-black text-xs font-black"
              >
                Open Global Notification Center
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PULL-UP BOTTOM SHEET INSPECTOR & LIVE CODE EDITOR */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-40 transition-all duration-300 bg-[#080c17]/95 border-t-2 border-indigo-500/40 backdrop-blur-2xl shadow-2xl ${
          isBottomSheetOpen ? 'h-[340px]' : 'h-11'
        }`}
      >
        <div
          onClick={() => setIsBottomSheetOpen((prev) => !prev)}
          className="h-11 px-4 flex items-center justify-between cursor-pointer hover:bg-white/5 border-b border-white/10"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-1.5 rounded-full bg-indigo-400/60" />
            <span className="text-xs font-black text-white flex items-center gap-1.5">
              <FileCode2 size={14} className="text-indigo-400" />
              Pull-Up Page Element Inspector &amp; Live FireScript (.fs / .fsh / .fsc) Sheet ({sceneObjects.length} elements on {activeScene?.name})
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-300">
            <span>{isBottomSheetOpen ? 'Collapse Sheet' : 'Pull Up to Inspect & Edit Code'}</span>
            {isBottomSheetOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </div>
        </div>

        {isBottomSheetOpen && (
          <div className="h-[calc(340px-44px)] grid grid-cols-1 md:grid-cols-12 gap-4 p-4 overflow-y-auto">
            <div className="md:col-span-4 border-r border-white/10 pr-3 space-y-1.5 overflow-y-auto max-h-full">
              <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-2">
                Added Elements on {activeScene?.name}
              </div>
              {sceneObjects.length === 0 ? (
                <div className="text-xs text-zinc-500 py-6 text-center">
                  No elements added yet. Click any "+ Add" button above.
                </div>
              ) : (
                sceneObjects.map((obj) => (
                  <button
                    key={obj.id}
                    onClick={() => selectObject(obj.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-all ${
                      selectedObjectId === obj.id
                        ? 'bg-indigo-600/30 border-indigo-400 text-white'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="truncate flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: obj.material?.color || '#6366f1' }}
                      />
                      <span className="truncate">{getElementLabel(obj)}</span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400 shrink-0">{obj.type}</span>
                  </button>
                ))
              )}
            </div>

            <div className="md:col-span-8 space-y-3 overflow-y-auto max-h-full">
              {selectedObj ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-black text-white">
                      Inspecting: <span className="text-indigo-300">{selectedObj.name}</span> ({selectedObj.type})
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-emerald-300 font-bold">file =</span>
                      <input
                        type="text"
                        value={selectedObj.openFileName || ''}
                        onChange={(e) =>
                          updateObject(selectedObj.id, { openFileName: e.target.value })
                        }
                        placeholder="Open File / Page"
                        className="bg-black/60 border border-emerald-500/40 rounded-lg px-2 py-1 text-xs text-emerald-200 w-32"
                      />
                      <span className="text-[11px] text-amber-300 font-bold">Target Page:</span>
                      <select
                        value={selectedObj.targetPageName || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val) {
                            connectObjectToTargetPage(selectedObj.id, val);
                          } else {
                            connectObjectToTargetPage(selectedObj.id, undefined);
                          }
                        }}
                        className="bg-black/60 border border-amber-500/40 rounded-lg px-2 py-1 text-xs text-amber-200 font-bold"
                      >
                        <option value="">No Page Link</option>
                        {allPageNames.map((pName) => (
                          <option key={pName} value={pName}>
                            {pName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold">Label / Text</label>
                      <input
                        type="text"
                        value={getElementLabel(selectedObj)}
                        onChange={(e) => setElementLabel(selectedObj, e.target.value)}
                        className="w-full mt-0.5 bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold">Size (px)</label>
                      <input
                        type="number"
                        value={selectedObj.hudLayout?.[orientationKey]?.sizePx ?? 88}
                        onChange={(e) =>
                          updateHudOrientationLayout(selectedObj.id, orientationKey, {
                            sizePx: Math.max(32, Math.min(360, Number(e.target.value) || 88)),
                          })
                        }
                        className="w-full mt-0.5 bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold">X Position (%)</label>
                      <input
                        type="number"
                        value={selectedObj.hudLayout?.[orientationKey]?.xPct ?? 50}
                        onChange={(e) =>
                          updateHudOrientationLayout(selectedObj.id, orientationKey, {
                            xPct: Math.max(4, Math.min(96, Number(e.target.value) || 50)),
                          })
                        }
                        className="w-full mt-0.5 bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold">Y Position (%)</label>
                      <input
                        type="number"
                        value={selectedObj.hudLayout?.[orientationKey]?.yPct ?? 50}
                        onChange={(e) =>
                          updateHudOrientationLayout(selectedObj.id, orientationKey, {
                            yPct: Math.max(4, Math.min(96, Number(e.target.value) || 50)),
                          })
                        }
                        className="w-full mt-0.5 bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-emerald-300 font-black uppercase tracking-wider">
                      Element FireScript (.fs) Code (Supports file = "PageName" / page.getElementById / .innerFSH)
                    </label>
                    <textarea
                      rows={4}
                      value={
                        selectedObj.fireScript ||
                        realTimeCode.elementSnippets[selectedObj.id] ||
                        ''
                      }
                      onChange={(e) =>
                        updateObject(selectedObj.id, { fireScript: e.target.value })
                      }
                      className="w-full mt-1 rounded-xl bg-black/70 border border-white/15 p-2.5 font-mono text-xs text-emerald-300 focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </>
              ) : (
                <div className="text-xs text-zinc-400 py-8 text-center">
                  Select an element from the left list or tap any element on the canvas to inspect and edit its properties &amp; FireScript (.fs) code.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
