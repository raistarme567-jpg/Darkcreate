export interface GuidelineItem {
  id: string;
  title: string;
  category:
    | 'Events & Scope'
    | 'Custom Scripting'
    | 'Return & Back'
    | 'URL & API'
    | 'Scene Shifting'
    | 'Loops & Timers'
    | 'Movement & Jump'
    | 'Jumps & Labels'
    | 'Screen & Voice'
    | 'Clock & Time';
  syntax: string;
  whatItDoes: string;
  whatItCannotDo: string;
  rules: string[];
  example: string;
}

export const FIRESCRIPT_GUIDELINES: GuidelineItem[] = [
  {
    id: 'custom_vars_backticks',
    title: 'Custom Variables, Backticks (`var`) & Top-Level Show =',
    category: 'Custom Scripting',
    syntax: 'name = "shiv"\nShow = hi `name`',
    whatItDoes:
      'Declares variables directly without let/const, runs top-level code immediately on Play, and interpolates any `varName` backtick placeholder dynamically.',
    whatItCannotDo:
      'Backticks only substitute declared variables or object fields (e.g. `player.name`); undeclared names print empty.',
    rules: [
      'Declare strings, numbers, and booleans directly with name = "shiv" or score = 100.',
      'Wrap any variable in backticks inside Show = hi `name` or "hi `name`" to print its stored value.',
      'Banner/Ad controls also work at top-level: bannerAds = allow or bannerAds = not allow.',
    ],
    example: `name = "shiv"
score = 100
Show = hi \`name\`
bannerAds = not allow`,
  },
  {
    id: 'custom_if_else_eq',
    title: 'If / else & Presence (=), Loose (==), Strict (===)',
    category: 'Custom Scripting',
    syntax: 'If (name =)\n  Show = hi `name`\nelse (please check)',
    whatItDoes:
      'Evaluates presence (=), loose value equality (==), and strict type+value equality (===), supporting else (message) or else { ... }.',
    whatItCannotDo:
      'Strict === treats "100" and 100 as false because string !== number; use == for loose comparison.',
    rules: [
      'If (name =) checks whether "name" exists and is non-empty.',
      'If (score == "100") is true; If (score === "100") is false.',
      'else (please check) prints "please check" on screen automatically when the condition fails.',
    ],
    example: `name = "shiv"
If (name =)
  Show = hi \`name\`
else (please check)

score = 100
If (score === 100) {
  Show = "Exact number match!"
}`,
  },
  {
    id: 'custom_arrays_funcs_objs',
    title: 'Bang-Bar Arrays (! ... ¡), Functions, Loops & Objects',
    category: 'Custom Scripting',
    syntax: 'Name ! Mohan , satyam , shiv ¡\nfunction openDoor() { Show = "Door Opened" }\nloop (3) { ... }\nplayer : name = "shiv", level = 5 ;',
    whatItDoes:
      'Creates list arrays with ! ... ¡, reusable functions, bounded loop (n) { ... } blocks, and dot-accessible objects.',
    whatItCannotDo:
      'Loops are safely capped at 10,000 iterations to keep the game runtime responsive.',
    rules: [
      'Close bang-bar arrays with inverted "¡" (Name ! Mohan , satyam , shiv ¡).',
      'Access object fields with dot syntax: player.name or `player.name`.',
      'Classic FireScript event blocks (On start :, On click :, On PlayAds :) continue working alongside custom code.',
    ],
    example: `Name ! Mohan , satyam , shiv ¡
player : name = "shiv", level = 5, isPro = true ;

function openDoor() {
  Show = "Welcome " + player.name
}

loop (2) {
  openDoor()
}`,
  },
  {
    id: 'event_isolation',
    title: 'Event Blocks & Strict Scope Isolation',
    category: 'Events & Scope',
    syntax: 'On start :\n  <commands>\n;',
    whatItDoes:
      'Runs commands strictly inside one trigger event (On start, On click, On hit, On press, On release, On message, On api success, On api error, On land).',
    whatItCannotDo:
      'Commands or loops inside one block never leak into another block, and statements cannot exist outside a ":" ... ";" block.',
    rules: [
      'Every event header MUST end with a colon ":".',
      'Every event block MUST close cleanly with a semicolon ";".',
      'Local variables created inside On start do not overwrite On click variables.',
    ],
    example: `On start :
  speed = 5p
  move forward = 9p
;

On click :
  Alert = "Hello Player"
  return;`,
  },
  {
    id: 'return_back',
    title: 'return; and back Selective Data Passing',
    category: 'Return & Back',
    syntax: 'return;\nTargetVar = back',
    whatItDoes:
      'return; publishes variables created inside the finished block so another block (like Show on screen: or On api success :) can pull them selectively with Var = back.',
    whatItCannotDo:
      'Does not auto-dump all global variables; each receiver explicitly pulls only the variable name it asks for (e.g. Score = back).',
    rules: [
      'Use "return;" inside the sender block after setting local variables (e.g. Alert = "Ready").',
      'Use "Alert = back ;" inside Show on screen: to display that value.',
      'Inside On api success :, any "VarName = back" binds the returned API payload cleanly.',
    ],
    example: `On click :
  Alert = "Mission Complete"
  Score = 150
  return;

Show on screen:
  Alert = back ;
  Score = back ;`,
  },
  {
    id: 'api_get_send',
    title: 'HTTP url, api.get & api.send Networking',
    category: 'URL & API',
    syntax: 'url = "https://api.mygame.com/v1/profile"\napi.get = "user_data"\nreturn;',
    whatItDoes:
      'Sends secure GET or POST JSON requests through Dark Create’s server proxy and triggers On api success : or On api error : automatically.',
    whatItCannotDo:
      'Cannot fetch local/private network IPs (127.0.0.1, localhost, LAN) or non-HTTP schemes like file:// for security reasons.',
    rules: [
      'Always define url = "https://..." inside the same block before calling api.get or api.send.',
      'For POST payloads, pass a clean object literal: api.send = { player: "Ujjwal", mode: "3D_Battle" }.',
      'Handle responses in On api success : using Profile = back and string concatenation with "+".',
    ],
    example: `On start :
  url = "https://api.mygame.com/v1/profile"
  api.get = "user_data"
  return;

On api success :
  Profile = back
  Show on screen = "Welcome " + Profile.name ;

On api error :
  Err = back
  Alert = "Network Error: " + Err
  Show on screen = Alert ;`,
  },
  {
    id: 'shift_scene',
    title: 'Scene Shifting (shift scene = "Name")',
    category: 'Scene Shifting',
    syntax: 'shift scene = "Match" ;',
    whatItDoes:
      'Safely stops all active FireScript loops, timers, and speech on the current scene, switches to the target scene, and starts its On start block.',
    whatItCannotDo:
      'Cannot jump to a scene name that does not exist in your project; check exact scene tab spelling.',
    rules: [
      'Create the destination scene (e.g. "Match") using the "+" scene button first.',
      'Pair with On click "Start_Match_Btn" : or On api success : for Lobby-to-Match flows.',
    ],
    example: `On click "Start_Match_Btn" :
  url = "https://api.mygame.com/v1/match/join"
  api.send = { player: "Hero", mode: "3D_Battle" }
  return;

On api success :
  MatchData = back
  shift scene = "Match" ;`,
  },
  {
    id: 'on_play_ads',
    title: 'Monetization Control (On PlayAds :)',
    category: 'Events & Scope',
    syntax:
      'On PlayAds :\n  bannerAds = allow\n  popunderAds = block\n  rewardAds = allow\n  popupAds = allow\n  purchaseAds = allow\n  socialBarAds = block\n  nativeBannerAds = allow\n  show ad = "Main_Banner_Ad"\n;',
    whatItDoes:
      'Configures which ad channels (Banner, Popunder, Reward, Popup, Purchase, Social Bar, Native Banner) are allowed or blocked when Play starts, and optionally triggers an ad slot.',
    whatItCannotDo:
      'Cannot override Admin-blocked Ad IDs, App IDs, Project IDs, or banned creator accounts.',
    rules: [
      'Accepted values per channel: allow, block, on, off, true, or false.',
      'Triggers automatically when the scene starts Play Mode, alongside On start.',
    ],
    example: `On PlayAds :
  bannerAds = allow
  popunderAds = block
  rewardAds = allow
  show reward ad = "Reward_Bonus"
;`,
  },
  {
    id: 'loops_timers',
    title: '6 Loop Modes & Timed Auto-Stop',
    category: 'Loops & Timers',
    syntax: 'loop = 9p | 3 | forever | 1.1 | 1.1 = 5s.stop | stop',
    whatItDoes:
      'Repeats commands within the current block safely across frames without freezing the browser tab.',
    whatItCannotDo:
      'Cannot leak outside its own event block or block the UI thread with synchronous infinite loops.',
    rules: [
      'loop = 9p repeats until 9 position units are traveled.',
      'loop = 3 runs exactly 3 times.',
      'loop = forever patrols until stop or scene shift.',
      'loop = 1.1 = 5s.stop increments 1.1, 2.1, 3.1... and stops automatically after 5 seconds.',
    ],
    example: `On start :
  move forward = 9p
  wait = 1s
  turn right = 180d
  loop = 1.1 = 5s.stop
;`,
  },
  {
    id: 'movement_jump',
    title: 'Movement, Rotation & Gameplay Jump',
    category: 'Movement & Jump',
    syntax: 'speed = 8p\nmove forward = 9p\nturn right = 180d\njump = 5p',
    whatItDoes:
      'Moves and rotates 2D sprites or 3D characters/objects and applies real physics jump impulses.',
    whatItCannotDo:
      'Requires numeric units (p for position/height, d for degrees, s/ms for wait); string text triggers a clear error.',
    rules: [
      'Use p for distance/speed/height (e.g. 9p) and d for angles (e.g. 180d).',
      'Use stop to immediately halt movement and active patrol loops.',
    ],
    example: `On press :
  speed = 12p
  play anim = "Sprint"
;

On release :
  speed = 5p
  play anim = "Walk"
;`,
  },
  {
    id: 'labels_jumps',
    title: 'Script Flow Jumps (label + jump)',
    category: 'Jumps & Labels',
    syntax: 'label StartPoint:\n  move forward = 4p\n  wait = 1s\njump = StartPoint',
    whatItDoes:
      'Jumps script execution to a named label inside the same event block while yielding frames on backward jumps.',
    whatItCannotDo:
      'Cannot jump to a label defined inside a different event block (strict scope isolation).',
    rules: [
      'Define labels ending with ":" inside the same block.',
      'Numbers like jump = 5p perform a vertical physics jump; names like jump = StartPoint perform flow jump.',
    ],
    example: `On start :
  label PatrolStart:
  move forward = 5p
  wait = 1s
  turn left = 90d
  jump = PatrolStart
;`,
  },
  {
    id: 'screen_voice_panels',
    title: 'Screen HUD, Speech & In-Game Panels',
    category: 'Screen & Voice',
    syntax: 'Show on screen = "Hello " + Name\nSpeak = "Ready"\nsend message = "DoorOpen"\nopen = "Inventory"',
    whatItDoes:
      'Updates live HUD cards during Play mode, speaks text via speech synthesis, broadcasts scene messages, or opens built-in game panels.',
    whatItCannotDo:
      'open = "..." only opens safe built-in panels (Inventory, Settings, Game Menu) or existing scenes—never external popups.',
    rules: [
      'Use Show on screen = "..." for single-line updates inside any block, or Show on screen: ... ; for multi-variable cards.',
      'Use hide = "Alert" to clear a displayed HUD item.',
    ],
    example: `On hit :
  Speak = "Alert! Intruder detected"
  send message = "GuardAlert"
  open = "Game Menu"
;`,
  },
  {
    id: 'time_clock',
    title: 'Live Real-World Time & Clock',
    category: 'Clock & Time',
    syntax: 'Now = time.now\nIST = time.india\nHour = time.us.hour',
    whatItDoes:
      'Reads live epoch timestamps, local formatted time, India (IST), and US (Eastern) clock values dynamically.',
    whatItCannotDo:
      'Does not allow arbitrary JavaScript Date methods; use the documented time.* properties.',
    rules: [
      'Valid properties: time.now, time.localString, time.hour, time.minute, time.second, time.india, time.india.hour, time.us, time.us.hour.',
    ],
    example: `On click :
  IndiaTime = time.india
  USHour = time.us.hour
  return;

Show on screen:
  IndiaTime = back ;
  USHour = back ;`,
  },
];

