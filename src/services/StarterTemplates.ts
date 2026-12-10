import { createFirebaseCodeEditorFiles } from './AppQuizCodeAndFsService';
import { createGameObjectFromAsset, GENERATED_2D_ASSETS } from './AssetService';
import { createInitialProject } from './ProjectService';
import type { GameObject } from '../types/object';
import type { ProjectData, SceneType } from '../types/scene';

export interface StarterTemplateMeta {
  id: string;
  title: string;
  subtitle: string;
  mode: SceneType;
  category: string;
  logoUrl: string;
}

export const STARTER_TEMPLATES: StarterTemplateMeta[] = [
  {
    id: 'tpl_firebase_code_editor',
    title: 'Firebase Code (.fsh + .fsc + .fs)',
    subtitle: 'Complete 3-file Firebase Code Editor project using .fsh layout, .fsc (= and ,) styling & .fs cloud logic.',
    mode: 'code_editor',
    category: 'Firebase Cloud',
    logoUrl: GENERATED_2D_ASSETS.arenaBackdrop,
  },
  {
    id: 'tpl_firebase_2d_game',
    title: 'Firebase 2D High Score Game',
    subtitle: '2D game with coin/score counter, Firebase Cloud Save & Top Leaderboard sync.',
    mode: '2d',
    category: 'Firebase Cloud',
    logoUrl: GENERATED_2D_ASSETS.heroSprite,
  },
  {
    id: 'tpl_firebase_3d_game',
    title: 'Firebase 3D Checkpoint Save',
    subtitle: '3D world that saves & loads player position, checkpoint & unlocked items from Firebase.',
    mode: '3d',
    category: 'Firebase Cloud',
    logoUrl: GENERATED_2D_ASSETS.guardSprite,
  },
  {
    id: 'tpl_firebase_data_video_app',
    title: 'Firebase Data & Video App',
    subtitle: 'Fetches video playlist & feed items from Firebase with Video Player, Upload list & Fullscreen Zoom.',
    mode: 'create_app',
    category: 'Firebase Cloud',
    logoUrl: GENERATED_2D_ASSETS.arenaBackdrop,
  },
  {
    id: 'tpl_firebase_quiz_score',
    title: 'Firebase Live Quiz & Score Calc',
    subtitle: 'Loads quiz questions from Firebase and calculates Correct, Wrong, Accuracy %, Streak Bonus & Total Score.',
    mode: 'quiz_game',
    category: 'Firebase Cloud',
    logoUrl: GENERATED_2D_ASSETS.heroSprite,
  },
  {
    id: 'tpl_instagram_social_2d',
    title: 'Instagram-Style 2D Social App',
    subtitle: 'Top Navbar, Middle Scrolling Stories/Posts, Photo/Video Upload, Like/Notification & Bottom Navbar.',
    mode: 'create_app',
    category: 'Social & Media',
    logoUrl: GENERATED_2D_ASSETS.heroSprite,
  },
  {
    id: 'tpl_youtube_video_app',
    title: 'YouTube-Style Video App',
    subtitle: 'Main Video Player + Fullscreen Zoom button + Uploaded video list underneath + Middle recommendation feed.',
    mode: 'create_app',
    category: 'Social & Media',
    logoUrl: GENERATED_2D_ASSETS.arenaBackdrop,
  },
  {
    id: 'tpl_2d_hill_climb',
    title: '2D Hill Climb Racing',
    subtitle: '2D vehicle on hill road blocks with Gas/Brake controls, coin pickups, fuel HUD & jump ramps.',
    mode: '2d',
    category: '2D Racing',
    logoUrl: GENERATED_2D_ASSETS.guardSprite,
  },
  {
    id: 'tpl_3d_ff_lobby',
    title: '3D Squad Lobby (Free Fire Style)',
    subtitle: 'Built-in 3D Squad Podium, Hero & Teammate, 3D Sports Car, Neon Spotlight, START MATCH & Notifications.',
    mode: '3d',
    category: '3D Lobby',
    logoUrl: GENERATED_2D_ASSETS.heroSprite,
  },
  {
    id: 'tpl_2d_runner',
    title: '2D Runner',
    subtitle: 'Jump physics, ground landing events, endless scrolling backdrop & obstacle hits.',
    mode: '2d',
    category: '2D Action',
    logoUrl: GENERATED_2D_ASSETS.heroSprite,
  },
  {
    id: 'tpl_3d_explorer',
    title: '3D Explorer',
    subtitle: 'Endless open-world loop terrain, dynamic sky/weather, and Loop_Camera follow.',
    mode: '3d',
    category: 'Open World',
    logoUrl: GENERATED_2D_ASSETS.arenaBackdrop,
  },
  {
    id: 'tpl_login_lobby',
    title: 'Login + Lobby Demo',
    subtitle: 'FireScript api.get profile check, error recovery, screen HUD & scene shift.',
    mode: '3d',
    category: 'Multiplayer',
    logoUrl: GENERATED_2D_ASSETS.heroSprite,
  },
  {
    id: 'tpl_joystick_explain',
    title: 'Joystick Explain',
    subtitle: 'Interactive guide showing joystick.axis, Run_Btn speed boost & Jump_Btn.',
    mode: '3d',
    category: 'Tutorial',
    logoUrl: GENERATED_2D_ASSETS.guardSprite,
  },
  {
    id: 'tpl_3d_fps',
    title: '3D FPS Game',
    subtitle: 'Scope zoom camera, enemy tags, Fire projectile spawning & hit destroy.',
    mode: '3d',
    category: 'Shooter',
    logoUrl: GENERATED_2D_ASSETS.guardSprite,
  },
  {
    id: 'tpl_rpg_game',
    title: 'RPG Game',
    subtitle: 'Quest NPC dialogue, Inventory panel toggle, evening atmosphere & XP counter.',
    mode: '3d',
    category: 'Adventure',
    logoUrl: GENERATED_2D_ASSETS.arenaBackdrop,
  },
  {
    id: 'tpl_gk_quiz',
    title: 'GK Quiz Master',
    subtitle: 'Multi-level general knowledge quiz with 4 options, scoring & leaderboard sync.',
    mode: 'quiz_game',
    category: 'Quiz Game',
    logoUrl: GENERATED_2D_ASSETS.heroSprite,
  },
  {
    id: 'tpl_logo_trivia',
    title: 'Logo Trivia',
    subtitle: 'Visual trivia template with hints, multi-level questions & Reward Ad coins.',
    mode: 'quiz_game',
    category: 'Quiz Game',
    logoUrl: GENERATED_2D_ASSETS.guardSprite,
  },
  {
    id: 'tpl_creator_app',
    title: 'Custom Creator App',
    subtitle: 'Clean app canvas with 3-line Navigation Drawer, custom buttons & page shifting.',
    mode: 'create_app',
    category: 'App Builder',
    logoUrl: GENERATED_2D_ASSETS.arenaBackdrop,
  },
  {
    id: 'tpl_quiz_pro',
    title: 'Quiz & Leaderboard Pro',
    subtitle: 'Full Quiz game paired with auto-linked Leaderboard page & AdMob reward flow.',
    mode: 'quiz_game',
    category: 'Quiz + App',
    logoUrl: GENERATED_2D_ASSETS.heroSprite,
  },
];