export interface VisualCodeCard {
  id: string;
  title: string;
  category: 'Movement' | 'World & FX' | 'Recording & Live' | 'API & Scenes';
  summary: string;
  code: string;
}

export const VISUAL_CODE_HELPER_CARDS: VisualCodeCard[] = [
  {
    id: 'vc_move_hero',
    title: 'Move Hero + Sprint',
    category: 'Movement',
    summary: 'Drive hero with joystick and boost speed while Run_Btn is pressed.',
    code: `On start :
  speed = 5p
;

On joystick move :
  move direction = joystick.axis
  move speed = speed
;

On button press "Run_Btn" :
  speed = 12p
  play anim = "Sprint"
;

On button release "Run_Btn" :
  speed = 5p
  play anim = "Walk"
;`,
  },
  {
    id: 'vc_jump_audio',
    title: 'Jump Physics + Sound FX',
    category: 'Movement',
    summary: 'Trigger vertical jump height, rigged jump animation, and audio.',
    code: `On click :
  jump = 5p
  play animation = "Jump"
  play audio = "Jump_SFX"
;`,
  },
  {
    id: 'vc_sky_weather',
    title: 'Sky, Weather & High Graphics',
    category: 'World & FX',
    summary: 'Switch scene atmosphere to Evening Rain with High quality visuals.',
    code: `On start :
  sky = "Evening"
  weather = "rain"
  graphics quality = "high"
;`,
  },
  {
    id: 'vc_endless_lod',
    title: 'Endless Open World + LOD',
    category: 'World & FX',
    summary: 'Enable seamless endless map looping, Distance LOD, and Chunk Streaming.',
    code: `On start :
  loop map = true
  lod = true
  chunk streaming = true
  speed = 8p
;`,
  },
  {
    id: 'vc_record_cam',
    title: 'Screen Record + Mic + Facecam',
    category: 'Recording & Live',
    summary: 'Start gameplay recording with microphone audio and corner Facecam PiP.',
    code: `On click :
  record screen = true
  mic = true
  facecam = true
  Show on screen = "Recording Live"
;`,
  },
  {
    id: 'vc_live_stream',
    title: 'Go Live Stream (YouTube)',
    category: 'Recording & Live',
    summary: 'Start YouTube live gameplay broadcast and show HUD notice.',
    code: `On click :
  live stream = "youtube"
  mic = true
  facecam = true
  Show on screen = "Live on YouTube"
;`,
  },
  {
    id: 'vc_api_scene',
    title: 'API Profile + Scene Shift',
    category: 'API & Scenes',
    summary: 'Fetch player profile JSON and transition cleanly to another scene.',
    code: `On start :
  url = "https://api.mygame.com/v1/profile"
  api.get = "user_data"
  return;

On api success :
  Profile = back
  Show on screen = "Welcome " + Profile.name
;`,
  },
];