export function buildProjectFromStarterTemplate(templateId: string): {
  meta: StarterTemplateMeta;
  projectData: ProjectData;
} {
  const meta = STARTER_TEMPLATES.find((t) => t.id === templateId) ?? STARTER_TEMPLATES[0];
  const project = createInitialProject();
  project.id = `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  project.name = meta.title.replace(/[^a-zA-Z0-9]+/g, '_');

  const scene3d = project.scenes.find((s) => s.type === '3d') ?? project.scenes[0];
  const scene2d = project.scenes.find((s) => s.type === '2d' && !s.isHudScene) ?? project.scenes[0];

  if (meta.id === 'tpl_2d_runner') {
    project.activeSceneId = scene2d.id;
    const bg = scene2d.objects.find((o) => o.type === 'background_2d');
    if (bg) {
      bg.endlessLoop = true;
      bg.loopScrollSpeed = 120;
    }
    const hero2d = scene2d.objects.find((o) => o.id === 'hero_2d');
    if (hero2d) {
      hero2d.useGravity = true;
      hero2d.tag = 'Player';
      hero2d.fireScript = `On start :\n  speed = 7p\n  Score = "0"\n  Show on screen = "2D Runner · Tap JUMP"\n;\n\nOn joystick move :\n  move direction = joystick.axis\n  move speed = speed\n;\n\nOn button press "Jump_Btn_2D" :\n  jump height = 5p\n  play anim = "Jump"\n  play audio = "Jump"\n;\n\nOn land :\n  play anim = "Walk"\n;\n\nOn hit "Cyber_Guard" :\n  play audio = "Alert"\n  Show on screen = "Hit Obstacle! Recover & Jump!"\n;`;
    }
    const guard2d = scene2d.objects.find((o) => o.id === 'guard_2d');
    if (guard2d) {
      guard2d.tag = 'Enemy';
      guard2d.fireScript = `On start :\n  move forward = 14p\n  wait = 1.4s\n  turn right = 180d\n  loop = forever\n;`;
    }
  } else if (meta.id === 'tpl_3d_explorer') {
    project.activeSceneId = scene3d.id;
    scene3d.lightingSettings.skyPreset = 'evening';
    scene3d.lightingSettings.skyColor = '#312E81';
    scene3d.lightingSettings.fogColor = '#1E1B4B';
    scene3d.lightingSettings.weatherEnabled = true;
    scene3d.lightingSettings.weatherPreset = 'autumn';
    const pylon = scene3d.objects.find((o) => o.type === 'environment_3d');
    if (pylon) {
      pylon.endlessLoop = true;
      pylon.loopAxis = 'z';
      pylon.loopSegmentLength = 12;
    }
    const groundPlane: GameObject = {
      id: 'plane_explore_road',
      name: 'Endless_Road',
      type: 'plane',
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 2.5, y: 1, z: 3 },
      material: {
        color: '#334155',
        roughness: 0.72,
        metalness: 0.25,
        opacity: 1,
        emissive: '#000000',
        emissiveIntensity: 0,
        smoothingAngle: 30,
        segments: 8,
        pivotMode: 'bottom',
      },
      fireScript: `On start :\n  loop map = self\n;`,
      attachedTo: null,
      animationId: null,
      visible: true,
      zIndex: 1,
      endlessLoop: true,
      loopAxis: 'z',
      loopSegmentLength: 12,
    };
    scene3d.objects.push(groundPlane);
    const hero = scene3d.objects.find((o) => o.id === 'char_hero');
    if (hero) {
      hero.fireScript = `On start :\n  speed = 7p\n  sky = "Evening"\n  weather = "Autumn"\n  Show on screen = "3D Explorer · Endless Road"\n;\n\nOn joystick move :\n  move direction = joystick.axis\n  move speed = speed\n;\n\nOn button press "Jump_Btn" :\n  jump height = 4p\n  play anim = "Jump"\n;`;
    }
  } else if (meta.id === 'tpl_login_lobby') {
    project.activeSceneId = scene3d.id;
    scene2d.name = 'Match_Arena';
    const hero = scene3d.objects.find((o) => o.id === 'char_hero');
    if (hero) {
      hero.fireScript = `On start :\n  url = "https://api.mygame.com/v1/profile"\n  api.get = "user_data"\n  Show on screen = "Checking player profile..."\n  return;\n\nOn api success :\n  Profile = back\n  Show on screen = "Welcome " + Profile.name\n;\n\nOn api error :\n  Err = back\n  Show on screen = "Offline Lobby Ready (" + Err + ")"\n;\n\nOn button press "Jump_Btn" :\n  shift scene = "Match_Arena"\n;`;
    }
  } else if (meta.id === 'tpl_joystick_explain') {
    project.activeSceneId = scene3d.id;
    const hero = scene3d.objects.find((o) => o.id === 'char_hero');
    if (hero) {
      hero.fireScript = `On start :\n  speed = 6p\n  Show on screen = "Drag Joystick · Tap RUN to toggle sprint · Tap FIRE or SKILL"\n;\n\nOn joystick move :\n  move direction = joystick.axis\n  move speed = speed\n;\n\nOn button press "Run_Btn" :\n  speed = 13p\n  play anim = "Sprint"\n  Show on screen = "Auto-Run ON · Tap RUN again to stop"\n;\n\nOn button release "Run_Btn" :\n  speed = 6p\n  play anim = "Idle"\n  Show on screen = "Auto-Run OFF"\n;\n\nOn button press "Jump_Btn" :\n  jump height = 5p\n  play anim = "Jump"\n;\n\nOn button press "Scope_Btn" :\n  camera zoom = 2.65x\n  Show on screen = "Scope OPEN (2.65x) · Tap SCOPE again to close"\n;\n\nOn button release "Scope_Btn" :\n  camera zoom = 1x\n  Show on screen = "Scope CLOSED (1x)"\n;\n\nOn button press "Fire_Btn" :\n  spawn = "Energy_Bolt"\n  play anim = "Attack"\n;\n\nOn button release "Fire_Btn" :\n  play anim = "Idle"\n;\n\nOn button press "Skill_Btn" :\n  speed = 15p\n  jump height = 4.5p\n  play anim = "Spin_Attack"\n  spawn = "Energy_Bolt"\n  Show on screen = "SKILL: Cyber Nova Surge Activated!"\n;`;
    }
  } else if (meta.id === 'tpl_3d_fps') {
    project.activeSceneId = scene3d.id;
    const hero = scene3d.objects.find((o) => o.id === 'char_hero');
    if (hero) {
      hero.tag = 'Player';
      hero.fireScript = `On start :\n  speed = 6p\n  camera distance = 3.2p\n  camera height = 2.0p\n  Show on screen = "FPS Ready · FIRE shoots · SCOPE zooms · RUN sprints · SKILL nova"\n;\n\nOn joystick move :\n  move direction = joystick.axis\n  move speed = speed\n;\n\nOn button press "Fire_Btn" :\n  spawn = "Energy_Bolt"\n  play anim = "Attack"\n  play audio = "Laser_Shot"\n  Show on screen = "Firing Energy_Bolt (Tap to toggle / Hold to fire)"\n;\n\nOn button release "Fire_Btn" :\n  play anim = "Idle"\n  Show on screen = "Weapon Fire Stopped"\n;\n\nOn button press "Scope_Btn" :\n  camera zoom = 2.65x\n  play audio = "Scope"\n  Show on screen = "Tactical Scope OPEN (2.65x) · Tap SCOPE to close"\n;\n\nOn button release "Scope_Btn" :\n  camera zoom = 1x\n  Show on screen = "Tactical Scope CLOSED (1.0x)"\n;\n\nOn button press "Run_Btn" :\n  speed = 12p\n  play anim = "Sprint"\n  Show on screen = "Continuous Run ON (12p) · Tap RUN to stop"\n;\n\nOn button release "Run_Btn" :\n  speed = 5p\n  play anim = "Idle"\n  Show on screen = "Run Stopped"\n;\n\nOn button press "Jump_Btn" :\n  jump height = 4.5p\n  play anim = "Jump"\n;\n\nOn button press "Skill_Btn" :\n  speed = 15p\n  jump height = 4.5p\n  play anim = "Spin_Attack"\n  spawn = "Energy_Bolt"\n  Show on screen = "SKILL: Cyber Nova Surge (3x Plasma Burst + 15p Dash)"\n;`;
    }
    const guard = scene3d.objects.find((o) => o.id === 'enemy_guard');
    if (guard) {
      guard.tag = 'Enemy';
      guard.fireScript = `On start :\n  tag = "Enemy"\n  move forward = 6p\n  wait = 1.2s\n  turn right = 180d\n  loop = forever\n;\n\nOn hit "Energy_Bolt" :\n  play audio = "Alert"\n  destroy = self\n;`;
    }
    const boltPrefab: GameObject = {
      id: 'prefab_bolt',
      name: 'Energy_Bolt',
      type: 'sphere',
      position: { x: 0, y: 1, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 0.45, y: 0.45, z: 0.45 },
      material: {
        color: '#22D3EE',
        roughness: 0.2,
        metalness: 0.8,
        opacity: 1,
        emissive: '#06B6D4',
        emissiveIntensity: 1.5,
        smoothingAngle: 30,
        segments: 12,
        pivotMode: 'center',
      },
      fireScript: `On start :\n  speed = 18p\n  move forward = 24p\n  wait = 1.4s\n  destroy = self\n;`,
      attachedTo: null,
      animationId: null,
      visible: true,
      zIndex: 12,
      tag: 'Projectile',
    };
    project.prefabs = [boltPrefab];
  } else if (meta.id === 'tpl_rpg_game') {
    project.activeSceneId = scene3d.id;
    scene3d.lightingSettings.skyPreset = 'evening';
    scene3d.lightingSettings.skyColor = '#312E81';
    const hero = scene3d.objects.find((o) => o.id === 'char_hero');
    if (hero) {
      hero.fireScript = `On start :\n  speed = 5p\n  sky = "Evening"\n  Show on screen = "RPG Quest · Approach Elder Guard or press JUMP for Inventory"\n;\n\nOn joystick move :\n  move direction = joystick.axis\n  move speed = speed\n;\n\nOn button press "Jump_Btn" :\n  open = "Inventory"\n;\n\nOn hit "Cyber_Guard" :\n  send message = "QuestStart"\n;`;
    }
    const guard = scene3d.objects.find((o) => o.id === 'enemy_guard');
    if (guard) {
      guard.name = 'Quest_Elder';
      guard.fireScript = `On message "QuestStart" :\n  Speak = "Greetings Hero! Find the Relay Pylon before nightfall."\n  Show on screen = "Quest: Inspect the Relay Pylon"\n;`;
    }
  } else if (
    meta.id === 'tpl_gk_quiz' ||
    meta.id === 'tpl_logo_trivia' ||
    meta.id === 'tpl_quiz_pro'
  ) {
    const quizSceneId = `scene_quiz_${Date.now().toString(36)}`;
    const lbSceneId = `scene_lb_${Date.now().toString(36)}`;
    const quizScene = {
      id: quizSceneId,
      name: 'Quiz_Arena',
      type: 'quiz_game' as const,
      aspectRatio: '9:16' as const,
      customAspect: [9, 16] as [number, number],
      objects: [],
      quizData: {
        levels: ['Level 1', 'Level 2'],
        activeLevel: 'Level 1',
        questions:
          meta.id === 'tpl_logo_trivia'
            ? [
                {
                  id: 'q_logo_1',
                  level: 'Level 1',
                  question: 'Which game studio engine runs FireScript + 2D/3D scenes?',
                  options: ['Dark Create', 'BlockPad', 'SimpleText', 'Paint2D'],
                  correctIndex: 0,
                  points: 20,
                },
                {
                  id: 'q_logo_2',
                  level: 'Level 2',
                  question: 'Which command transitions cleanly to another page?',
                  options: ['move forward = 2p', 'shift page = "Leaderboard"', 'stop', 'wait = 1s'],
                  correctIndex: 1,
                  points: 30,
                },
              ]
            : [
                {
                  id: 'q_gk_1',
                  level: 'Level 1',
                  question: 'Which planet is known as the Red Planet?',
                  options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
                  correctIndex: 1,
                  points: 10,
                },
                {
                  id: 'q_gk_2',
                  level: 'Level 1',
                  question: 'What is the speed of light approximately?',
                  options: ['300,000 km/s', '150,000 km/s', '30,000 km/s', '1,000 km/s'],
                  correctIndex: 0,
                  points: 15,
                },
                {
                  id: 'q_gk_3',
                  level: 'Level 2',
                  question: 'Who developed the theory of general relativity?',
                  options: ['Isaac Newton', 'Albert Einstein', 'Nikola Tesla', 'Galileo'],
                  correctIndex: 1,
                  points: 25,
                },
              ],
      },
      appSections:
        meta.id === 'tpl_quiz_pro'
          ? [{ id: 'sec_lb', title: 'Leaderboard', targetPageId: lbSceneId, targetPageName: 'Leaderboard' }]
          : [],
      leaderboardEntries: [
        { id: 'lb_1', playerName: 'DarkHero', score: 150, level: 'Level 2', updatedAt: new Date().toISOString() },
        { id: 'lb_2', playerName: 'QuizPro', score: 95, level: 'Level 1', updatedAt: new Date().toISOString() },
      ],
      cameraSettings: structuredClone(scene3d.cameraSettings),
      lightingSettings: structuredClone(scene3d.lightingSettings),
      background2D: { color: '#0B1120', gradientBottom: '#1E1B4B', gridVisible: false },
    };

    const lbScene = {
      id: lbSceneId,
      name: 'Leaderboard',
      type: 'create_app' as const,
      aspectRatio: '9:16' as const,
      customAspect: [9, 16] as [number, number],
      objects: [
        {
          id: 'lb_widget_tpl',
          name: 'Leaderboard_Board',
          type: 'leaderboard_widget' as const,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          material: {
            color: '#0F172A',
            roughness: 0.4,
            metalness: 0.1,
            opacity: 0.96,
            emissive: '#F59E0B',
            emissiveIntensity: 0.15,
            smoothingAngle: 30,
            segments: 4,
            pivotMode: 'center' as const,
          },
          textContent: 'Top Players Leaderboard',
          textColor: '#F8FAFC',
          fireScript: `On start :\n  Show on screen = "Leaderboard Ready"\n;`,
          attachedTo: null,
          animationId: null,
          visible: true,
          zIndex: 20,
          hudLayout: {
            portrait: { placed: true, xPct: 50, yPct: 52, sizePx: 260, opacity: 1, rotation: 0 },
            landscape: { placed: true, xPct: 50, yPct: 52, sizePx: 300, opacity: 1, rotation: 0 },
            deadZone: 0,
            label: 'Leaderboard',
          },
        },
      ],
      appSections: [],
      leaderboardEntries: quizScene.leaderboardEntries,
      cameraSettings: structuredClone(scene3d.cameraSettings),
      lightingSettings: structuredClone(scene3d.lightingSettings),
      background2D: { color: '#0F172A', gradientBottom: '#1E293B', gridVisible: false },
    };

    project.scenes = meta.id === 'tpl_quiz_pro' ? [quizScene, lbScene] : [quizScene];
    project.activeSceneId = quizScene.id;
  } else if (meta.id === 'tpl_creator_app') {
    const appHomeId = `scene_app_home_${Date.now().toString(36)}`;
    const appProfileId = `scene_app_prof_${Date.now().toString(36)}`;
    const homeScene = {
      id: appHomeId,
      name: 'Home_Page',
      type: 'create_app' as const,
      aspectRatio: '9:16' as const,
      customAspect: [9, 16] as [number, number],
      objects: [
        {
          id: 'app_title_1',
          name: 'Header_Title',
          type: 'app_text' as const,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          material: {
            color: '#1E293B',
            roughness: 0.4,
            metalness: 0,
            opacity: 1,
            emissive: '#000000',
            emissiveIntensity: 0,
            smoothingAngle: 30,
            segments: 4,
            pivotMode: 'center' as const,
          },
          textContent: 'Creator Studio Hub',
          textColor: '#F8FAFC',
          fireScript: '',
          attachedTo: null,
          animationId: null,
          visible: true,
          zIndex: 20,
          hudLayout: {
            portrait: { placed: true, xPct: 50, yPct: 24, sizePx: 220, opacity: 1, rotation: 0 },
            landscape: { placed: true, xPct: 50, yPct: 24, sizePx: 240, opacity: 1, rotation: 0 },
            deadZone: 0,
            label: 'Creator Studio Hub',
          },
        },
        {
          id: 'app_btn_nav',
          name: 'Open_Profile_Btn',
          type: 'app_button' as const,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          material: {
            color: '#3B82F6',
            roughness: 0.4,
            metalness: 0,
            opacity: 1,
            emissive: '#3B82F6',
            emissiveIntensity: 0.2,
            smoothingAngle: 30,
            segments: 4,
            pivotMode: 'center' as const,
          },
          textContent: 'Open Profile',
          textColor: '#FFFFFF',
          targetPageName: 'Profile_Page',
          fireScript: `On click :\n  shift page = "Profile_Page"\n;`,
          attachedTo: null,
          animationId: null,
          visible: true,
          zIndex: 22,
          hudLayout: {
            portrait: { placed: true, xPct: 50, yPct: 56, sizePx: 170, opacity: 1, rotation: 0 },
            landscape: { placed: true, xPct: 50, yPct: 56, sizePx: 190, opacity: 1, rotation: 0 },
            deadZone: 0,
            label: 'Open Profile',
          },
        },
      ],
      appSections: [
        { id: 'sec_home_prof', title: 'Profile Page', targetPageId: appProfileId, targetPageName: 'Profile_Page' },
      ],
      cameraSettings: structuredClone(scene3d.cameraSettings),
      lightingSettings: structuredClone(scene3d.lightingSettings),
      background2D: { color: '#0F172A', gradientBottom: '#1E293B', gridVisible: false },
    };
    const profileScene = {
      id: appProfileId,
      name: 'Profile_Page',
      type: 'create_app' as const,
      aspectRatio: '9:16' as const,
      customAspect: [9, 16] as [number, number],
      objects: [
        {
          id: 'app_btn_back',
          name: 'Back_Home_Btn',
          type: 'app_button' as const,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          material: {
            color: '#10B981',
            roughness: 0.4,
            metalness: 0,
            opacity: 1,
            emissive: '#10B981',
            emissiveIntensity: 0.2,
            smoothingAngle: 30,
            segments: 4,
            pivotMode: 'center' as const,
          },
          textContent: 'Back to Home',
          textColor: '#FFFFFF',
          targetPageName: 'Home_Page',
          fireScript: `On click :\n  shift page = "Home_Page"\n;`,
          attachedTo: null,
          animationId: null,
          visible: true,
          zIndex: 22,
          hudLayout: {
            portrait: { placed: true, xPct: 50, yPct: 56, sizePx: 170, opacity: 1, rotation: 0 },
            landscape: { placed: true, xPct: 50, yPct: 56, sizePx: 190, opacity: 1, rotation: 0 },
            deadZone: 0,
            label: 'Back to Home',
          },
        },
      ],
      appSections: [
        { id: 'sec_prof_home', title: 'Home', targetPageId: appHomeId, targetPageName: 'Home_Page' },
      ],
      cameraSettings: structuredClone(scene3d.cameraSettings),
      lightingSettings: structuredClone(scene3d.lightingSettings),
      background2D: { color: '#0F172A', gradientBottom: '#1E293B', gridVisible: false },
    };
    project.scenes = [homeScene, profileScene];
    project.activeSceneId = homeScene.id;
  } else if (meta.id === 'tpl_firebase_code_editor') {
    const codeScene = project.scenes.find((s) => s.type === 'code_editor');
    const fbFiles = createFirebaseCodeEditorFiles('Firebase Cloud Studio');
    if (codeScene) {
      codeScene.name = 'Firebase_Code_Workspace';
      codeScene.codeFiles = fbFiles;
      codeScene.activeCodeFileId = fbFiles[0]?.id;
      project.activeSceneId = codeScene.id;
    } else {
      const newCodeSceneId = `scene_code_fb_${Date.now().toString(36)}`;
      project.scenes.push({
        id: newCodeSceneId,
        name: 'Firebase_Code_Workspace',
        type: 'code_editor',
        aspectRatio: '16:9',
        customAspect: [16, 9],
        objects: [],
        codeFiles: fbFiles,
        activeCodeFileId: fbFiles[0]?.id,
        cameraSettings: structuredClone(scene3d.cameraSettings),
        lightingSettings: structuredClone(scene3d.lightingSettings),
        background2D: { color: '#090D16', gradientBottom: '#111827', gridVisible: false },
      });
      project.activeSceneId = newCodeSceneId;
    }
  } else if (meta.id === 'tpl_firebase_2d_game') {
    project.activeSceneId = scene2d.id;
    scene2d.name = 'Firebase_2D_Arena';
    const hero2d = scene2d.objects.find((o) => o.id === 'hero_2d');
    if (hero2d) {
      hero2d.useGravity = true;
      hero2d.tag = 'Player';
      hero2d.fireScript = [
        `# 2D Game Firebase High Score & Cloud Leaderboard`,
        `On start :`,
        `  speed = 8p`,
        `  Score = 1450`,
        `  firebaseConfig = { projectId = "YOUR_FIREBASE_PROJECT_ID", collection = "scores_2d" }`,
        `  Show on screen = "Firebase 2D Game · Collect Coins & Tap JUMP to Save Score to Firebase"`,
        `;`,
        ``,
        `On joystick move :`,
        `  move direction = joystick.axis`,
        `  move speed = speed`,
        `;`,
        ``,
        `On button press "Jump_Btn_2D" :`,
        `  jump height = 5.5p`,
        `  play anim = "Jump"`,
        `  Show on screen = "Firebase Cloud Save: High Score 1850 pts Synced!"`,
        `;`,
      ].join('\n');
    }
    const coinOrb = createGameObjectFromAsset('sphere_2d', 'Firebase_Score_Coin', 1);
    coinOrb.position = { x: 2.2, y: 0.6, z: 0 };
    coinOrb.material.color = '#F59E0B';
    coinOrb.openFileName = 'firebase_logic.fs';
    coinOrb.fireScript = `On hit "Hero_2D" :\n  Show on screen = "+200 Coins Synced to Firebase Leaderboard!"\n;`;
    scene2d.objects.push(coinOrb);
  } else if (meta.id === 'tpl_firebase_3d_game') {
    project.activeSceneId = scene3d.id;
    scene3d.name = 'Firebase_3D_World';
    scene3d.lightingSettings.skyPreset = 'evening';
    const hero3d = scene3d.objects.find((o) => o.id === 'char_hero');
    if (hero3d) {
      hero3d.fireScript = [
        `# 3D Game Firebase World State & Checkpoint Save`,
        `On start :`,
        `  speed = 7p`,
        `  checkpoint = "Cyber_Tower_Stage_2"`,
        `  Show on screen = "Firebase 3D World · Checkpoint Loaded: Cyber_Tower_Stage_2"`,
        `;`,
        ``,
        `On joystick move :`,
        `  move direction = joystick.axis`,
        `  move speed = speed`,
        `;`,
        ``,
        `On button press "Jump_Btn" :`,
        `  jump height = 4.5p`,
        `  play anim = "Jump"`,
        `  Show on screen = "Firebase 3D Save: Position & Checkpoint Synced to Cloud!"`,
        `;`,
        ``,
        `On button press "Skill_Btn" :`,
        `  speed = 14p`,
        `  play anim = "Spin_Attack"`,
        `  Show on screen = "Firebase Inventory: Unlocked Cyber Nova Sword Saved!"`,
        `;`,
      ].join('\n');
    }
    const checkpointPad = createGameObjectFromAsset('jump_pad_3d', 'Firebase_Checkpoint_Pad', 1);
    checkpointPad.position = { x: 2.5, y: 0, z: -2.2 };
    checkpointPad.material.color = '#10B981';
    checkpointPad.fireScript = `On hit "Hero_Character" :\n  Show on screen = "Firebase Checkpoint Reached & Saved!"\n;`;
    scene3d.objects.push(checkpointPad);
  } else if (meta.id === 'tpl_firebase_data_video_app') {
    const appId = `scene_fb_video_${Date.now().toString(36)}`;
    const topNav = createGameObjectFromAsset('app_navbar', 'Firebase_Top_Nav', 0);
    topNav.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 11, sizePx: 335, opacity: 1, rotation: 0 };
    topNav.navItems = [
      { id: 'fbn_1', label: 'Cloud Feed', targetPageName: 'Firebase_Video_Hub' },
      { id: 'fbn_2', label: 'Videos', targetPageName: 'Firebase_Video_Hub' },
      { id: 'fbn_3', label: 'Saved', targetPageName: 'Firebase_Video_Hub' },
    ];

    const mainVideo = createGameObjectFromAsset('app_video_player', 'Firebase_Cloud_Video', 1);
    mainVideo.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 33, sizePx: 310, opacity: 1, rotation: 0 };
    if (mainVideo.mediaConfig) {
      mainVideo.mediaConfig.title = 'Firebase Cloud Stream: FireScript 3D Engine';
      mainVideo.mediaConfig.subtitle = 'Fetched from Firebase Collection "videos" · 24.5K views';
      mainVideo.mediaConfig.uploadedItems = [
        {
          id: 'fb_v_1',
          name: 'firescript_3d_showcase.mp4',
          url: '',
          mediaType: 'video',
          createdAt: 'Firebase Live',
        },
        {
          id: 'fb_v_2',
          name: 'hill_climb_2d_physics.mp4',
          url: '',
          mediaType: 'video',
          createdAt: 'Firebase Live',
        },
      ];
    }

    const fsBtn = createGameObjectFromAsset('app_fullscreen_btn', 'Zoom_Video_Btn', 2);
    fsBtn.textContent = 'Fullscreen Video';
    fsBtn.connectedTargetId = mainVideo.id;
    fsBtn.connectedTargetName = mainVideo.name;
    fsBtn.hudLayout!.portrait = { placed: true, xPct: 28, yPct: 56, sizePx: 145, opacity: 1, rotation: 0 };

    const uploadVidBtn = createGameObjectFromAsset('app_upload_video', 'Upload_Cloud_Video', 3);
    uploadVidBtn.textContent = 'Upload Video';
    uploadVidBtn.hudLayout!.portrait = { placed: true, xPct: 72, yPct: 56, sizePx: 145, opacity: 1, rotation: 0 };

    const scrollFeed = createGameObjectFromAsset('app_scrolling_page', 'Firebase_Data_Feed', 4);
    scrollFeed.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 77, sizePx: 325, opacity: 1, rotation: 0 };
    if (scrollFeed.scrollPageConfig) {
      scrollFeed.scrollPageConfig.heightPx = 170;
      scrollFeed.scrollPageConfig.headerTitle = 'Live Firebase Collection ("videos" & "posts")';
      scrollFeed.scrollPageConfig.items = [
        {
          id: 'fbf_1',
          kind: 'card',
          title: 'Firebase Doc #1: FireScript 3D Showcase',
          subtitle: 'Synced from Firestore · Click Upload Video above to add local files',
          accentColor: '#F59E0B',
        },
        {
          id: 'fbf_2',
          kind: 'card',
          title: 'Firebase Doc #2: 2D Hill Climb Physics',
          subtitle: 'Cloud stream ready · Long-press any element to recolor!',
          accentColor: '#10B981',
        },
      ];
    }

    project.scenes = [
      {
        id: appId,
        name: 'Firebase_Video_Hub',
        type: 'create_app',
        aspectRatio: '9:16',
        customAspect: [9, 16],
        objects: [topNav, mainVideo, fsBtn, uploadVidBtn, scrollFeed],
        appSections: [],
        cameraSettings: structuredClone(scene3d.cameraSettings),
        lightingSettings: structuredClone(scene3d.lightingSettings),
        background2D: { color: '#090D16', gradientBottom: '#111827', gridVisible: false },
      },
    ];
    project.activeSceneId = appId;
  } else if (meta.id === 'tpl_firebase_quiz_score') {
    const quizId = `scene_fb_quiz_${Date.now().toString(36)}`;
    const notifBtn = createGameObjectFromAsset('app_notification_btn', 'Quiz_Cloud_Alert', 0);
    notifBtn.textContent = 'Firebase Status';
    notifBtn.hudLayout!.portrait = { placed: true, xPct: 28, yPct: 88, sizePx: 140, opacity: 1, rotation: 0 };

    const exitBtn = createGameObjectFromAsset('app_exit_btn', 'Exit_Quiz_Btn', 1);
    exitBtn.textContent = 'Reset / Exit';
    exitBtn.hudLayout!.portrait = { placed: true, xPct: 72, yPct: 88, sizePx: 130, opacity: 1, rotation: 0 };

    project.scenes = [
      {
        id: quizId,
        name: 'Firebase_Live_Quiz',
        type: 'quiz_game',
        aspectRatio: '9:16',
        customAspect: [9, 16],
        objects: [notifBtn, exitBtn],
        quizData: {
          levels: ['Level 1', 'Level 2'],
          activeLevel: 'Level 1',
          questions: [
            {
              id: 'fbq_1',
              level: 'Level 1',
              question: 'In FireScript CSS (.fsc), which symbol is used for assignment instead of ":"?',
              options: ['= (Equals)', ': (Colon)', '; (Semicolon)', '-> (Arrow)'],
              correctIndex: 0,
              points: 100,
            },
            {
              id: 'fbq_2',
              level: 'Level 1',
              question: 'Which FireScript (.fs) function selects a page element by its ID?',
              options: [
                'document.getElementById',
                'page.getElementById',
                'window.selectId',
                'html.findId',
              ],
              correctIndex: 1,
              points: 100,
            },
            {
              id: 'fbq_3',
              level: 'Level 1',
              question: 'Which property replaces .innerHTML in FireScript (.fs) for FSH markup?',
              options: ['.innerHTML', '.innerFSH', '.rawHTML', '.fshNode'],
              correctIndex: 1,
              points: 100,
            },
            {
              id: 'fbq_4',
              level: 'Level 2',
              question: 'What happens if you run a Firebase template in Dark Create before adding a projectId?',
              options: [
                'The app crashes',
                'Safe Demo Cloud Mode runs automatically with 0 errors',
                'Screen turns blank',
                'Deletes files',
              ],
              correctIndex: 1,
              points: 150,
            },
          ],
        },
        leaderboardEntries: [
          { id: 'fblb_1', playerName: 'DarkHero', score: 450, level: 'Level 2', updatedAt: new Date().toISOString() },
          { id: 'fblb_2', playerName: 'FlameQueen', score: 325, level: 'Level 1', updatedAt: new Date().toISOString() },
        ],
        cameraSettings: structuredClone(scene3d.cameraSettings),
        lightingSettings: structuredClone(scene3d.lightingSettings),
        background2D: { color: '#0B1120', gradientBottom: '#1E1B4B', gridVisible: false },
      },
    ];
    project.activeSceneId = quizId;
  } else if (meta.id === 'tpl_instagram_social_2d') {
    const igSceneId = `scene_ig_${Date.now().toString(36)}`;
    const topNav = createGameObjectFromAsset('app_navbar', 'Insta_Top_Header', 0);
    topNav.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 10, sizePx: 340, opacity: 1, rotation: 0 };
    topNav.navItems = [
      { id: 'ig_1', label: 'FlameGram', targetPageName: 'Insta_Feed_Page' },
      { id: 'ig_2', label: 'Reels', targetPageName: 'Insta_Feed_Page' },
      { id: 'ig_3', label: 'Messages', targetPageName: 'Insta_Feed_Page' },
    ];

    const uploadPhotoBtn = createGameObjectFromAsset('app_upload_photo', 'Post_Photo_Btn', 1);
    uploadPhotoBtn.textContent = '+ Post Photo';
    uploadPhotoBtn.hudLayout!.portrait = { placed: true, xPct: 28, yPct: 21, sizePx: 145, opacity: 1, rotation: 0 };

    const notifBtn = createGameObjectFromAsset('app_notification_btn', 'Likes_Alert_Btn', 2);
    notifBtn.textContent = '♥ 24 Likes';
    notifBtn.hudLayout!.portrait = { placed: true, xPct: 73, yPct: 21, sizePx: 140, opacity: 1, rotation: 0 };

    const feedScroll = createGameObjectFromAsset('app_scrolling_page', 'Insta_Stories_And_Posts', 3);
    feedScroll.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 54, sizePx: 330, opacity: 1, rotation: 0 };
    if (feedScroll.scrollPageConfig) {
      feedScroll.scrollPageConfig.heightPx = 290;
      feedScroll.scrollPageConfig.headerTitle = 'Stories & Social Feed (Scroll)';
      feedScroll.scrollPageConfig.items = [
        {
          id: 'ig_p1',
          kind: 'card',
          title: '@DarkHero · 3D Squad Lobby Showcase',
          subtitle: '♥ 1,420 likes · Built inside Dark Create 3D Mode',
          accentColor: '#EC4899',
        },
        {
          id: 'ig_p2',
          kind: 'card',
          title: '@FlameQueen · FireScript (.fs + .fsh + .fsc)',
          subtitle: '♥ 980 likes · Tap "+ Post Photo" above to upload your own photo!',
          accentColor: '#8B5CF6',
        },
        {
          id: 'ig_p3',
          kind: 'button',
          title: 'Follow @DarkCreateOfficial',
          subtitle: 'Tap to connect & share your template to Store',
          accentColor: '#3B82F6',
        },
      ];
    }

    const downNav = createGameObjectFromAsset('app_down_navbar', 'Insta_Bottom_Bar', 4);
    downNav.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 91, sizePx: 340, opacity: 1, rotation: 0 };
    downNav.navItems = [
      { id: 'igd_1', label: 'Home', targetPageName: 'Insta_Feed_Page' },
      { id: 'igd_2', label: 'Search', targetPageName: 'Insta_Feed_Page' },
      { id: 'igd_3', label: 'Reels', targetPageName: 'Insta_Feed_Page' },
      { id: 'igd_4', label: 'Profile', targetPageName: 'Insta_Feed_Page' },
    ];

    project.scenes = [
      {
        id: igSceneId,
        name: 'Insta_Feed_Page',
        type: 'create_app',
        aspectRatio: '9:16',
        customAspect: [9, 16],
        objects: [topNav, uploadPhotoBtn, notifBtn, feedScroll, downNav],
        appSections: [],
        cameraSettings: structuredClone(scene3d.cameraSettings),
        lightingSettings: structuredClone(scene3d.lightingSettings),
        background2D: { color: '#090C15', gradientBottom: '#1E1B4B', gridVisible: false },
      },
    ];
    project.activeSceneId = igSceneId;
  } else if (meta.id === 'tpl_youtube_video_app') {
    const ytSceneId = `scene_yt_${Date.now().toString(36)}`;
    const topNav = createGameObjectFromAsset('app_navbar', 'FireTube_Navbar', 0);
    topNav.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 9, sizePx: 340, opacity: 1, rotation: 0 };
    topNav.navItems = [
      { id: 'yt_1', label: 'FireTube', targetPageName: 'YouTube_Watch_Page' },
      { id: 'yt_2', label: 'Trending', targetPageName: 'YouTube_Watch_Page' },
      { id: 'yt_3', label: 'Subscriptions', targetPageName: 'YouTube_Watch_Page' },
    ];

    const videoPlayer = createGameObjectFromAsset('app_video_player', 'Main_YouTube_Player', 1);
    videoPlayer.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 31, sizePx: 325, opacity: 1, rotation: 0 };
    if (videoPlayer.mediaConfig) {
      videoPlayer.mediaConfig.title = 'Dark Create 3D & FireScript Official Trailer (4K)';
      videoPlayer.mediaConfig.subtitle = '142K views · Upload videos below or click Fullscreen Zoom';
      videoPlayer.mediaConfig.uploadedItems = [
        {
          id: 'yt_up_1',
          name: 'dark_create_official_trailer.mp4',
          url: '',
          mediaType: 'video',
          createdAt: 'Preloaded',
        },
      ];
    }

    const zoomBtn = createGameObjectFromAsset('app_fullscreen_btn', 'Fullscreen_Video_Zoom', 2);
    zoomBtn.textContent = 'Fullscreen Zoom';
    zoomBtn.connectedTargetId = videoPlayer.id;
    zoomBtn.connectedTargetName = videoPlayer.name;
    zoomBtn.hudLayout!.portrait = { placed: true, xPct: 28, yPct: 54, sizePx: 148, opacity: 1, rotation: 0 };

    const uploadVidBtn = createGameObjectFromAsset('app_upload_video', 'Upload_New_Video_Btn', 3);
    uploadVidBtn.textContent = 'Upload Video';
    uploadVidBtn.hudLayout!.portrait = { placed: true, xPct: 72, yPct: 54, sizePx: 145, opacity: 1, rotation: 0 };

    const upNextScroll = createGameObjectFromAsset('app_scrolling_page', 'Up_Next_Videos_List', 4);
    upNextScroll.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 74, sizePx: 330, opacity: 1, rotation: 0 };
    if (upNextScroll.scrollPageConfig) {
      upNextScroll.scrollPageConfig.heightPx = 160;
      upNextScroll.scrollPageConfig.headerTitle = 'Up Next · Recommended Videos';
      upNextScroll.scrollPageConfig.items = [
        {
          id: 'yt_rec_1',
          kind: 'card',
          title: 'How to Build a 3D Free Fire Lobby in Dark Create',
          subtitle: '58K views · 12 mins',
          accentColor: '#EF4444',
        },
        {
          id: 'yt_rec_2',
          kind: 'card',
          title: 'FireScript (.fs) + FSH (.fsh) + FSC (.fsc) Full Crash Course',
          subtitle: '94K views · 18 mins',
          accentColor: '#F59E0B',
        },
      ];
    }

    const downNav = createGameObjectFromAsset('app_down_navbar', 'FireTube_Bottom_Bar', 5);
    downNav.hudLayout!.portrait = { placed: true, xPct: 50, yPct: 92, sizePx: 340, opacity: 1, rotation: 0 };

    project.scenes = [
      {
        id: ytSceneId,
        name: 'YouTube_Watch_Page',
        type: 'create_app',
        aspectRatio: '9:16',
        customAspect: [9, 16],
        objects: [topNav, videoPlayer, zoomBtn, uploadVidBtn, upNextScroll, downNav],
        appSections: [],
        cameraSettings: structuredClone(scene3d.cameraSettings),
        lightingSettings: structuredClone(scene3d.lightingSettings),
        background2D: { color: '#090A0F', gradientBottom: '#18181B', gridVisible: false },
      },
    ];
    project.activeSceneId = ytSceneId;
  } else if (meta.id === 'tpl_2d_hill_climb') {
    project.activeSceneId = scene2d.id;
    scene2d.name = 'Hill_Climb_2D_Track';
    const bg = scene2d.objects.find((o) => o.type === 'background_2d');
    if (bg) {
      bg.endlessLoop = true;
      bg.loopScrollSpeed = 140;
    }

    const hero2d = scene2d.objects.find((o) => o.id === 'hero_2d');
    if (hero2d) {
      hero2d.name = 'Hill_Racer_2D';
      hero2d.useGravity = true;
      hero2d.tag = 'Player';
      hero2d.position = { x: -3.2, y: 0.4, z: 0 };
      hero2d.fireScript = [
        `# 2D Hill Climb Racing Physics & Fuel/Coin HUD`,
        `On start :`,
        `  speed = 9p`,
        `  Fuel = "100%"`,
        `  Coins = "250"`,
        `  Show on screen = "2D Hill Climb Racing · Use Joystick/Run for GAS & Jump for Turbo Hop!"`,
        `;`,
        ``,
        `On joystick move :`,
        `  move direction = joystick.axis`,
        `  move speed = speed`,
        `;`,
        ``,
        `On button press "Run_Btn" :`,
        `  speed = 15p`,
        `  Show on screen = "GAS PEDAL BOOST (15p) · Climbing Hill!"`,
        `;`,
        ``,
        `On button release "Run_Btn" :`,
        `  speed = 7p`,
        `  Show on screen = "Cruising (7p)"`,
        `;`,
        ``,
        `On button press "Jump_Btn_2D" :`,
        `  jump height = 5.5p`,
        `  play anim = "Jump"`,
        `  Show on screen = "Turbo Hill Jump!"`,
        `;`,
      ].join('\n');
    }

    const hillRoad1 = createGameObjectFromAsset('road_2d', 'Hill_Road_Segment_1', 1);
    hillRoad1.position = { x: -2.0, y: -1.4, z: 0 };
    hillRoad1.scale = { x: 2.2, y: 0.7, z: 1 };

    const hillRoad2 = createGameObjectFromAsset('road_2d', 'Hill_Slope_Segment_2', 2);
    hillRoad2.position = { x: 1.5, y: -0.9, z: 0 };
    hillRoad2.rotation = { x: 0, y: 0, z: 12 };
    hillRoad2.scale = { x: 2.2, y: 0.7, z: 1 };

    const jumpPad = createGameObjectFromAsset('jump_pad_2d', 'Hill_Turbo_Ramp', 3);
    jumpPad.position = { x: 3.4, y: -0.4, z: 0 };

    const fuelCan = createGameObjectFromAsset('box_2d', 'Fuel_Canister_Pickup', 4);
    fuelCan.position = { x: 0.5, y: 0.2, z: 0 };
    fuelCan.material.color = '#EF4444';

    const coin1 = createGameObjectFromAsset('sphere_2d', 'Gold_Coin_1', 5);
    coin1.position = { x: -0.8, y: 0.1, z: 0 };
    coin1.material.color = '#F59E0B';

    scene2d.objects.push(hillRoad1, hillRoad2, jumpPad, fuelCan, coin1);
  } else if (meta.id === 'tpl_3d_ff_lobby') {
    project.activeSceneId = scene3d.id;
    scene3d.name = 'Squad_Lobby_3D';
    scene3d.lightingSettings.skyPreset = 'night';
    scene3d.lightingSettings.skyColor = '#090D1A';
    scene3d.lightingSettings.fogColor = '#0F172A';
    scene3d.lightingSettings.ambientIntensity = 0.95;

    // Center Hero on Squad Podium
    const hero = scene3d.objects.find((o) => o.id === 'char_hero');
    if (hero) {
      hero.name = 'Squad_Leader_Hero';
      hero.position = { x: 0, y: 0.35, z: 0 };
      hero.material.color = '#F59E0B';
      hero.fireScript = [
        `# 3D Free Fire Style Squad Lobby (Built-in 3D Objects Only)`,
        `On start :`,
        `  speed = 6p`,
        `  Rank = "Grandmaster ★"`,
        `  Show on screen = "3D Squad Lobby Ready · Tap SKILL for Emote or FIRE to Start Match"`,
        `;`,
        ``,
        `On joystick move :`,
        `  move direction = joystick.axis`,
        `  move speed = speed`,
        `;`,
        ``,
        `On button press "Skill_Btn" :`,
        `  play anim = "Spin_Attack"`,
        `  spawn = "Energy_Bolt"`,
        `  Show on screen = "Lobby Emote: Cyber Nova Spin!"`,
        `;`,
        ``,
        `On button press "Fire_Btn" :`,
        `  Show on screen = "MATCHMAKING STARTED · Entering Battle Royale Arena!"`,
        `;`,
      ].join('\n');
    }

    // Teammate Character on Left Podium
    const teammate = scene3d.objects.find((o) => o.id === 'enemy_guard');
    if (teammate) {
      teammate.name = 'Squad_Wingman_02';
      teammate.position = { x: -2.1, y: 0.25, z: -0.6 };
      teammate.material.color = '#38BDF8';
      teammate.fireScript = `On start :\n  play anim = "Idle"\n;`;
    }

    // Built-in 3D Podium Platform
    const podium = createGameObjectFromAsset('box_3d', 'Lobby_Center_Podium', 1);
    podium.position = { x: 0, y: 0, z: 0 };
    podium.scale = { x: 3.2, y: 0.35, z: 2.4 };
    podium.material.color = '#1E293B';
    podium.material.emissive = '#F59E0B';
    podium.material.emissiveIntensity = 0.35;

    // Built-in 3D Sports Car parked on the right side of the lobby
    const lobbyCar = createGameObjectFromAsset('car_3d', 'Lobby_Sports_Car_3D', 2);
    lobbyCar.position = { x: 3.1, y: 0, z: -1.4 };
    lobbyCar.rotation = { x: 0, y: -28, z: 0 };
    lobbyCar.material.color = '#E11D48';

    // Built-in 3D Neon SpotLight above the squad
    const lobbySpot = createGameObjectFromAsset('light_spot', 'Lobby_Stage_Spotlight', 3);
    lobbySpot.position = { x: 0, y: 6.5, z: 1.5 };
    if (lobbySpot.lightConfig) {
      lobbySpot.lightConfig.color = '#F59E0B';
      lobbySpot.lightConfig.intensity = 3.2;
    }

    // Built-in 3D Glowing Emblem Sphere behind squad
    const emblemOrb = createGameObjectFromAsset('sphere', 'Grandmaster_Core_Orb', 4);
    emblemOrb.position = { x: 0, y: 2.6, z: -2.4 };
    emblemOrb.scale = { x: 1.1, y: 1.1, z: 1.1 };
    emblemOrb.material.color = '#F59E0B';
    emblemOrb.material.emissive = '#F59E0B';
    emblemOrb.material.emissiveIntensity = 0.85;

    scene3d.objects.push(podium, lobbyCar, lobbySpot, emblemOrb);
  }

  return { meta, projectData: project };
}