export interface SmartAssistSuggestion {
  contextTitle: string;
  explanation: string;
  suggestions: Array<{ label: string; insert: string; note: string }>;
}

export function getSmartCodeAssist(
  script: string,
  cursorIndex: number,
  sceneNames: string[]
): SmartAssistSuggestion {
  const beforeCursor = script.slice(0, Math.max(0, cursorIndex));
  const lines = beforeCursor.split('\n');
  const currentLine = (lines[lines.length - 1] ?? '').trim().toLowerCase();

  // Determine whether cursor is inside an unclosed event block
  const lastBlockMatch = [...beforeCursor.matchAll(/(^|\n)\s*(on\s+[a-z ]+(?:"[^"]*")?\s*:|show on screen\s*:|speak\s*:)/gi)];
  const lastSemicolon = beforeCursor.lastIndexOf(';');
  const lastHeaderPos = lastBlockMatch.length > 0 ? lastBlockMatch[lastBlockMatch.length - 1].index ?? -1 : -1;
  const insideBlock = lastHeaderPos > lastSemicolon;

  if (currentLine.startsWith('sky') || currentLine.startsWith('weather')) {
    return {
      contextTitle: 'Atmosphere, Sky & Weather',
      explanation: 'Control 3D sky lighting (Day, Night, Evening, Rainy) and particle weather effects.',
      suggestions: [
        { label: 'sky = "Evening"', insert: 'sky = "Evening"', note: 'Warm sunset lighting & fog' },
        { label: 'sky = "Night"', insert: 'sky = "Night"', note: 'Moonlit night atmosphere' },
        { label: 'weather = "rain"', insert: 'weather = "rain"', note: 'Enable falling rain particles' },
        { label: 'weather = "winter"', insert: 'weather = "winter"', note: 'Enable gentle snowfall' },
      ],
    };
  }

  if (
    currentLine.startsWith('record') ||
    currentLine.startsWith('mic') ||
    currentLine.startsWith('facecam')
  ) {
    return {
      contextTitle: 'Screen Recording & Creator Cam',
      explanation: 'Toggle in-game screen recording, microphone capture, and corner Facecam PiP.',
      suggestions: [
        { label: 'record screen = true', insert: 'record screen = true', note: 'Start game screen recording' },
        { label: 'record screen = false', insert: 'record screen = false', note: 'Stop & save recording' },
        { label: 'mic = true', insert: 'mic = true', note: 'Enable mic input' },
        { label: 'facecam = true', insert: 'facecam = true', note: 'Show corner Facecam overlay' },
      ],
    };
  }

  if (currentLine.startsWith('live')) {
    return {
      contextTitle: 'Live Play Streaming',
      explanation: 'Start or stop live broadcasting to YouTube, Instagram, or Facebook.',
      suggestions: [
        { label: 'live stream = "youtube"', insert: 'live stream = "youtube"', note: 'Go live on YouTube' },
        { label: 'live stream = "instagram"', insert: 'live stream = "instagram"', note: 'Go live on Instagram' },
        { label: 'live stream = "facebook"', insert: 'live stream = "facebook"', note: 'Go live on Facebook' },
        { label: 'live stream = false', insert: 'live stream = false', note: 'Stop active broadcast' },
      ],
    };
  }

  if (
    currentLine.startsWith('lod') ||
    currentLine.startsWith('chunk') ||
    currentLine.startsWith('loop map') ||
    currentLine.startsWith('unloop')
  ) {
    return {
      contextTitle: 'Open-World Optimization & Endless Loop',
      explanation: 'Configure endless map repetition, Distance LOD mesh culling, and Chunk Streaming radius.',
      suggestions: [
        { label: 'loop map = true', insert: 'loop map = true', note: 'Repeat ground & world endlessly' },
        { label: 'unloop map = true', insert: 'unloop map = true', note: 'Restore normal non-looping world' },
        { label: 'lod = true', insert: 'lod = true', note: 'Enable distance Level of Detail' },
        { label: 'chunk streaming = true', insert: 'chunk streaming = true', note: 'Stream nearby chunks smoothly' },
      ],
    };
  }

  if (currentLine.startsWith('url')) {
    return {
      contextTitle: 'API Request Setup',
      explanation: 'Right after setting url = "https://...", trigger api.get or api.send and end the block with return; so On api success can read back.',
      suggestions: [
        { label: 'api.get = "data"', insert: 'api.get = "user_data"\nreturn;', note: 'Fetch JSON & pass to On api success' },
        { label: 'api.send = { ... }', insert: 'api.send = { player: "Hero", mode: "3D" }\nreturn;', note: 'POST JSON payload' },
      ],
    };
  }

  if (currentLine.includes('api.get') || currentLine.includes('api.send')) {
    return {
      contextTitle: 'Handle API Response',
      explanation: 'Add On api success : and On api error : blocks to read the result with back.',
      suggestions: [
        {
          label: 'On api success :',
          insert: '\nOn api success :\n  Data = back\n  Show on screen = "Loaded: " + Data.name\n;',
          note: 'Display response field',
        },
        {
          label: 'On api error :',
          insert: '\nOn api error :\n  Err = back\n  Show on screen = "Network Error: " + Err\n;',
          note: 'Handle failure gracefully',
        },
      ],
    };
  }

  if (currentLine.startsWith('shift')) {
    const targetScene = sceneNames[1] || sceneNames[0] || 'Match';
    return {
      contextTitle: 'Scene Shifting',
      explanation: 'shift scene stops all loops in the current scene cleanly before loading the destination scene.',
      suggestions: [
        {
          label: `shift scene = "${targetScene}" ;`,
          insert: `shift scene = "${targetScene}" ;`,
          note: `Switch runtime to ${targetScene}`,
        },
      ],
    };
  }

  if (currentLine.startsWith('loop')) {
    return {
      contextTitle: 'Safe Loop Modes',
      explanation: 'Choose how the current block repeats. Timed loops stop automatically without extra code.',
      suggestions: [
        { label: 'loop = forever', insert: 'loop = forever', note: 'Infinite safe patrol' },
        { label: 'loop = 1.1 = 5s.stop', insert: 'loop = 1.1 = 5s.stop', note: 'Increment & auto-stop after 5s' },
        { label: 'loop = 3', insert: 'loop = 3', note: 'Repeat 3 times' },
      ],
    };
  }

  if (currentLine.includes('time.')) {
    return {
      contextTitle: 'Live Clock Tokens',
      explanation: 'Read real-time local, IST (India), or US Eastern timestamps.',
      suggestions: [
        { label: 'time.india', insert: 'time.india', note: 'Full IST clock string' },
        { label: 'time.us.hour', insert: 'time.us.hour', note: 'US hour (0-23)' },
        { label: 'time.now', insert: 'time.now', note: 'Epoch milliseconds' },
      ],
    };
  }

  if (!insideBlock) {
    return {
      contextTitle: 'Start a New Isolated Event Block',
      explanation: 'All FireScript commands must live inside an event block ending with ";". Pick an event trigger below.',
      suggestions: [
        { label: 'On start :', insert: 'On start :\n  speed = 6p\n;', note: 'Runs when game starts' },
        { label: 'On click :', insert: 'On click :\n  Alert = "Hello"\n  return;\n', note: 'Runs when tapped/clicked' },
        { label: 'On PlayAds :', insert: 'On PlayAds :\n  bannerAds = allow\n  rewardAds = allow\n  popunderAds = block\n;', note: 'Control & play in-app ads' },
        { label: 'On api success :', insert: 'On api success :\n  Profile = back\n  Show on screen = "Welcome " + Profile.name\n;', note: 'Handles GET/POST response' },
        { label: 'Show on screen:', insert: 'Show on screen:\n  Alert = back ;\n;', note: 'Display returned HUD values' },
      ],
    };
  }

  return {
    contextTitle: 'Inside Event Block',
    explanation: 'Add movement, timed wait, world FX, API request, scene shift, return;, or end this block with ";".',
    suggestions: [
      { label: 'move forward = 9p', insert: 'move forward = 9p', note: 'Move forward 9 units' },
      { label: 'sky = "Evening"', insert: 'sky = "Evening"', note: 'Switch scene sky preset' },
      { label: 'url + api.get', insert: 'url = "https://api.mygame.com/v1/profile"\napi.get = "user_data"\nreturn;', note: 'Fetch remote JSON' },
      { label: 'shift scene', insert: `shift scene = "${sceneNames[1] || sceneNames[0] || 'Match'}"`, note: 'Jump to another scene' },
      { label: 'return;', insert: 'return;', note: 'Publish block variables & exit' },
      { label: '; (End Block)', insert: ';', note: 'Close event block cleanly' },
    ],
  };
}
