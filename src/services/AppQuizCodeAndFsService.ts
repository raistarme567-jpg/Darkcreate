import type { GameObject, ObjectType } from '../types/object';
import type { CodeEditorFile, GameScene } from '../types/scene';
import { triggerScriptMultiMediaPicker } from './ScriptMediaOpenPickerService';

export interface FireScriptValidationIssue {
  line: number;
  message: string;
  kind: 'language_mismatch' | 'syntax_error';
  detectedLanguage?: string;
  expectedSyntax?: string;
}

export interface FireScriptDomElementPreview {
  name: string;
  tag: string;
  text: string;
  textContent: string;
  innerFSH: string;
  innerCode: string;
  innerValue: string;
  design: Record<string, string>;
  classes: string[];
  events: string[];
}

export interface FireScriptValidationResult {
  valid: boolean;
  issues: FireScriptValidationIssue[];
  simulatedOutput: string[];
  screenDisplays: Record<string, string>;
  ansTable: Record<string, { value: string; type: string }>;
  domPreviewElements: FireScriptDomElementPreview[];
  storageSnapshot: {
    localStorage: Record<string, string>;
    sessionStorage: Record<string, string>;
  };
  navigatedPage?: string | null;
}

export interface FshParseResult {
  valid: boolean;
  issues: FireScriptValidationIssue[];
  renderedHtml: string;
  tagSummary: string[];
}

export interface FscParseResult {
  valid: boolean;
  issues: FireScriptValidationIssue[];
  compiledCss: string;
  ruleCount: number;
}

export interface FaParseAndExecuteResult {
  valid: boolean;
  issues: FireScriptValidationIssue[];
  fscBlockRaw: string;
  fshBlockRaw: string;
  fsBlockRaw: string;
  fscStartLine: number;
  fshStartLine: number;
  fsStartLine: number;
  fscResult: FscParseResult;
  fshResult: FshParseResult;
  fsValidation: FireScriptValidationResult;
  webHtmlDoc: string;
}

export interface FireScriptGuideChapter {
  id: string;
  languageTab: 'fa' | 'fs' | 'fsh' | 'fsc';
  category: string;
  title: string;
  badge: string;
  simpleExplanation: string;
  notAllowedInFs: string;
  correctFsSyntax: string;
  exampleCode: string;
  bulletTips: string[];
}

/**
 * In-App Code Helper / Unified (.fa), FireScript (.fs), FSH (.fsh) & FSC (.fsc) Code Guideline Book
 * Explains every rule in simple, beginner-friendly Hindi + English with ready-to-use examples.
 */
export const FIRESCRIPT_CODE_HELPER_GUIDE: FireScriptGuideChapter[] = [
  {
    id: 'fa_unified_single_file',
    languageTab: 'fa',
    category: '0. Unified .fa File: एक ही फ़ाइल में FSC + FSH + FS (All-in-One .fa Format)',
    title: 'Top: (FSC) ... (/FSC) · Middle: (FSH) ... (/FSH) · Bottom: (FS) ... (/FS)',
    badge: 'UNIFIED .FA FILE',
    simpleExplanation:
      'अलग-अलग .fsc, .fsh और .fs फ़ाइलों के साथ-साथ अब आप एक ही .fa फ़ाइल में तीनों लिख सकते हैं! सबसे ऊपर (FSC) ... (/FSC) में कलर और स्टाइलिंग (= और , के साथ), बीच में (FSH) ... (/FSH) में पेज डिजाइन और बटन, और सबसे नीचे (FS) ... (/FS) में स्क्रिप्ट/लॉजिक लिखें।',
    notAllowedInFs: '<style>button { color: white; }</style>\n<div><button>Click</button></div>\n<script>const x = 10;</script>',
    correctFsSyntax: '(FSC)\n  // ऊपर कलर और स्टाइलिंग\n  button { bg = #2563eb, color = #ffffff, border - radius = 10px }\n(/FSC)\n\n(FSH)\n  // बीच में डिजाइन और बटन\n  (page) (box heroBox) (h1) Dark Create .fa (/h1) button Play Now button / button (/box) (/page)\n(/FSH)\n\n(FS)\n  // सबसे नीचे स्क्रिप्ट/लॉजिक\n  hero = page.getElementById("heroBox")\n  Show on screen = "Unified .fa File Running!"\n(/FS)',
    exampleCode: [
      `(FSC)`,
      `  // ऊपर कलर और स्टाइलिंग (Use = and , only)`,
      `  page {`,
      `    bg = #090d16,`,
      `    color = #f8fafc,`,
      `    space = 20px,`,
      `    border - radius = 16px`,
      `  }`,
      `  button {`,
      `    bg = #f59e0b,`,
      `    color = #090d16,`,
      `    size = 15px,`,
      `    space = 10px 18px,`,
      `    border - radius = 10px`,
      `  }`,
      `  #heroBox {`,
      `    bg = #1e293b,`,
      `    border = 1px solid #38bdf8,`,
      `    space = 16px,`,
      `    border - radius = 12px`,
      `  }`,
      `(/FSC)`,
      ``,
      `(FSH)`,
      `  // बीच में डिजाइन और बटन (FSH Layout & Buttons)`,
      `  (page)`,
      `    (header)`,
      `      (h1) Unified .fa Studio (FSC + FSH + FS) (/h1)`,
      `      (p) एक ही .fa फ़ाइल में स्टाइलिंग, लेआउट और लॉजिक! (/p)`,
      `    (/header)`,
      `    (main)`,
      `      (box heroBox)`,
      `        (h2) Ready to Launch (/h2)`,
      `        (p) नीचे दिए गए बटन और इनपुट सीधे (FS) लॉजिक से जुड़े हैं: (/p)`,
      `        [input creator_name /]`,
      `        button Launch .fa App button / button`,
      `      (/box)`,
      `      (box statusBox)`,
      `        (p) Waiting for FireScript... (/p)`,
      `      (/box)`,
      `    (/main)`,
      `  (/page)`,
      `(/FSH)`,
      ``,
      `(FS)`,
      `  // सबसे नीचे स्क्रिप्ट/लॉजिक (FireScript Logic without let/const/var)`,
      `  appTitle = "Dark Create Unified .fa"`,
      `  score = 500 + 250`,
      `  ans.score.value`,
      `  statusEl = page.getElementById("statusBox")`,
      `  statusEl.innerFSH = "(h3) .fa Logic Active! (/h3) (p) Computed Score: 750 pts (/p)"`,
      `  statusEl.design.color = "rgb(52, 211, 153)"`,
      `  Show on screen = "Unified .fa File Executed Cleanly"`,
      `(/FS)`,
    ].join('\n'),
    bulletTips: [
      'Exact 3-Block Order: Always place `(FSC) ... (/FSC)` at the top, `(FSH) ... (/FSH)` in the middle, and `(FS) ... (/FS)` at the bottom.',
      'Comments Supported: Both `# comment` and `// comment` work cleanly inside `.fa` files.',
      'Live Combined Preview: Running a `.fa` file compiles the `(FSC)` styling, renders the `(FSH)` layout, and applies `(FS)` DOM updates (`.textContent`, `.innerFSH`, `.design`) and `ans` calculations in one unified live view!',
      'Full Compatibility: Separate `.fsh`, `.fsc`, and `.fs` files continue to work side-by-side with `.fa` files.',
    ],
  },
  {
    id: 'fs_datatypes',
    languageTab: 'fs',
    category: '1. FireScript (.fs): Data Types & Without-Variable Style',
    title: 'No let / const / var + Core Data Types (n, null, String, Number, BigInt, Boolean)',
    badge: 'WITHOUT-VARIABLE',
    simpleExplanation:
      'FireScript (.fs) में let, const या var लिखने की ज़रूरत नहीं है। सीधे नाम = मान लिखें! undefined के लिए "n" लिखें (x = n) और null के लिए सीधे "data = null" लिखें।',
    notAllowedInFs: 'let x;\nconst data = null;\nvar score = 100;',
    correctFsSyntax: 'x = n\ndata = null\nscore = 100',
    exampleCode: [
      `# 1. Without-Variable Style & All Data Types`,
      `playerName = "Dark Creator"`,
      `greeting = \`Welcome, \${playerName}!\``,
      `level = 5`,
      `notANumber = NaN`,
      `maxLimit = Infinity`,
      `hugeId = 9007199254740991n`,
      `isPremium = true`,
      `isBanned = false`,
      `pendingValue = n`,
      `data = null`,
    ].join('\n'),
    bulletTips: [
      'Undefined (n): Write `pendingValue = n` instead of `let pendingValue;`. In FireScript, `n` represents undefined.',
      'Null: Write `data = null` directly without let/const/var.',
      'String & Template Literals: Use `"text"`, `\'text\'`, or backticks `` `Hello ${playerName}` ``.',
      'Numbers & Special Values: Standard numbers (`42`, `3.14`), `NaN`, and `Infinity` work directly.',
      'BigInt: Add `n` at the end of large integers (`9007199254740991n`) or use `BigInt(123456)`.',
      'Boolean: Use `true` and `false`.',
    ],
  },
  {
    id: 'fs_operations_ans',
    languageTab: 'fs',
    category: '2. FireScript (.fs): Operations, Answer Lookup & Loops',
    title: 'Math Operations, ans.num / ans.num.value, Comparisons & do...while Loops',
    badge: 'ANS & LOOPS',
    simpleExplanation:
      '`num = 4 + 4` जैसे गणित (math) करें और उसका उत्तर देखने के लिए `ans.num` या `ans.num.value` लिखें। तुलना के लिए `===`, `==`, `!==`, `&&`, `||`, `!` और लूप के लिए `do ... while` का उपयोग करें।',
    notAllowedInFs: 'const num = 4 + 4;\nconsole.log(num);',
    correctFsSyntax: 'num = 4 + 4\nans.num\nans.num.value',
    exampleCode: [
      `# 2. Math Operations & Answer Lookup`,
      `num = 4 + 4`,
      `bonus = num * 3`,
      `ans.num`,
      `ans.num.value`,
      `ans.bonus.value`,
      ``,
      `# Comparisons, Logical & Ternary`,
      `isMatch = (num === 8) && (bonus !== 0)`,
      `rankLabel = bonus >= 20 ? "Pro Creator" : "Starter"`,
      `ans.rankLabel.value`,
      ``,
      `# do ... while Loop`,
      `step = 1`,
      `do {`,
      `  step = step + 1`,
      `} while (step < 4)`,
      `ans.step.value`,
    ].join('\n'),
    bulletTips: [
      'Answer Lookup: After `num = 4 + 4`, write `ans.num` or `ans.num.value` to inspect the computed result.',
      'Comparisons & Logical: Use `===`, `==`, `!==`, `&&` (AND), `||` (OR), and `!` (NOT).',
      'Conditionals: Use `if (condition) { ... } else { ... }` or ternary `cond ? "Yes" : "No"`.',
      'Loops: Use the `do { ... } while (condition)` loop pattern to repeat actions safely.',
    ],
  },
  {
    id: 'fs_arrays_objects',
    languageTab: 'fs',
    category: '3. FireScript (.fs): Arrays & Objects (Simplified Style)',
    title: 'Bracket-Free Array Methods (.push, .pop, .shift, .unshift, .map) & { name = obj } Objects',
    badge: 'ARRAYS & OBJECTS',
    simpleExplanation:
      'FireScript में बिना एक्स्ट्रा ब्रैकेट के एरे चलाएँ (`scores.push 40`, `scores.pop`, `scores.map x => x * 2`) और `{ name = obj }` के साथ ऑब्जेक्ट बनाएँ।',
    notAllowedInFs: 'const user = { name: "Hero" };\nObject.keys(user);',
    correctFsSyntax: 'user = { name = "Hero", role = "Admin" }\nobject.keys user',
    exampleCode: [
      `# 3. Arrays in Simplified FireScript Style`,
      `scores = [10, 20, 30]`,
      `scores.push 40`,
      `scores.unshift 5`,
      `scores.pop`,
      `scores.shift`,
      `doubled = scores.map x => x * 2`,
      `ans.scores.value`,
      `ans.doubled.value`,
      ``,
      `# Objects with { name = value } & object.keys`,
      `obj = "DarkStudio"`,
      `profile = { name = obj, tier = "Premium", active = true }`,
      `keysList = object.keys profile`,
      `ans.profile.value`,
      `ans.keysList.value`,
    ].join('\n'),
    bulletTips: [
      'Array Helpers: Use `.push`, `.pop`, `.shift`, `.unshift`, and `.map` cleanly without extra clutter.',
      'Object Entries: Write `{ name = obj, score = 99 }` using `=` inside curly braces without `const`.',
      'Object Keys: Write `object.keys profile` to list all keys of an object.',
    ],
  },
  {
    id: 'fs_timers_error_async',
    languageTab: 'fs',
    category: '4. FireScript (.fs): Error Handling, Timers & Async / JSON',
    title: 'try / catch, fixTimeout, fixInterval, async / await & JSON',
    badge: 'TIMERS & SAFE TRY',
    simpleExplanation:
      'FireScript में `setTimeout` की जगह हमेशा `fixTimeout` और `setInterval` की जगह `fixInterval` लिखें। एरर से बचने के लिए `try { ... } catch (err) { ... }` का उपयोग करें।',
    notAllowedInFs: 'setTimeout(() => {}, 1000);\nsetInterval(() => {}, 500);',
    correctFsSyntax: 'fixTimeout(() => {\n  status = "Timer Done"\n}, 1000)\nfixInterval(() => {\n  tick = 1\n}, 2000)',
    exampleCode: [
      `# 4. try / catch, fixTimeout, fixInterval & JSON`,
      `try {`,
      `  rawJson = JSON.stringify({ app = "Dark Create", version = 4 })`,
      `  parsed = JSON.parse(rawJson)`,
      `  ans.parsed.value`,
      `} catch (err) {`,
      `  errorMsg = err`,
      `}`,
      ``,
      `fixTimeout(() => {`,
      `  timerNotice = "fixTimeout executed after 500ms"`,
      `  ans.timerNotice.value`,
      `}, 500)`,
      ``,
      `fixInterval(() => {`,
      `  heartbeat = "fixInterval active"`,
      `}, 1000)`,
    ].join('\n'),
    bulletTips: [
      'Timers: `setTimeout` and `setInterval` are replaced by `fixTimeout` and `fixInterval` in `.fs`.',
      'Error Protection: Use `try { ... } catch (err) { ... }` so runtime errors are caught safely.',
      'Async & JSON: `async`, `await`, `JSON.stringify(...)`, and `JSON.parse(...)` work out of the box.',
    ],
  },
  {
    id: 'fs_page_dom_innerfsh',
    languageTab: 'fs',
    category: '5. FireScript (.fs): page.getElementById, Name Selection, .innerFSH & .textContent',
    title: 'page.getElementById, page.getElementByName, .innerFSH, .textContent, .design & Storage',
    badge: 'PAGE & .innerFSH',
    simpleExplanation:
      '`document.getElementById` की जगह `page.getElementById(...)` या नाम से चुनने के लिए `page.getElementByName(...)` लिखें। `.innerHTML` की जगह `.innerFSH` (FSH कोड के लिए) और सादे टेक्स्ट के लिए `.textContent` का उपयोग करें!',
    notAllowedInFs: 'document.getElementById("hero");\nhero.innerHTML = "<p>Hi</p>";\nhero.style.color = "red";',
    correctFsSyntax: 'hero = page.getElementById("hero")\nhero.innerFSH = "(p) Hi (/p) button Play button / button"\nhero.textContent = "Plain Text"\nhero.design.color = "rgb(245, 197, 66)"',
    exampleCode: [
      `# 5. page.getElementById, page.getElementByName, .innerFSH & .textContent`,
      `heroBox = page.getElementById("HeroBanner")`,
      `titleEl = page.getElementByName("MainTitle")`,
      ``,
      `# Set plain text with .textContent`,
      `titleEl.textContent = "Dark Create FireScript + FSH Live!"`,
      ``,
      `# Set FSH markup with .innerFSH (instead of .innerHTML)`,
      `heroBox.innerFSH = "(h2) FSH Inside FireScript (/h2) (p) Ready to play (/p) button Start Now button / button"`,
      ``,
      `# Style with .design & classList`,
      `heroBox.design.color = "rgb(245, 197, 66)"`,
      `heroBox.design.background = "rgb(15, 23, 42)"`,
      `heroBox.classList.add("glow-card")`,
      `heroBox.classList.toggle("active")`,
      ``,
      `heroBox.addEventListener("click", () => {`,
      `  shift page = "Home_Page"`,
      `})`,
      ``,
      `localStorage.setItem("theme", "obsidian-gold")`,
      `sessionStorage.setItem("sessionActive", "true")`,
    ].join('\n'),
    bulletTips: [
      'ID & Name Selection: Use `page.getElementById("id")` or `page.getElementByName("name")` (along with `page.selector(...)` and `page.selectorAll(...)`). Never use `document.getElementById`.',
      'FSH Content (.innerFSH): Use `element.innerFSH = "(p) Hello (/p)"` instead of `.innerHTML`. `.innerHTML` is not allowed in `.fs` or `.fsh`.',
      'Plain Text (.textContent): Use `element.textContent = "Hello"` (or `element.text("Hello")`) for plain text.',
      'Styling (.design): Use `element.design.color = "rgb(245, 197, 66)"` instead of `.style`.',
      'Events & Storage: Keep `element.addEventListener("click", ...)` as-is, and use `localStorage` and `sessionStorage`.',
    ],
  },
  {
    id: 'fsh_text_headings',
    languageTab: 'fsh',
    category: '1. FSH (.fsh): टेक्स्ट और हेडिंग्स (Text & Headings)',
    title: 'Paragraph (p), Headings (h1–h6), (bold), (italic), (underline), (br /), (hr /)',
    badge: 'FSH TEXT',
    simpleExplanation:
      'FSH (FlameFire Script HTML) में < या > की जगह छोटे ब्रैकेट (...) का उपयोग होता है। पैराग्राफ़ के लिए `(p) हेलो (/p)` या `(p) हेलो (p / p)` लिखें।',
    notAllowedInFs: '<h1>Heading</h1>\n<p>Hello</p>\n<b>Bold</b>',
    correctFsSyntax: '(h1) बड़ी हेडिंग (/h1)\n(p) यहाँ टेक्स्ट लिखें (/p)\n(bold) मोटा टेक्स्ट (/bold)',
    exampleCode: [
      `# FSH 1: टेक्स्ट और हेडिंग्स (Text & Headings)`,
      `(h1) बड़ी हेडिंग - Dark Create FSH (/h1)`,
      `(h2) उप-हेडिंग (/h2)`,
      `(h3) सेक्शन शीर्षक (/h3)`,
      `(h4) छोटी हेडिंग (/h4)`,
      `(h5) और छोटी हेडिंग (/h5)`,
      `(h6) सबसे छोटी हेडिंग (/h6)`,
      `(hr /)`,
      `(p) यहाँ पैराग्राफ़ टेक्स्ट लिखें (/p)`,
      `(p) यह (bold) मोटा टेक्स्ट (/bold), (italic) तिरछा टेक्स्ट (/italic) और (underline) अंडरलाइन टेक्स्ट (/underline) है। (/p)`,
      `(br /)`,
    ].join('\n'),
    bulletTips: [
      'Paragraph: `(p) यहाँ टेक्स्ट लिखें (/p)` या `(p) हेलो (p / p)` या `(p) हेलो ( / p )`.',
      'Headings: `(h1) ... (/h1)`, `(h2) ... (/h2)`, `(h3) ... (/h3)`, `(h4) ... (/h4)`, `(h5) ... (/h5)`, `(h6) ... (/h6)`.',
      'Formatting: `(bold) ... (/bold)`, `(italic) ... (/italic)`, `(underline) ... (/underline)`.',
      'Line Break & Divider: `(br /)` और `(hr /)`.',
    ],
  },
  {
    id: 'fsh_buttons_links_media',
    languageTab: 'fsh',
    category: '2. FSH (.fsh): बटन, लिंक और मीडिया (Buttons, Links & Media)',
    title: 'button नाम button / button, (link ...), [img a.png /], [video clip.mp4 /], [audio song.mp3 /], [frame page.html /]',
    badge: 'FSH MEDIA & BUTTON',
    simpleExplanation:
      'बटन के लिए बीच में नाम और टेढ़ी लाइन के साथ `button नाम button / button` लिखें। इमेज, वीडियो और ऑडियो के लिए बड़े ब्रैकेट `[img a.png /]` (बिना src= और बिना कोट्स के) लिखें!',
    notAllowedInFs: '<button>Play</button>\n<img src="a.png" />\n<video src="clip.mp4"></video>',
    correctFsSyntax: 'button Play button / button\n[img a.png /]\n[video clip.mp4 /]\n[audio song.mp3 /]',
    exampleCode: [
      `# FSH 2: बटन, लिंक और मीडिया`,
      `(h2) Media & Action Hub (/h2)`,
      `button क्लिक करें button / button`,
      `button Start Game button / button`,
      `(br /)`,
      `(link Home_Page) होम पेज पर जाएँ (/link)`,
      `(br /)`,
      `[img a.png /]`,
      `[video clip.mp4 /]`,
      `[audio song.mp3 /]`,
      `[frame page.html /]`,
    ].join('\n'),
    bulletTips: [
      'Button: `button क्लिक करें button / button` या `button Play button // button`.',
      'Link: `(link पेज-या-लिंक) लिंक टेक्स्ट (/link)`.',
      'Image (बिना src= या कोट्स): `[img image.png /]`.',
      'Video & Audio: `[video clip.mp4 /]` और `[audio song.mp3 /]`.',
      'Iframe / Embed: `[frame page.html /]`.',
    ],
  },
  {
    id: 'fsh_layout_forms_lists_tables',
    languageTab: 'fsh',
    category: '3–5. FSH (.fsh): लेआउट, फ़ॉर्म, लिस्ट्स और टेबल्स (Layout, Forms, Lists & Tables)',
    title: '(page), (header), (nav), (main), (box), (form), [input name /], (list), (table)',
    badge: 'FSH FULL TAGS',
    simpleExplanation:
      'लेआउट के लिए `(page)`, `(header)`, `(nav)`, `(main)`, `(section)`, `(box)`, `(footer)`; फ़ॉर्म के लिए `(form)`, `(label)`, `[input name /]`, `(select)`; और लिस्ट/टेबल के लिए `(list)`, `(numlist)`, `(item)`, `(table)`, `(row)`, `(th)`, `(cell)` का उपयोग करें।',
    notAllowedInFs: '<div><form><input name="user" /></form></div>',
    correctFsSyntax: '(box heroBox)\n  (form)\n    (label) नाम (/label)\n    [input user /]\n  (/form)\n(/box)',
    exampleCode: [
      `# FSH 3, 4 & 5: लेआउट, फ़ॉर्म, लिस्ट्स और टेबल्स`,
      `(page)`,
      `  (header) (h1) Dark Create FSH Portal (/h1) (/header)`,
      `  (nav) (span) Home (/span) | (span) Leaderboard (/span) (/nav)`,
      `  (main)`,
      `    (section)`,
      `      (box heroBox)`,
      `        (h3) खिलाड़ी फ़ॉर्म (Player Form) (/h3)`,
      `        (form)`,
      `          (label) खिलाड़ी का नाम (/label)`,
      `          [input player_name /]`,
      `          (label) मोड चुनें (/label)`,
      `          (select)`,
      `            (option) Battle Royale (/option)`,
      `            (option) Quiz Arena (/option)`,
      `          (/select)`,
      `          (textarea) अपनी प्रोफ़ाइल नोट लिखें... (/textarea)`,
      `          button सेव करें button / button`,
      `        (/form)`,
      `      (/box)`,
      `    (/section)`,
      `    (section)`,
      `      (h3) फ़ीचर लिस्ट और स्कोर टेबल (/h3)`,
      `      (list)`,
      `        (item) FireScript (.fs) Engine (/item)`,
      `        (item) FlameFire Script HTML (.fsh) (/item)`,
      `      (/list)`,
      `      (table)`,
      `        (row) (th) Player (/th) (th) Score (/th) (/row)`,
      `        (row) (cell) DarkHero (/cell) (cell) 1250 (/cell) (/row)`,
      `        (row) (cell) NovaCreator (/cell) (cell) 980 (/cell) (/row)`,
      `      (/table)`,
      `    (/section)`,
      `  (/main)`,
      `  (footer) (p) Powered by Dark Create FSH (/p) (/footer)`,
      `(/page)`,
    ].join('\n'),
    bulletTips: [
      'Layout & Containers: `(page)`, `(header)`, `(nav)`, `(main)`, `(section)`, `(article)`, `(aside)`, `(footer)`, `(box)`, `(span)`.',
      'Optional ID / Name on Any Tag: Write `(box heroBox) ... (/box)` to give an element an ID & name that `.fsc` (`#heroBox` or `heroBox`) and `.fs` (`page.getElementById("heroBox")`) can target!',
      'Forms & Inputs: `(form) ... (/form)`, `(label) नाम (/label)`, `[input name /]`, `(textarea) ... (/textarea)`, `(select) ... (/select)`, `(option) विकल्प (/option)`.',
      'Lists & Tables: `(list)`, `(numlist)`, `(item)`, `(table)`, `(row)`, `(th)`, `(cell)`.',
    ],
  },
  {
    id: 'fsc_basics_colors',
    languageTab: 'fsc',
    category: '1. FSC (.fsc — FireScript CSS): सिर्फ़ = और , (बिना : और ; के)',
    title: 'Use = for Assignment and , (Comma) to Separate Parts (bg, color, size, space, border - radius)',
    badge: 'FSC = AND ,',
    simpleExplanation:
      'सामान्य CSS में कोलन (`:`) और सेमीकोलन (`;`) लगते थे। `.fsc` (FireScript CSS) में कोलन (`:`) बिल्कुल हटा दिया गया है—हर जगह `=` लगाएँ और अलग-अलग हिस्सों को बांटने के लिए कॉमा (`,`) का इस्तेमाल करें!',
    notAllowedInFs: 'button {\n  background: #2563eb;\n  color: #ffffff;\n  border-radius: 10px;\n}',
    correctFsSyntax: 'button {\n  bg = #2563eb,\n  color = #ffffff,\n  size = 16px,\n  space = 12px,\n  border - radius = 10px\n}',
    exampleCode: [
      `# FSC 1: Use "=" and "," (No ":" and No ";")`,
      `button {`,
      `  bg = #2563eb,`,
      `  color = #ffffff,`,
      `  size = 16px,`,
      `  space = 12px,`,
      `  border - radius = 10px`,
      `}`,
      ``,
      `page {`,
      `  bg = #0b1120,`,
      `  color = #f8fafc,`,
      `  space = 20px,`,
      `  border - radius = 16px`,
      `}`,
      ``,
      `h1 {`,
      `  color = rgb(245, 197, 66),`,
      `  size = 24px`,
      `}`,
    ].join('\n'),
    bulletTips: [
      'Use = Only (Never :): Write `bg = #2563eb,` or `color = #ffffff,` using `=`. If `:` or `;` is typed, FireScript CSS shows a clear guidance message.',
      'Separate Parts with Comma (,): Put a comma `,` after each property part inside `{ ... }`.',
      'Easy Shorthand Names: `bg` (background), `color` (text color), `size` (font-size), `space` (padding), `out - space` (margin), and spaced hyphen names like `border - radius = 10px` work automatically!',
      'Selectors: Target FSH elements by tag (`button`, `page`, `box`, `h1`, `p`, `nav`, `table`), by ID (`#heroBox`), by class (`.card`), or by element name (`heroBox`).',
    ],
  },
  {
    id: 'fsc_size_spacing_layout',
    languageTab: 'fsc',
    category: '2. FSC (.fsc — FireScript CSS): साइज, दूरी और लेआउट (Size, Space & Flex Layout with = and ,)',
    title: 'bg, color, size, space, border - radius, width, height, gap & display = flex',
    badge: 'FSC SHORTHANDS',
    simpleExplanation:
      '`.fsh` फ़ाइल में पेज की चीज़ें बनती हैं (बटन, टेक्स्ट, फ़ोटो, बॉक्स) और `.fsc` फ़ाइल में उन्हीं चीज़ों का रंग (`bg`, `color`), साइज (`size`, `width`, `height`), दूरी (`space`, `margin`, `gap`) और गोलाई (`border - radius`) `=` और `,` के साथ सेट किया जाता है।',
    notAllowedInFs: '.box {\n  display: flex;\n  gap: 10px;\n  padding: 12px;\n}',
    correctFsSyntax: 'box {\n  display = flex,\n  flex - direction = column,\n  gap = 10px,\n  space = 14px,\n  border - radius = 12px\n}',
    exampleCode: [
      `# FSC 2: Size, Space & Flex Layout with = and ,`,
      `box {`,
      `  display = flex,`,
      `  flex - direction = column,`,
      `  justify - content = center,`,
      `  align - items = flex-start,`,
      `  gap = 10px,`,
      `  width = 100%,`,
      `  space = 16px,`,
      `  bg = #111827,`,
      `  border - radius = 12px`,
      `}`,
      ``,
      `#heroBox {`,
      `  bg = #1e293b,`,
      `  border = 1px solid #f5c542,`,
      `  overflow - y = auto`,
      `}`,
      ``,
      `input {`,
      `  width = 100%,`,
      `  height = 42px,`,
      `  space = 8px 12px,`,
      `  size = 14px,`,
      `  border - radius = 8px`,
      `}`,
    ].join('\n'),
    bulletTips: [
      'Shorthand & Standard Properties: `bg = #2563eb,`, `color = #ffffff,`, `size = 16px,`, `space = 12px,`, `border - radius = 10px` (or `background`, `font-size`, `padding`, `border-radius`).',
      'Spaced Hyphens Supported: You can write `border - radius = 10px`, `flex - direction = column`, `justify - content = center`, `align - items = center`, `overflow - y = auto`.',
      'Live Sync with .fsh: Any `.fsc` file in your Code Editor project automatically styles your `.fsh` Live Preview in real time!',
    ],
  },
  {
    id: 'fs_firebase_cloud_guide',
    languageTab: 'fs',
    category: '6. Firebase Cloud Guide (.fsh + .fsc + .fs + 2D/3D/App/Quiz)',
    title: 'Firebase Setup, Safe Public Config, Demo Fallback & file = "page.fsh" Open Function',
    badge: 'FIREBASE + FILE=',
    simpleExplanation:
      'Firebase के साथ काम करने के लिए 3 फ़ाइलों का उपयोग करें: 1) `.fsh` (FireScript High) पेज लेआउट बनाने के लिए, 2) `.fsc` (FireScript Color) `=` और `,` से स्टाइलिंग करने के लिए, और 3) `.fs` (FireScript) से Firebase डेटा पढ़ने/सेव करने के लिए। अगर आपने अभी अपना Firebase projectId नहीं डाला है, तो Dark Create अपने-आप सुरक्षित Demo Cloud Mode चलाता है ताकि कभी क्रैश या एरर न आए!',
    notAllowedInFs: 'const app = initializeApp({ privateSecretKey: "SECRET" });\ndocument.getElementById("score").innerHTML = score;',
    correctFsSyntax: 'firebaseConfig = { projectId = "YOUR_PROJECT_ID", apiKey = "YOUR_PUBLIC_WEB_API_KEY" }\ndb = firebase.initializeApp(firebaseConfig)\nfirebase.db.save("leaderboard", { player = "DarkHero", score = 1450 })\nfile = "leaderboard.fsh"',
    exampleCode: [
      `# =============================================================`,
      `# FIREBASE IN FIRESCRIPT (.fs) + FSH (.fsh) + FSC (.fsc)`,
      `# Step 1: Enter your public Firebase Web Config (or leave as placeholder for Demo Mode)`,
      `# Step 2: Read & Save records with firebase.db.get(...) and firebase.db.save(...)`,
      `# Step 3: Update .fsh UI elements via page.getElementById(...) and .innerFSH / .textContent`,
      `# =============================================================`,
      ``,
      `firebaseConfig = { projectId = "YOUR_FIREBASE_PROJECT_ID", apiKey = "YOUR_PUBLIC_API_KEY", collection = "dark_create_scores" }`,
      `cloud = firebase.initializeApp(firebaseConfig)`,
      ``,
      `# Save a player score or app record to Firebase (wrapped in safe error handling)`,
      `saveResult = firebase.db.save("leaderboard", { player = "DarkHero", score = 1850, mode = "3D Arena" })`,
      `ans.saveResult.value`,
      ``,
      `# Fetch live records from Firebase collection`,
      `topScores = firebase.db.get("leaderboard")`,
      `ans.topScores.value`,
      ``,
      `# Update .fsh page elements with live Firebase data`,
      `statusBox = page.getElementById("firebaseStatus")`,
      `statusBox.textContent = "Firebase Connected (Safe Demo/Live Sync Ready)"`,
      `statusBox.design.color = "rgb(52, 211, 153)"`,
      ``,
      `listBox = page.getElementById("firebaseList")`,
      `listBox.innerFSH = "(list) (item) #1 DarkHero — 1850 pts (/item) (item) #2 FlameQueen — 1620 pts (/item) (/list)"`,
      ``,
      `# Open another file or page on click using file = "<filename>"`,
      `file = "firebase_app.fsh"`,
      `Show on screen = "Firebase Sync Complete: 1850 pts"`,
    ].join('\n'),
    bulletTips: [
      '3-File Firebase Architecture: `.fsh` (FireScript High) defines UI boxes/inputs/buttons, `.fsc` (FireScript Color) styles them using `=` and `,`, and `.fs` (FireScript) runs `firebase.initializeApp(...)`, `firebase.db.get(...)`, and `firebase.db.save(...)`.',
      'Never Expose Private Keys: Only use public Web configuration fields (`projectId`, `apiKey` public web identifier) or leave the placeholder to test safely in built-in Demo Cloud mode.',
      'Open File Function (`file = ...`): Write `file = "page.fsh"` or `onOpen = "video.mp4"` in FireScript (or set `file =` in the Inspector) to open/switch to that file when clicked.',
      'Works Across All Modes: Use the Starter Templates menu to test runnable Firebase templates for Code Editor, 2D Game Leaderboard, 3D Game Checkpoint Save, Data/Video App, and Live Quiz Score Calculator!',
    ],
  },
];

export const ELEMENT_TYPE_LABELS: Record<string, string> = {
  app_button: 'Button',
  app_text: 'Text',
  app_image: 'Photo / Image',
  app_video_player: 'Video Player',
  app_music_player: 'Music Player',
  app_upload_audio: 'Audio Upload Button',
  app_upload_video: 'Video Upload Button',
  app_upload_photo: 'Photo Upload Button',
  app_notification_btn: 'Notification Button',
  app_exit_btn: 'Exit Button',
  app_fullscreen_btn: 'Fullscreen / Zoom Button',
  app_navbar: 'Navbar (Top / Flow)',
  app_down_navbar: 'Down Navbar (Bottom)',
  app_scrolling_page: 'Middle Scrolling Page',
  app_section: 'Page Section Link',
  ad_widget: 'Ad Slot Widget',
  leaderboard_widget: 'Leaderboard Widget',
};

export function getFriendlyElementTypeLabel(type: ObjectType): string {
  return ELEMENT_TYPE_LABELS[type] || type.replace(/_/g, ' ').toUpperCase();
}

export function detectLanguageFromFilename(fileName: string): {
  extension: string;
  language: string;
  badgeColor: string;
} {
  const clean = fileName.trim().toLowerCase();
  const dotIdx = clean.lastIndexOf('.');
  const ext = dotIdx >= 0 ? clean.slice(dotIdx) : '.fs';

  switch (ext) {
    case '.fa':
      return {
        extension: '.fa',
        language: 'Unified FireScript (.fa: FSC + FSH + FS)',
        badgeColor: '#A855F7',
      };
    case '.fs':
      return { extension: '.fs', language: 'FireScript (.fs)', badgeColor: '#F5C542' };
    case '.fsh':
      return { extension: '.fsh', language: 'FSH (.fsh FlameFire HTML)', badgeColor: '#FB923C' };
    case '.fsc':
      return { extension: '.fsc', language: 'FSC (.fsc FireScript CSS)', badgeColor: '#38BDF8' };
    case '.html':
    case '.htm':
      return { extension: '.html', language: 'HTML5', badgeColor: '#F97316' };
    case '.css':
      return { extension: '.css', language: 'CSS3', badgeColor: '#0EA5E9' };
    case '.js':
    case '.javascript':
    case '.mjs':
      return { extension: ext, language: 'JavaScript', badgeColor: '#FACC15' };
    case '.ts':
    case '.tsx':
      return { extension: ext, language: 'TypeScript', badgeColor: '#3B82F6' };
    case '.py':
      return { extension: '.py', language: 'Python 3', badgeColor: '#10B981' };
    case '.cpp':
    case '.cc':
    case '.cxx':
      return { extension: '.cpp', language: 'C++ (.cpp)', badgeColor: '#A855F7' };
    case '.cs':
      return { extension: '.cs', language: 'C# (.cs)', badgeColor: '#0EA5E9' };
    case '.c':
    case '.h':
      return { extension: ext, language: 'C (.c)', badgeColor: '#6366F1' };
    case '.json':
      return { extension: '.json', language: 'JSON', badgeColor: '#94A3B8' };
    case '.sql':
      return { extension: '.sql', language: 'SQL', badgeColor: '#EC4899' };
    case '.java':
      return { extension: '.java', language: 'Java', badgeColor: '#EF4444' };
    default:
      return { extension: ext, language: `Code (${ext})`, badgeColor: '#64748B' };
  }
}

export type ScriptLanguageChoice = 'cpp' | 'csharp' | 'c' | 'firescript' | 'fa';

export interface ScriptLanguageOptionMeta {
  id: ScriptLanguageChoice;
  label: string;
  shortBadge: string;
  extension: '.cpp' | '.cs' | '.c' | '.fs' | '.fa';
  description: string;
  isSplitThreeSection: boolean;
}

export const SCRIPT_LANGUAGE_OPTIONS: ScriptLanguageOptionMeta[] = [
  {
    id: 'firescript',
    label: 'FireScript',
    shortBadge: '.fs',
    extension: '.fs',
    description: 'Single clean code editor for Dark Create FireScript (.fs) game & app logic.',
    isSplitThreeSection: false,
  },
  {
    id: 'fa',
    label: 'FA (FireScript All)',
    shortBadge: '.fa (3-Section Split)',
    extension: '.fa',
    description:
      'Divides the code editor into 3 sections from top to bottom: Top (FSH Layout), Middle (FSC Styling), Bottom (FS Logic).',
    isSplitThreeSection: true,
  },
  {
    id: 'cpp',
    label: 'C++',
    shortBadge: '.cpp',
    extension: '.cpp',
    description: 'Single clean code editor for high-performance C++ (.cpp) engine & physics scripts.',
    isSplitThreeSection: false,
  },
  {
    id: 'csharp',
    label: 'C#',
    shortBadge: '.cs',
    extension: '.cs',
    description: 'Single clean code editor for object-oriented C# (.cs) component & game behavior scripts.',
    isSplitThreeSection: false,
  },
  {
    id: 'c',
    label: 'C',
    shortBadge: '.c',
    extension: '.c',
    description: 'Single clean code editor for low-level C (.c) core & systems routines.',
    isSplitThreeSection: false,
  },
];

export function splitFaContentIntoSections(
  rawFa: string,
  fallbackObjectName = 'HeroElement'
): {
  fsh: string;
  fsc: string;
  fs: string;
} {
  const normalized = (rawFa || '').replace(/\r\n/g, '\n');
  const extractTag = (tag: 'FSH' | 'FSC' | 'FS'): string | null => {
    const openRegex = new RegExp(`\\(\\s*${tag}\\s*\\)`, 'i');
    const closeRegex = new RegExp(`\\(\\s*\\/\\s*${tag}\\s*\\)`, 'i');
    const openMatch = openRegex.exec(normalized);
    const closeMatch = closeRegex.exec(normalized);
    if (!openMatch || !closeMatch || closeMatch.index < openMatch.index) return null;
    return normalized
      .slice(openMatch.index + openMatch[0].length, closeMatch.index)
      .replace(/^\n+|\n+$/g, '');
  };

  const fshExtracted = extractTag('FSH');
  const fscExtracted = extractTag('FSC');
  const fsExtracted = extractTag('FS');

  const cleanId = fallbackObjectName.replace(/[^a-zA-Z0-9_]/g, '_') || 'HeroElement';

  if (fshExtracted !== null || fscExtracted !== null || fsExtracted !== null) {
    return {
      fsh:
        fshExtracted ??
        `(page)\n  (box ${cleanId})\n    (h2) ${fallbackObjectName} (/h2)\n    button Action Button button / button\n  (/box)\n(/page)`,
      fsc:
        fscExtracted ??
        `#${cleanId} {\n  bg = #1e293b,\n  color = #f8fafc,\n  space = 14px,\n  border - radius = 12px\n}\nbutton {\n  bg = #2563eb,\n  color = #ffffff,\n  border - radius = 10px\n}`,
      fs:
        fsExtracted ??
        `On start :\n  speed = 5p\n;\n\nOn click :\n  Show on screen = "${fallbackObjectName} triggered in FA"\n;`,
    };
  }

  // If existing script was plain FireScript/C++/C#/C, preserve it inside the Bottom FS section
  return {
    fsh: `(page)\n  (box ${cleanId})\n    (h2) ${fallbackObjectName} (/h2)\n    button Trigger ${fallbackObjectName} button / button\n  (/box)\n(/page)`,
    fsc: `#${cleanId} {\n  bg = #1e293b,\n  color = #f8fafc,\n  space = 14px,\n  border - radius = 12px\n}\nbutton {\n  bg = #2563eb,\n  color = #ffffff,\n  border - radius = 10px\n}`,
    fs:
      normalized.trim() ||
      `On start :\n  speed = 5p\n;\n\nOn click :\n  Show on screen = "${fallbackObjectName} triggered in FA"\n;`,
  };
}

export function combineFaSections(sections: {
  fsh: string;
  fsc: string;
  fs: string;
}): string {
  return [
    `(FSH)`,
    sections.fsh.trim(),
    `(/FSH)`,
    ``,
    `(FSC)`,
    sections.fsc.trim(),
    `(/FSC)`,
    ``,
    `(FS)`,
    sections.fs.trim(),
    `(/FS)`,
  ].join('\n');
}

export function createStarterScriptForLanguageChoice(
  lang: ScriptLanguageChoice,
  targetName = 'Hero_Object'
): string {
  const safeClass = targetName.replace(/[^a-zA-Z0-9_]/g, '_') || 'HeroObject';
  switch (lang) {
    case 'cpp':
      return [
        `// ${targetName}.cpp — C++ Script (Single Editor View)`,
        `#include <iostream>`,
        `#include <string>`,
        ``,
        `int main() {`,
        `    std::string objectName = "${targetName}";`,
        `    int speed = 8;`,
        `    std::cout << "[C++] Running behavior for " << objectName << " at speed " << speed << std::endl;`,
        `    return 0;`,
        `}`,
      ].join('\n');
    case 'csharp':
      return [
        `// ${targetName}.cs — C# Script (Single Editor View)`,
        `using System;`,
        ``,
        `public class ${safeClass}Controller {`,
        `    public static void Main() {`,
        `        string objectName = "${targetName}";`,
        `        int speed = 8;`,
        `        Console.WriteLine("[C#] Active Controller: " + objectName + " (Speed: " + speed + ")");`,
        `    }`,
        `}`,
      ].join('\n');
    case 'c':
      return [
        `// ${targetName}.c — C Script (Single Editor View)`,
        `#include <stdio.h>`,
        ``,
        `int main(void) {`,
        `    const char* objectName = "${targetName}";`,
        `    int speed = 8;`,
        `    printf("[C] Initialized %s with speed %d\\n", objectName, speed);`,
        `    return 0;`,
        `}`,
      ].join('\n');
    case 'fa':
      return combineFaSections(splitFaContentIntoSections('', targetName));
    case 'firescript':
    default:
      return [
        `On start :`,
        `  speed = 6p`,
        `;`,
        ``,
        `On click :`,
        `  Show on screen = "${targetName} Active!"`,
        `;`,
      ].join('\n');
  }
}

export function createStarterContentForFile(fileName: string, projectName = 'Dark Create App'): string {
  const { extension } = detectLanguageFromFilename(fileName);
  switch (extension) {
    case '.fa':
      return [
        `# ${fileName} — Dark Create Unified .fa File (All-in-One: FSC + FSH + FS)`,
        `# Block Order: Top (FSC) ... (/FSC) | Middle (FSH) ... (/FSH) | Bottom (FS) ... (/FS)`,
        ``,
        `(FSC)`,
        `  // ऊपर कलर और स्टाइलिंग (Use "=" and "," — never ":" or ";")`,
        `  page {`,
        `    bg = #090d16,`,
        `    color = #f8fafc,`,
        `    space = 20px,`,
        `    border - radius = 16px`,
        `  }`,
        `  h1 {`,
        `    color = rgb(245, 197, 66),`,
        `    size = 24px`,
        `  }`,
        `  button {`,
        `    bg = #2563eb,`,
        `    color = #ffffff,`,
        `    size = 15px,`,
        `    space = 10px 18px,`,
        `    border - radius = 10px`,
        `  }`,
        `  box {`,
        `    display = flex,`,
        `    flex - direction = column,`,
        `    gap = 10px,`,
        `    bg = #111827,`,
        `    space = 16px,`,
        `    border - radius = 12px`,
        `  }`,
        `  #heroBox {`,
        `    bg = #172554,`,
        `    border = 1px solid #38bdf8`,
        `  }`,
        `  #statusCard {`,
        `    bg = #064e3b,`,
        `    border = 1px solid #10b981`,
        `  }`,
        `(/FSC)`,
        ``,
        `(FSH)`,
        `  // बीच में डिजाइन और बटन (FSH Layout, Inputs, Buttons & Media)`,
        `  (page)`,
        `    (header)`,
        `      (h1) ${projectName} — Unified .fa File (/h1)`,
        `      (p) एक ही .fa फ़ाइल में ऊपर (bold) (FSC) (/bold), बीच में (bold) (FSH) (/bold) और नीचे (bold) (FS) (/bold)! (/p)`,
        `    (/header)`,
        `    (nav)`,
        `      (link Home_Page) Home (/link)`,
        `      (span) | (/span)`,
        `      (link Leaderboard_Page) Leaderboard (/link)`,
        `    (/nav)`,
        `    (main)`,
        `      (section)`,
        `        (box heroBox)`,
        `          (h2) Creator Control Hub (/h2)`,
        `          (p) नीचे दिए गए बटन और इनपुट सीधे नीचे के (FS) ब्लॉक से कंट्रोल होते हैं: (/p)`,
        `          [input creator_name /]`,
        `          button Launch .fa Action button / button`,
        `          button Sync Cloud Score button / button`,
        `        (/box)`,
        `      (/section)`,
        `      (section)`,
        `        (box statusCard)`,
        `          (h3) Live FireScript Output (/h3)`,
        `          (p) Initializing .fa runtime... (/p)`,
        `        (/box)`,
        `      (/section)`,
        `    (/main)`,
        `    (footer)`,
        `      (p) Powered by Dark Create Unified .fa Engine (FSC + FSH + FS) (/p)`,
        `    (/footer)`,
        `  (/page)`,
        `(/FSH)`,
        ``,
        `(FS)`,
        `  // सबसे नीचे स्क्रिप्ट/लॉजिक (FireScript without let/const/var)`,
        `  appName = "${projectName}"`,
        `  score = 1200 + 350`,
        `  ans.score`,
        `  ans.score.value`,
        ``,
        `  statusBox = page.getElementById("statusCard")`,
        `  statusBox.innerFSH = "(h3) Unified .fa Runtime Active (/h3) (p) Score Computed in (FS): 1550 pts (/p)"`,
        `  statusBox.design.color = "rgb(167, 243, 208)"`,
        ``,
        `  fixTimeout(() => {`,
        `    Show on screen = "Unified .fa (FSC + FSH + FS) Ready!"`,
        `  }, 200)`,
        `(/FS)`,
      ].join('\n');

    case '.fs':
      return [
        `# ${fileName} — Dark Create FireScript (.fs)`,
        `# Rules: No let/const/var. Use "n" for undefined, "page.getElementById" / "page.getElementByName", ".innerFSH" & ".textContent".`,
        ``,
        `appName = "${projectName}"`,
        `welcomeText = \`Running \${appName} on FireScript (.fs)\``,
        `pendingToken = n`,
        `data = null`,
        `num = 4 + 4`,
        `ans.num`,
        `ans.num.value`,
        ``,
        `# Array & Object in FireScript Style`,
        `levels = [1, 2, 3]`,
        `levels.push 4`,
        `config = { title = appName, mode = "Premium", active = true }`,
        `ans.levels.value`,
        `ans.config.value`,
        ``,
        `# page.getElementById, page.getElementByName, .innerFSH & .textContent`,
        `banner = page.getElementById("MainBanner")`,
        `banner.textContent = welcomeText`,
        `banner.design.color = "rgb(245, 197, 66)"`,
        `banner.classList.add("fs-ready")`,
        ``,
        `cardBox = page.getElementByName("HeroCard")`,
        `cardBox.innerFSH = "(h3) FSH Inside FireScript (/h3) (p) Click below to start (/p) button Play Now button / button"`,
        ``,
        `fixTimeout(() => {`,
        `  Show on screen = "FireScript (.fs), FSH (.fsh) & FSC (.fsc) Ready"`,
        `}, 300)`,
      ].join('\n');

    case '.fsh':
      return [
        `# ${fileName} — FlameFire Script HTML (.fsh)`,
        `# Styled live by styles.fsc (FireScript CSS)!`,
        ``,
        `(page)`,
        `  (header)`,
        `    (h1) ${projectName} — FSH & FSC Live (/h1)`,
        `    (p) यह पेज (bold) .fsh (/bold) और (italic) .fsc (FireScript CSS) (/italic) से बना है! (/p)`,
        `  (/header)`,
        `  (nav)`,
        `    (link Home_Page) Home (/link)`,
        `    (span) | (/span)`,
        `    (link Leaderboard) Leaderboard (/link)`,
        `  (/nav)`,
        `  (hr /)`,
        `  (main)`,
        `    (section)`,
        `      (box heroBox)`,
        `        (h2) Welcome Creator (/h2)`,
        `        (p) नीचे दिए गए FSH बटन, इमेज, वीडियो और ऑडियो देखें: (/p)`,
        `        button शुरू करें button / button`,
        `        button Play Game button / button`,
        `        (br /)`,
        `        [img logo.png /]`,
        `        [video trailer_clip.mp4 /]`,
        `        [audio theme_song.mp3 /]`,
        `      (/box)`,
        `    (/section)`,
        `    (section)`,
        `      (h3) Quick Form & Leaderboard Table (/h3)`,
        `      (form)`,
        `        (label) Creator Name (/label)`,
        `        [input creator_name /]`,
        `        (select)`,
        `          (option) FireScript (.fs) (/option)`,
        `          (option) FlameFire HTML (.fsh) (/option)`,
        `          (option) FireScript CSS (.fsc) (/option)`,
        `        (/select)`,
        `      (/form)`,
        `      (list)`,
        `        (item) .fsh builds page elements without < or > (/item)`,
        `        (item) .fsc styles elements using = and , (no : or ;) (/item)`,
        `      (/list)`,
        `      (table)`,
        `        (row) (th) Rank (/th) (th) Creator (/th) (th) Status (/th) (/row)`,
        `        (row) (cell) #1 (/cell) (cell) DarkHero (/cell) (cell) Verified (/cell) (/row)`,
        `      (/table)`,
        `    (/section)`,
        `  (/main)`,
        `  (footer)`,
        `    (p) Powered by Dark Create FSH (.fsh) + FSC (.fsc) (/p)`,
        `  (/footer)`,
        `(/page)`,
      ].join('\n');

    case '.fsc':
      return [
        `# ${fileName} — FireScript CSS (.fsc)`,
        `# Rules: Use "=" for assignment and "," (comma) to separate parts! (Never use ":" or ";")`,
        ``,
        `button {`,
        `  bg = #2563eb,`,
        `  color = #ffffff,`,
        `  size = 16px,`,
        `  space = 12px,`,
        `  border - radius = 10px`,
        `}`,
        ``,
        `page {`,
        `  bg = #0b1120,`,
        `  color = #f8fafc,`,
        `  space = 20px,`,
        `  border - radius = 16px`,
        `}`,
        ``,
        `h1 {`,
        `  color = rgb(245, 197, 66),`,
        `  size = 24px`,
        `}`,
        ``,
        `box {`,
        `  display = flex,`,
        `  flex - direction = column,`,
        `  gap = 10px,`,
        `  bg = #111827,`,
        `  space = 16px,`,
        `  border - radius = 12px`,
        `}`,
        ``,
        `#heroBox {`,
        `  bg = #172554,`,
        `  border = 1px solid #38bdf8`,
        `}`,
        ``,
        `input {`,
        `  width = 100%,`,
        `  height = 42px,`,
        `  space = 8px 12px,`,
        `  border - radius = 8px`,
        `}`,
      ].join('\n');

    case '.html':
      return [
        `<!DOCTYPE html>`,
        `<html lang="en">`,
        `<head>`,
        `  <meta charset="UTF-8" />`,
        `  <title>${projectName}</title>`,
        `  <link rel="stylesheet" href="styles.css" />`,
        `</head>`,
        `<body>`,
        `  <div class="app-card">`,
        `    <span class="badge">DARK CREATE CODE EDITOR</span>`,
        `    <h1 id="title">${projectName}</h1>`,
        `    <p id="status">Interactive HTML + CSS + JS + FireScript Workspace</p>`,
        `    <button id="actionBtn" onclick="runAppAction()">Launch Action</button>`,
        `  </div>`,
        `  <script src="app.js"></script>`,
        `</body>`,
        `</html>`,
      ].join('\n');

    case '.css':
      return [
        `body {`,
        `  margin: 0;`,
        `  font-family: system-ui, -apple-system, sans-serif;`,
        `  background: linear-gradient(145deg, #090d16, #151e32);`,
        `  color: #f8fafc;`,
        `  min-height: 100vh;`,
        `  display: flex;`,
        `  align-items: center;`,
        `  justify-content: center;`,
        `}`,
        `.app-card {`,
        `  background: rgba(17, 24, 39, 0.92);`,
        `  border: 1px solid rgba(212, 175, 55, 0.45);`,
        `  border-radius: 16px;`,
        `  padding: 28px;`,
        `  max-width: 420px;`,
        `  text-align: center;`,
        `  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);`,
        `}`,
        `.badge {`,
        `  font-size: 11px;`,
        `  font-weight: 700;`,
        `  letter-spacing: 0.08em;`,
        `  color: #f5c542;`,
        `}`,
        `button {`,
        `  margin-top: 14px;`,
        `  background: #2563eb;`,
        `  color: #ffffff;`,
        `  border: none;`,
        `  padding: 10px 20px;`,
        `  border-radius: 10px;`,
        `  font-weight: 600;`,
        `  cursor: pointer;`,
        `}`,
        `button:hover {`,
        `  background: #3b82f6;`,
        `}`,
      ].join('\n');

    case '.js':
    case '.javascript':
    case '.ts':
      return [
        `// ${fileName} — JavaScript Runtime Module`,
        `let clickCount = 0;`,
        ``,
        `function runAppAction() {`,
        `  clickCount += 1;`,
        `  const statusEl = document.getElementById('status');`,
        `  if (statusEl) {`,
        `    statusEl.textContent = 'Action triggered ' + clickCount + ' time(s)!';`,
        `  }`,
        `  console.log('[Dark Create JS] Action count:', clickCount);`,
        `}`,
        ``,
        `console.log('${projectName} JavaScript module initialized.');`,
      ].join('\n');

    case '.py':
      return [
        `# ${fileName} — Python 3 Script`,
        `def calculate_level_bonus(level, base_score):`,
        `    return base_score + (level * 150)`,
        ``,
        `player = "DarkCreator"`,
        `score = calculate_level_bonus(3, 500)`,
        `print(f"[Python] Player: {player}")`,
        `print(f"[Python] Computed Level 3 Score: {score} pts")`,
        `for step in range(1, 4):`,
        `    print(f"Step {step}: System verified")`,
      ].join('\n');

    case '.cpp':
      return [
        `// ${fileName} — C++ Engine Module`,
        `#include <iostream>`,
        `#include <string>`,
        ``,
        `int main() {`,
        `    std::string engine = "${projectName} C++ Core";`,
        `    int fps = 60;`,
        `    std::cout << "[C++] Initialized: " << engine << std::endl;`,
        `    std::cout << "[C++] Target Frame Rate: " << fps << " FPS" << std::endl;`,
        `    return 0;`,
        `}`,
      ].join('\n');

    case '.cs':
      return [
        `// ${fileName} — C# Game & App Behavior Module`,
        `using System;`,
        ``,
        `public class DarkCreateBehavior {`,
        `    public static void Main() {`,
        `        string appTitle = "${projectName} C# Runtime";`,
        `        int targetFps = 60;`,
        `        Console.WriteLine("[C#] Initialized: " + appTitle);`,
        `        Console.WriteLine("[C#] Target Frame Rate: " + targetFps + " FPS");`,
        `    }`,
        `}`,
      ].join('\n');

    case '.c':
    case '.h':
      return [
        `// ${fileName} — C Systems Module`,
        `#include <stdio.h>`,
        ``,
        `int main(void) {`,
        `    const char* engine = "${projectName} C Core";`,
        `    int fps = 60;`,
        `    printf("[C] Initialized: %s (%d FPS)\\n", engine, fps);`,
        `    return 0;`,
        `}`,
      ].join('\n');

    default:
      return `// ${fileName}\n`;
  }
}

export function createFirebaseCodeEditorFiles(projectName = 'Firebase Cloud App'): CodeEditorFile[] {
  const now = new Date().toLocaleTimeString();
  const wsSalt = `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const fshContent = [
    `# firebase_app.fsh — FireScript High (.fsh) Layout for Firebase Cloud App`,
    `# STEP 1: This .fsh file defines the page structure, inputs, buttons, and live status/list containers.`,
    `# STEP 2: firebase_style.fsc styles these elements using "=" and "," (no ":" or ";").`,
    `# STEP 3: firebase_logic.fs connects to Firebase (or safe Demo Mode) and updates #firebaseStatus & #firebaseList.`,
    ``,
    `(page)`,
    `  (header)`,
    `    (h1) ${projectName} — Firebase Cloud Studio (.fsh + .fsc + .fs) (/h1)`,
    `    (p) Safe Firebase Template: Works out-of-the-box in Demo Cloud Mode or with your public Firebase projectId! (/p)`,
    `  (/header)`,
    `  (nav)`,
    `    (link Home_Page) Cloud Dashboard (/link)`,
    `    (span) | (/span)`,
    `    (link Leaderboard_Page) Live Leaderboard (/link)`,
    `    (span) | (/span)`,
    `    (link Video_Feed) Firebase Media (/link)`,
    `  (/nav)`,
    `  (main)`,
    `    (section)`,
    `      (box firebaseStatus)`,
    `        (h3) Firebase Connection Status (/h3)`,
    `        (p) Status: Connected (Demo Fallback Active — Replace projectId in firebase_logic.fs for live cloud) (/p)`,
    `      (/box)`,
    `    (/section)`,
    `    (section)`,
    `      (box heroBox)`,
    `        (h2) Save Record / Score to Firebase (/h2)`,
    `        (form)`,
    `          (label) Player or Creator Name (/label)`,
    `          [input player_name /]`,
    `          (label) Score / Data Value (/label)`,
    `          [input player_score /]`,
    `          (label) Category (/label)`,
    `          (select)`,
    `            (option) 2D Game High Score (/option)`,
    `            (option) 3D World Checkpoint (/option)`,
    `            (option) Video & Media Feed (/option)`,
    `            (option) Quiz Final Score (/option)`,
    `          (/select)`,
    `          button Save to Firebase Cloud button / button`,
    `          button Load Live Firebase Data button / button`,
    `        (/form)`,
    `      (/box)`,
    `    (/section)`,
    `    (section)`,
    `      (box firebaseList)`,
    `        (h3) Live Firebase Collection Records (leaderboard) (/h3)`,
    `        (table)`,
    `          (row) (th) Rank (/th) (th) Name (/th) (th) Mode (/th) (th) Score (/th) (/row)`,
    `          (row) (cell) #1 (/cell) (cell) DarkHero (/cell) (cell) 3D Arena (/cell) (cell) 1850 pts (/cell) (/row)`,
    `          (row) (cell) #2 (/cell) (cell) FlameQueen (/cell) (cell) 2D Racing (/cell) (cell) 1620 pts (/cell) (/row)`,
    `          (row) (cell) #3 (/cell) (cell) QuizMaster (/cell) (cell) Live Quiz (/cell) (cell) 1490 pts (/cell) (/row)`,
    `        (/table)`,
    `      (/box)`,
    `    (/section)`,
    `  (/main)`,
    `  (footer)`,
    `    (p) Powered by Dark Create Firebase Engine (.fsh + .fsc + .fs) — Zero Secret Keys Exposed (/p)`,
    `  (/footer)`,
    `(/page)`,
  ].join('\n');

  const fscContent = [
    `# firebase_style.fsc — FireScript Color (.fsc) Styling for Firebase App`,
    `# STRICT RULE: Use "=" for assignment and "," (comma) to separate properties! Never use ":" or ";".`,
    ``,
    `page {`,
    `  bg = #090d16,`,
    `  color = #f8fafc,`,
    `  space = 20px,`,
    `  border - radius = 16px`,
    `}`,
    ``,
    `h1 {`,
    `  color = rgb(245, 197, 66),`,
    `  size = 22px`,
    `}`,
    ``,
    `h2 {`,
    `  color = #38bdf8,`,
    `  size = 18px`,
    `}`,
    ``,
    `button {`,
    `  bg = #f59e0b,`,
    `  color = #090d16,`,
    `  size = 14px,`,
    `  space = 10px 18px,`,
    `  border - radius = 10px`,
    `}`,
    ``,
    `box {`,
    `  display = flex,`,
    `  flex - direction = column,`,
    `  gap = 10px,`,
    `  bg = #111827,`,
    `  space = 16px,`,
    `  border - radius = 12px`,
    `}`,
    ``,
    `#firebaseStatus {`,
    `  bg = #064e3b,`,
    `  color = #a7f3d0,`,
    `  border = 1px solid #10b981,`,
    `  border - radius = 12px`,
    `}`,
    ``,
    `#heroBox {`,
    `  bg = #1e293b,`,
    `  border = 1px solid #f59e0b`,
    `}`,
    ``,
    `input {`,
    `  width = 100%,`,
    `  height = 40px,`,
    `  space = 8px 12px,`,
    `  size = 13px,`,
    `  border - radius = 8px`,
    `}`,
  ].join('\n');

  const fsContent = [
    `# firebase_logic.fs — FireScript (.fs) Firebase Cloud Logic`,
    `# ============================================================================`,
    `# HOW TO USE THIS FIREBASE TEMPLATE:`,
    `# 1. Enter your public Firebase Web Config below (projectId & public apiKey).`,
    `#    - Never put private admin/service-account keys in client code!`,
    `#    - If you keep "YOUR_FIREBASE_PROJECT_ID", Dark Create automatically uses`,
    `#      built-in Demo Cloud Fallback so you can test immediately with 0 errors.`,
    `# 2. Use firebase.db.save(collection, data) to write scores/checkpoints/data.`,
    `# 3. Use firebase.db.get(collection) to read records and render them into .fsh`,
    `#    via page.getElementById(...) and .innerFSH / .textContent.`,
    `# ============================================================================`,
    ``,
    `firebaseConfig = { projectId = "YOUR_FIREBASE_PROJECT_ID", apiKey = "YOUR_PUBLIC_WEB_API_KEY", collection = "leaderboard" }`,
    `cloudApp = firebase.initializeApp(firebaseConfig)`,
    `ans.cloudApp.value`,
    ``,
    `# Save Player High Score & 3D Checkpoint to Firebase`,
    `newRecord = { player = "DarkHero", score = 1850, level = 5, checkpoint = "Neon_Tower_3D" }`,
    `saveStatus = firebase.db.save("leaderboard", newRecord)`,
    `ans.saveStatus.value`,
    ``,
    `# Read Live Records from Firebase Collection`,
    `leaderboardData = firebase.db.get("leaderboard")`,
    `ans.leaderboardData.value`,
    ``,
    `# Update .fsh UI Elements (#firebaseStatus & #firebaseList) using .textContent and .innerFSH`,
    `statusEl = page.getElementById("firebaseStatus")`,
    `statusEl.textContent = "Firebase Cloud Synced: 3 Records Loaded (Safe Demo/Live Mode)"`,
    `statusEl.design.color = "rgb(52, 211, 153)"`,
    ``,
    `listEl = page.getElementById("firebaseList")`,
    `listEl.innerFSH = "(h3) Live Firebase Leaderboard (/h3) (list) (item) #1 DarkHero — 1850 pts (Neon_Tower_3D) (/item) (item) #2 FlameQueen — 1620 pts (Hill_Climb_2D) (/item) (item) #3 QuizMaster — 1490 pts (Quiz_Pro) (/item) (/list)"`,
    ``,
    `# Open linked FSH file when triggered`,
    `file = "firebase_app.fsh"`,
    `Show on screen = "Firebase (.fsh + .fsc + .fs) Connected & Synced!"`,
  ].join('\n');

  const faUnifiedFirebaseContent = [
    `# firebase_unified.fa — Single Unified .fa File (FSC + FSH + FS Firebase Template)`,
    `(FSC)`,
    `  // ऊपर कलर और स्टाइलिंग`,
    `  page { bg = #090d16, color = #f8fafc, space = 20px, border - radius = 16px }`,
    `  h1 { color = rgb(245, 197, 66), size = 22px }`,
    `  button { bg = #f59e0b, color = #090d16, size = 14px, space = 10px 18px, border - radius = 10px }`,
    `  #firebaseStatus { bg = #064e3b, color = #a7f3d0, border = 1px solid #10b981, space = 14px, border - radius = 12px }`,
    `  #firebaseList { bg = #1e293b, border = 1px solid #38bdf8, space = 14px, border - radius = 12px }`,
    `(/FSC)`,
    ``,
    `(FSH)`,
    `  // बीच में डिजाइन और बटन`,
    `  (page)`,
    `    (header)`,
    `      (h1) ${projectName} — Unified .fa Firebase Cloud (/h1)`,
    `      (p) All-in-one .fa file combining (FSC) styling, (FSH) layout, and (FS) Firebase logic! (/p)`,
    `    (/header)`,
    `    (main)`,
    `      (box firebaseStatus)`,
    `        (p) Connecting to Firebase... (/p)`,
    `      (/box)`,
    `      (box firebaseList)`,
    `        (h3) Leaderboard Records (/h3)`,
    `        button Save Score to Firebase button / button`,
    `      (/box)`,
    `    (/main)`,
    `  (/page)`,
    `(/FSH)`,
    ``,
    `(FS)`,
    `  // सबसे नीचे स्क्रिप्ट/लॉजिक`,
    `  firebaseConfig = { projectId = "YOUR_FIREBASE_PROJECT_ID", apiKey = "YOUR_PUBLIC_WEB_API_KEY", collection = "leaderboard" }`,
    `  cloudApp = firebase.initializeApp(firebaseConfig)`,
    `  saveStatus = firebase.db.save("leaderboard", { player = "DarkHero", score = 1990, mode = "Unified .fa" })`,
    `  ans.saveStatus.value`,
    `  statusEl = page.getElementById("firebaseStatus")`,
    `  statusEl.textContent = "Unified .fa Firebase Connected (1990 pts synced)"`,
    `  Show on screen = "Unified .fa Firebase Ready!"`,
    `(/FS)`,
  ].join('\n');

  const pyContent = [
    `# firebase_helper.py — Python 3 Firebase Score & Quiz Analytics Script`,
    `def calculate_quiz_score(correct_count, wrong_count, streak_bonus):`,
    `    base = correct_count * 100`,
    `    penalty = wrong_count * 20`,
    `    total = max(0, base - penalty + streak_bonus)`,
    `    return total`,
    ``,
    `final_score = calculate_quiz_score(8, 2, 150)`,
    `print(f"[Firebase Quiz Analytics] Correct: 8, Wrong: 2, Streak Bonus: +150")`,
    `print(f"[Firebase Quiz Analytics] Final Synced Score: {final_score} pts")`,
  ].join('\n');

  const rawFiles: Array<{ name: string; content: string }> = [
    { name: 'firebase_unified.fa', content: faUnifiedFirebaseContent },
    { name: 'firebase_logic.fs', content: fsContent },
    { name: 'firebase_app.fsh', content: fshContent },
    { name: 'firebase_style.fsc', content: fscContent },
    { name: 'firebase_helper.py', content: pyContent },
  ];

  return rawFiles.map((item, idx) => {
    const info = detectLanguageFromFilename(item.name);
    return {
      id: `codefile_${wsSalt}_${idx + 1}_${item.name.replace(/[^a-z0-9]/gi, '_')}`,
      name: item.name,
      extension: info.extension,
      language: info.language,
      content: item.content,
      updatedAt: now,
    };
  });
}

export function createDefaultCodeEditorFiles(projectName = 'Dark Create App'): CodeEditorFile[] {
  const now = new Date().toLocaleTimeString();
  const wsSalt = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const names = [
    'unified_app.fa',
    'main.fs',
    'page.fsh',
    'styles.fsc',
    'firebase_logic.fs',
    'index.html',
    'styles.css',
    'app.js',
    'main.py',
    'engine.cpp',
  ];
  const fbFiles = createFirebaseCodeEditorFiles(projectName);
  const fbFsFile = fbFiles.find((f) => f.name === 'firebase_logic.fs') || fbFiles[0];
  return names.map((name, idx) => {
    const info = detectLanguageFromFilename(name);
    const content =
      name === 'firebase_logic.fs'
        ? fbFsFile.content
        : createStarterContentForFile(name, projectName);
    return {
      id: `codefile_${wsSalt}_${idx + 1}_${name.replace(/[^a-z0-9]/gi, '_')}`,
      name,
      extension: info.extension,
      language: info.language,
      content,
      updatedAt: now,
    };
  });
}

function escapeHtmlSafe(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function splitTopLevelCommas(input: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '(') depth += 1;
    else if (ch === ')' && depth > 0) depth -= 1;
    if (ch === ',' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function normalizeFscPropertyName(rawProp: string): string {
  const compact = rawProp
    .trim()
    .toLowerCase()
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, '-');
  const shorthandMap: Record<string, string> = {
    bg: 'background',
    'bg-color': 'background-color',
    color: 'color',
    size: 'font-size',
    'text-size': 'font-size',
    space: 'padding',
    'inner-space': 'padding',
    'out-space': 'margin',
    'outer-space': 'margin',
    radius: 'border-radius',
    'border-radius': 'border-radius',
    w: 'width',
    h: 'height',
    align: 'text-align',
    shadow: 'box-shadow',
  };
  return shorthandMap[compact] || compact;
}

/**
 * Parses and validates FSC (FireScript CSS, .fsc) files.
 * - Strictly uses `=` for property assignment (never `:`) and separates parts with `,` (never `;`).
 * - Supports shorthand property names (`bg`, `color`, `size`, `space`, `out - space`) and spaced hyphen names (`border - radius`).
 * - Maps FSH tag selectors (`page`, `box`, `button`, `list`, `numlist`, `item`, `row`, `cell`, etc.),
 *   `#id`, `.class`, and `[data-fsh-name="..."]` cleanly so styles apply live to `.fsh` elements.
 */
export function parseFscToCss(rawFsc: string): FscParseResult {
  const issues: FireScriptValidationIssue[] = [];
  const cssOutputLines: string[] = [];
  let ruleCount = 0;

  const fshSelectorAliasMap: Record<string, string> = {
    page: '.fsh-page',
    header: '.fsh-header, header',
    nav: '.fsh-nav, nav',
    main: '.fsh-main, main',
    section: '.fsh-section, section',
    article: '.fsh-article, article',
    aside: '.fsh-aside, aside',
    footer: '.fsh-footer, footer',
    box: '.fsh-box',
    span: '.fsh-span, span',
    h1: '.fsh-h1, h1',
    h2: '.fsh-h2, h2',
    h3: '.fsh-h3, h3',
    h4: '.fsh-h4, h4',
    h5: '.fsh-h5, h5',
    h6: '.fsh-h6, h6',
    p: '.fsh-p, p',
    bold: '.fsh-bold, strong',
    italic: '.fsh-italic, em',
    underline: '.fsh-underline, u',
    button: '.fsh-btn, button',
    link: '.fsh-link, a',
    img: '.fsh-img, .fsh-img-card, img',
    video: '.fsh-video, .fsh-video-card, video',
    audio: '.fsh-audio, .fsh-audio-card, audio',
    frame: '.fsh-frame-card, iframe',
    form: '.fsh-form, form',
    label: '.fsh-label, label',
    input: '.fsh-input, input',
    textarea: '.fsh-textarea, textarea',
    select: '.fsh-select, select',
    option: '.fsh-option, option',
    list: '.fsh-list, ul',
    numlist: '.fsh-numlist, ol',
    item: '.fsh-item, li',
    table: '.fsh-table, table',
    row: '.fsh-row, tr',
    th: '.fsh-th, th',
    cell: '.fsh-cell, td',
  };

  try {
    const lines = (rawFsc || '').replace(/\r\n/g, '\n').split('\n');
    let insideBlock = false;

    for (let i = 0; i < lines.length; i++) {
      const lineNum = i + 1;
      const trimmed = lines[i].trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      if (trimmed.startsWith('//') || trimmed.startsWith('/*')) {
        issues.push({
          line: lineNum,
          kind: 'language_mismatch',
          detectedLanguage: 'Traditional CSS / JS Comment',
          expectedSyntax: '# FireScript CSS comment',
          message: `Line ${lineNum}: Use "#" for comments in FireScript CSS (.fsc) instead of "//" or "/* */".`,
        });
        continue;
      }

      if (trimmed.includes('{') && trimmed.endsWith('}') && !insideBlock) {
        const braceOpenIdx = trimmed.indexOf('{');
        const rawSelector = trimmed.slice(0, braceOpenIdx).trim();
        const innerBody = trimmed.slice(braceOpenIdx + 1, -1).trim();
        if (!rawSelector) {
          issues.push({
            line: lineNum,
            kind: 'syntax_error',
            message: `Line ${lineNum}: Missing selector name before "{". Write a selector like "button { bg = #2563eb }".`,
          });
          continue;
        }
        const mappedSelectors = rawSelector
          .split(',')
          .map((sel) => {
            const s = sel.trim();
            const lower = s.toLowerCase();
            if (fshSelectorAliasMap[lower]) return fshSelectorAliasMap[lower];
            if (s.startsWith('#') || s.startsWith('.')) return s;
            return `${s}, #${s}, [data-fsh-name="${s}"]`;
          })
          .join(', ');
        if (innerBody.includes(';') || innerBody.includes(':')) {
          const suggested = innerBody.replace(/;+/g, ',').replace(/\s*:\s*/g, ' = ');
          issues.push({
            line: lineNum,
            kind: 'language_mismatch',
            detectedLanguage: 'Traditional CSS (: or ;)',
            expectedSyntax: `${rawSelector} { ${suggested} }`,
            message: `Line ${lineNum}: Do not use ":" or ";" in FireScript CSS (.fsc). Use "=" and "," — e.g. "${rawSelector} { ${suggested} }".`,
          });
          continue;
        }
        cssOutputLines.push(`${mappedSelectors} {`);
        ruleCount += 1;
        const segments = splitTopLevelCommas(innerBody);
        for (const segment of segments) {
          const cleanSeg = segment.replace(/,+$/, '').trim();
          if (!cleanSeg) continue;
          const eqIdx = cleanSeg.indexOf('=');
          if (eqIdx <= 0) {
            issues.push({
              line: lineNum,
              kind: 'syntax_error',
              message: `Line ${lineNum}: Invalid FireScript CSS part "${cleanSeg}". Use "=" for assignment and "," to separate parts.`,
            });
            continue;
          }
          const cssProp = normalizeFscPropertyName(cleanSeg.slice(0, eqIdx));
          const val = cleanSeg
            .slice(eqIdx + 1)
            .trim()
            .replace(/,+$/, '')
            .trim()
            .replace(/^["']|["']$/g, '');
          if (cssProp && val) {
            cssOutputLines.push(`  ${cssProp}: ${val} !important;`);
          }
        }
        cssOutputLines.push('}');
        continue;
      }

      if (trimmed.endsWith('{')) {
        insideBlock = true;
        const rawSelector = trimmed.slice(0, -1).trim();
        if (!rawSelector) {
          issues.push({
            line: lineNum,
            kind: 'syntax_error',
            message: `Line ${lineNum}: Missing selector name before "{". Write a selector like "button {" or "box {" or "#heroBox {".`,
          });
          continue;
        }

        const mappedSelectors = rawSelector
          .split(',')
          .map((sel) => {
            const s = sel.trim();
            const lower = s.toLowerCase();
            if (fshSelectorAliasMap[lower]) {
              return fshSelectorAliasMap[lower];
            }
            if (s.startsWith('#') || s.startsWith('.')) {
              return s;
            }
            return `${s}, #${s}, [data-fsh-name="${s}"]`;
          })
          .join(', ');

        cssOutputLines.push(`${mappedSelectors} {`);
        ruleCount += 1;
        continue;
      }

      if (trimmed === '}') {
        insideBlock = false;
        cssOutputLines.push('}');
        continue;
      }

      if (insideBlock) {
        if (trimmed.includes(';')) {
          const suggested = trimmed
            .replace(/;+/g, ',')
            .replace(/\s*:\s*/g, ' = ');
          issues.push({
            line: lineNum,
            kind: 'language_mismatch',
            detectedLanguage: 'Traditional CSS Semicolon (;)',
            expectedSyntax: suggested,
            message: `Line ${lineNum}: Semicolon ";" is not allowed in FireScript CSS (.fsc). Use "=" for assignment and "," (comma) to separate parts — e.g. "${suggested}".`,
          });
          continue;
        }

        if (trimmed.includes(':')) {
          const suggested = trimmed.replace(/\s*:\s*/g, ' = ').replace(/;+$/, ',');
          issues.push({
            line: lineNum,
            kind: 'language_mismatch',
            detectedLanguage: 'Traditional CSS Colon (:)',
            expectedSyntax: suggested,
            message: `Line ${lineNum}: Colon ":" is not allowed in FireScript CSS (.fsc). Use "=" for assignment and "," (comma) to separate parts — e.g. "${suggested}".`,
          });
          continue;
        }

        const segments = splitTopLevelCommas(trimmed);
        for (const segment of segments) {
          const cleanSeg = segment.replace(/,+$/, '').trim();
          if (!cleanSeg) continue;

          const eqIdx = cleanSeg.indexOf('=');
          if (eqIdx <= 0) {
            issues.push({
              line: lineNum,
              kind: 'syntax_error',
              expectedSyntax: 'bg = #2563eb, color = #ffffff, border - radius = 10px',
              message: `Line ${lineNum}: Invalid FireScript CSS part "${cleanSeg}". Use "=" for assignment and "," to separate parts (for example: "bg = #2563eb," or "border - radius = 10px").`,
            });
            continue;
          }

          const rawProp = cleanSeg.slice(0, eqIdx).trim();
          const cssProp = normalizeFscPropertyName(rawProp);
          const val = cleanSeg
            .slice(eqIdx + 1)
            .trim()
            .replace(/,+$/, '')
            .trim()
            .replace(/^["']|["']$/g, '');

          if (!cssProp || !val) {
            issues.push({
              line: lineNum,
              kind: 'syntax_error',
              message: `Line ${lineNum}: Incomplete FireScript CSS rule "${cleanSeg}". Provide both a property and a value separated by "=".`,
            });
            continue;
          }

          cssOutputLines.push(`  ${cssProp}: ${val} !important;`);
        }
      } else {
        if (trimmed.includes(':') || trimmed.includes(';')) {
          const suggested = trimmed.replace(/\s*:\s*/g, ' = ').replace(/;+/g, ',');
          issues.push({
            line: lineNum,
            kind: 'language_mismatch',
            detectedLanguage: 'Traditional CSS (: or ;)',
            expectedSyntax: suggested,
            message: `Line ${lineNum}: Do not use ":" or ";" in .fsc. Use "=" and "," inside a selector block like "button { bg = #2563eb, color = #ffffff }".`,
          });
          continue;
        }

        const segments = splitTopLevelCommas(trimmed);
        let appliedTopLevel = false;
        for (const segment of segments) {
          const cleanSeg = segment.replace(/,+$/, '').trim();
          const eqIdx = cleanSeg.indexOf('=');
          if (eqIdx > 0) {
            const cssProp = normalizeFscPropertyName(cleanSeg.slice(0, eqIdx));
            const val = cleanSeg.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
            cssOutputLines.push(`.fsh-page, body { ${cssProp}: ${val}; }`);
            ruleCount += 1;
            appliedTopLevel = true;
          }
        }

        if (!appliedTopLevel) {
          issues.push({
            line: lineNum,
            kind: 'syntax_error',
            message: `Line ${lineNum}: Unexpected line "${trimmed}" outside selector block. Wrap properties inside "button { bg = #2563eb, color = #ffffff }".`,
          });
        }
      }
    }

    return {
      valid: issues.length === 0,
      issues,
      compiledCss: cssOutputLines.join('\n'),
      ruleCount,
    };
  } catch (err) {
    return {
      valid: false,
      issues: [
        {
          line: 1,
          kind: 'syntax_error',
          message:
            err instanceof Error
              ? `FireScript CSS (.fsc) Parser Error: ${err.message}`
              : 'Unexpected .fsc parsing error.',
        },
      ],
      compiledCss: '',
      ruleCount: 0,
    };
  }
}

/**
 * Parses and validates FSH (FlameFire Script HTML, .fsh) markup into clean, live-rendered HTML.
 */
export function parseFshToHtml(rawFsh: string): FshParseResult {
  const issues: FireScriptValidationIssue[] = [];
  const tagSummary: string[] = [];

  try {
    const lines = (rawFsh || '').replace(/\r\n/g, '\n').split('\n');

    for (let i = 0; i < lines.length; i++) {
      const lineNum = i + 1;
      const trimmed = lines[i].trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      if (/\binnerHTML\b/.test(trimmed)) {
        issues.push({
          line: lineNum,
          kind: 'language_mismatch',
          detectedLanguage: 'HTML DOM (.innerHTML)',
          expectedSyntax: '.innerFSH or .textContent',
          message: `Line ${lineNum}: Do not use ".innerHTML" in FSH (.fsh). Use ".innerFSH" for FSH markup or ".textContent" for plain text.`,
        });
      }

      const rawHtmlTagMatch = trimmed.match(
        /<\/?(html|head|body|div|p|h[1-6]|button|img|video|audio|iframe|ul|ol|li|table|tr|th|td|form|input|select|option|textarea|span|header|nav|main|section|footer)\b[^>]*>/i
      );
      if (rawHtmlTagMatch) {
        const tag = rawHtmlTagMatch[1].toLowerCase();
        const suggestion =
          tag === 'button'
            ? 'button Name button / button'
            : tag === 'img'
              ? '[img file.png /]'
              : tag === 'video'
                ? '[video clip.mp4 /]'
                : tag === 'audio'
                  ? '[audio song.mp3 /]'
                  : tag === 'input'
                    ? '[input name /]'
                    : tag === 'div'
                      ? '(box) ... (/box)'
                      : `(${tag}) ... (/${tag})`;
        issues.push({
          line: lineNum,
          kind: 'language_mismatch',
          detectedLanguage: `Raw HTML Tag (<${tag}>)`,
          expectedSyntax: suggestion,
          message: `Line ${lineNum}: Raw HTML "<${tag}>" is not used in .fsh files. In FSH, write "${suggestion}" without < or > brackets.`,
        });
      }
    }

    const cleanSource = lines
      .filter((l) => !l.trim().startsWith('#'))
      .join('\n');

    let html = escapeHtmlSafe(cleanSource);

    // 1. Buttons: `button <Label> button / button` or `button <Label> button // button`
    html = html.replace(
      /\bbutton\s+(.+?)\s+button\s*\/\/?\s*button\b/gi,
      (_, label: string) => {
        const cleanLabel = label.trim();
        tagSummary.push(`Button ("${cleanLabel}")`);
        return `<button class="fsh-btn" type="button" onclick="window.__fshBtnClick && window.__fshBtnClick('${cleanLabel.replace(/'/g, "\\'")}')">${cleanLabel}</button>`;
      }
    );

    // 2. Large-bracket media & input tags: `[img file /]`, `[video file /]`, `[audio file /]`, `[frame url /]`, `[input name /]`
    html = html.replace(/\[\s*img\s+([^\]]+?)\s*\/\s*\]/gi, (_, src: string) => {
      const cleanSrc = src.trim().replace(/^["']|["']$/g, '');
      tagSummary.push(`Image [${cleanSrc}]`);
      const isUrl = cleanSrc.startsWith('http') || cleanSrc.startsWith('data:');
      return isUrl
        ? `<img class="fsh-img" src="${cleanSrc}" alt="${cleanSrc}" />`
        : `<div class="fsh-media-card fsh-img-card"><span class="fsh-media-badge">FSH IMAGE</span><strong>${cleanSrc}</strong></div>`;
    });

    html = html.replace(/\[\s*video\s+([^\]]+?)\s*\/\s*\]/gi, (_, src: string) => {
      const cleanSrc = src.trim().replace(/^["']|["']$/g, '');
      tagSummary.push(`Video [${cleanSrc}]`);
      return `<div class="fsh-media-card fsh-video-card"><div class="fsh-media-header"><span class="fsh-media-badge">FSH VIDEO PLAYER</span><span>${cleanSrc}</span></div><video class="fsh-video" controls src="${cleanSrc}"></video></div>`;
    });

    html = html.replace(/\[\s*audio\s+([^\]]+?)\s*\/\s*\]/gi, (_, src: string) => {
      const cleanSrc = src.trim().replace(/^["']|["']$/g, '');
      tagSummary.push(`Audio [${cleanSrc}]`);
      return `<div class="fsh-media-card fsh-audio-card"><div class="fsh-media-header"><span class="fsh-media-badge">FSH AUDIO PLAYER</span><span>${cleanSrc}</span></div><audio class="fsh-audio" controls src="${cleanSrc}"></audio></div>`;
    });

    html = html.replace(/\[\s*frame\s+([^\]]+?)\s*\/\s*\]/gi, (_, src: string) => {
      const cleanSrc = src.trim().replace(/^["']|["']$/g, '');
      tagSummary.push(`Frame [${cleanSrc}]`);
      return `<div class="fsh-media-card fsh-frame-card"><span class="fsh-media-badge">FSH EMBED FRAME</span><code>${cleanSrc}</code></div>`;
    });

    html = html.replace(/\[\s*input\s+([^\]]+?)\s*\/\s*\]/gi, (_, name: string) => {
      const cleanName = name.trim().replace(/^["']|["']$/g, '');
      tagSummary.push(`Input [${cleanName}]`);
      return `<input class="fsh-input" id="${cleanName}" name="${cleanName}" data-fsh-name="${cleanName}" placeholder="${cleanName}" />`;
    });

    // 3. Self-closing small-bracket tags: `(br /)` and `(hr /)`
    html = html.replace(/\(\s*br\s*\/\s*\)/gi, '<br />');
    html = html.replace(/\(\s*hr\s*\/\s*\)/gi, '<hr class="fsh-hr" />');

    // 4. Links: `(link target) text (/link)` or `(link target) text (link / link)`
    html = html.replace(
      /\(\s*link\s+([^)]+?)\s*\)([\s\S]*?)\(\s*(?:link\s*)?\/\s*link\s*\)/gi,
      (_, target: string, text: string) => {
        const cleanTarget = target.trim();
        tagSummary.push(`Link → ${cleanTarget}`);
        return `<a class="fsh-link" href="#${cleanTarget}" onclick="return false;">${text.trim()} <span class="fsh-link-target">(${cleanTarget})</span></a>`;
      }
    );

    // 5. Standard paired small-bracket tags `(tag) ... (/tag)` or `(tag) ... (tag / tag)` or `(tag) ... ( / tag )`
    const tagMap: Array<{ fsh: string; htmlTag: string; cls: string }> = [
      { fsh: 'page', htmlTag: 'div', cls: 'fsh-page' },
      { fsh: 'header', htmlTag: 'header', cls: 'fsh-header' },
      { fsh: 'nav', htmlTag: 'nav', cls: 'fsh-nav' },
      { fsh: 'main', htmlTag: 'main', cls: 'fsh-main' },
      { fsh: 'section', htmlTag: 'section', cls: 'fsh-section' },
      { fsh: 'article', htmlTag: 'article', cls: 'fsh-article' },
      { fsh: 'aside', htmlTag: 'aside', cls: 'fsh-aside' },
      { fsh: 'footer', htmlTag: 'footer', cls: 'fsh-footer' },
      { fsh: 'box', htmlTag: 'div', cls: 'fsh-box' },
      { fsh: 'span', htmlTag: 'span', cls: 'fsh-span' },
      { fsh: 'h1', htmlTag: 'h1', cls: 'fsh-h1' },
      { fsh: 'h2', htmlTag: 'h2', cls: 'fsh-h2' },
      { fsh: 'h3', htmlTag: 'h3', cls: 'fsh-h3' },
      { fsh: 'h4', htmlTag: 'h4', cls: 'fsh-h4' },
      { fsh: 'h5', htmlTag: 'h5', cls: 'fsh-h5' },
      { fsh: 'h6', htmlTag: 'h6', cls: 'fsh-h6' },
      { fsh: 'p', htmlTag: 'p', cls: 'fsh-p' },
      { fsh: 'bold', htmlTag: 'strong', cls: 'fsh-bold' },
      { fsh: 'italic', htmlTag: 'em', cls: 'fsh-italic' },
      { fsh: 'underline', htmlTag: 'u', cls: 'fsh-underline' },
      { fsh: 'form', htmlTag: 'form', cls: 'fsh-form' },
      { fsh: 'label', htmlTag: 'label', cls: 'fsh-label' },
      { fsh: 'textarea', htmlTag: 'textarea', cls: 'fsh-textarea' },
      { fsh: 'select', htmlTag: 'select', cls: 'fsh-select' },
      { fsh: 'option', htmlTag: 'option', cls: 'fsh-option' },
      { fsh: 'list', htmlTag: 'ul', cls: 'fsh-list' },
      { fsh: 'numlist', htmlTag: 'ol', cls: 'fsh-numlist' },
      { fsh: 'item', htmlTag: 'li', cls: 'fsh-item' },
      { fsh: 'table', htmlTag: 'table', cls: 'fsh-table' },
      { fsh: 'row', htmlTag: 'tr', cls: 'fsh-row' },
      { fsh: 'th', htmlTag: 'th', cls: 'fsh-th' },
      { fsh: 'cell', htmlTag: 'td', cls: 'fsh-cell' },
    ];

    for (const { fsh, htmlTag, cls } of tagMap) {
      const openRegex = new RegExp(`\\(\\s*${fsh}(?:\\s+([a-zA-Z0-9_.-]+))?\\s*\\)`, 'gi');
      const closeRegex = new RegExp(`\\(\\s*(?:${fsh}\\s*)?\\/\\s*${fsh}\\s*\\)`, 'gi');
      html = html.replace(openRegex, (_, optId?: string) => {
        if (!optId) return `<${htmlTag} class="${cls}">`;
        const cleanId = optId.replace(/^[#.]/, '');
        const extraClass = optId.startsWith('.') ? ` ${cleanId}` : '';
        return `<${htmlTag} class="${cls}${extraClass}" id="${cleanId}" data-fsh-name="${cleanId}">`;
      });
      html = html.replace(closeRegex, `</${htmlTag}>`);
    }

    return {
      valid: issues.length === 0,
      issues,
      renderedHtml: html,
      tagSummary,
    };
  } catch (err) {
    return {
      valid: false,
      issues: [
        {
          line: 1,
          kind: 'syntax_error',
          message:
            err instanceof Error
              ? `FSH Parser Error: ${err.message}`
              : 'Unexpected FSH parsing error.',
        },
      ],
      renderedHtml: '',
      tagSummary: [],
    };
  }
}

export function buildFshPreviewDocument(
  fshResult: FshParseResult,
  title = 'FSH + FSC Live Preview',
  customFscCss = ''
): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8" />
<title>${title}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 16px;
    font-family: system-ui, -apple-system, sans-serif;
    background: #090d16;
    color: #f8fafc;
    line-height: 1.5;
  }
  .fsh-page {
    background: rgba(15, 23, 42, 0.9);
    border: 1px solid rgba(245, 197, 66, 0.3);
    border-radius: 14px;
    padding: 18px;
  }
  .fsh-header {
    border-bottom: 1px solid rgba(148, 163, 184, 0.2);
    padding-bottom: 10px;
    margin-bottom: 12px;
  }
  .fsh-nav {
    display: flex;
    gap: 10px;
    align-items: center;
    background: rgba(30, 41, 59, 0.7);
    padding: 8px 12px;
    border-radius: 8px;
    margin-bottom: 12px;
    font-size: 13px;
  }
  .fsh-section, .fsh-article, .fsh-aside {
    margin: 12px 0;
  }
  .fsh-box {
    background: rgba(30, 41, 59, 0.65);
    border: 1px solid rgba(56, 189, 248, 0.28);
    border-radius: 12px;
    padding: 14px;
    margin: 10px 0;
  }
  .fsh-h1 { font-size: 22px; color: #f5c542; margin: 4px 0 8px; }
  .fsh-h2 { font-size: 18px; color: #38bdf8; margin: 4px 0 8px; }
  .fsh-h3 { font-size: 15px; color: #f8fafc; margin: 4px 0 6px; }
  .fsh-p { font-size: 13px; color: #cbd5e1; margin: 6px 0; }
  .fsh-btn {
    background: linear-gradient(135deg, #2563eb, #1d4ed8);
    color: #ffffff;
    border: 1px solid rgba(147, 197, 253, 0.4);
    padding: 8px 16px;
    border-radius: 9px;
    font-weight: 600;
    font-size: 13px;
    cursor: pointer;
    margin: 4px 6px 4px 0;
  }
  .fsh-btn:hover { opacity: 0.92; }
  .fsh-link {
    color: #38bdf8;
    text-decoration: underline;
    font-weight: 600;
  }
  .fsh-link-target {
    font-size: 11px;
    color: #94a3b8;
  }
  .fsh-media-card {
    background: rgba(15, 23, 42, 0.95);
    border: 1px solid rgba(148, 163, 184, 0.25);
    border-radius: 10px;
    padding: 10px 12px;
    margin: 8px 0;
    font-size: 12px;
  }
  .fsh-media-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }
  .fsh-media-badge {
    background: rgba(245, 197, 66, 0.18);
    color: #f5c542;
    border: 1px solid rgba(245, 197, 66, 0.4);
    padding: 2px 7px;
    border-radius: 6px;
    font-size: 10px;
    font-weight: 700;
    margin-right: 8px;
  }
  .fsh-video, .fsh-audio {
    width: 100%;
    max-height: 180px;
    border-radius: 8px;
  }
  .fsh-form {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 8px 0;
  }
  .fsh-label {
    font-size: 12px;
    font-weight: 600;
    color: #e2e8f0;
  }
  .fsh-input, .fsh-select, .fsh-textarea {
    background: #0f172a;
    border: 1px solid #334155;
    color: #f8fafc;
    padding: 7px 10px;
    border-radius: 8px;
    font-size: 12px;
  }
  .fsh-table {
    width: 100%;
    border-collapse: collapse;
    margin: 10px 0;
    font-size: 12px;
  }
  .fsh-th, .fsh-cell {
    border: 1px solid #334155;
    padding: 6px 10px;
    text-align: left;
  }
  .fsh-th {
    background: rgba(30, 41, 59, 0.9);
    color: #f5c542;
  }
  .fsh-footer {
    margin-top: 14px;
    padding-top: 8px;
    border-top: 1px solid rgba(148, 163, 184, 0.2);
    font-size: 11px;
    color: #94a3b8;
  }
  #fshToast {
    position: fixed;
    bottom: 12px;
    right: 12px;
    background: #10b981;
    color: #052e16;
    font-weight: 700;
    font-size: 12px;
    padding: 6px 12px;
    border-radius: 8px;
    display: none;
  }
  /* Live .fsc (FireScript CSS) Overrides */
${customFscCss}
</style>
</head>
<body>
${fshResult.renderedHtml}
<div id="fshToast"></div>
<script>
  window.__fshBtnClick = function(label) {
    var t = document.getElementById('fshToast');
    if (t) {
      t.textContent = 'FSH Button Clicked: ' + label;
      t.style.display = 'block';
      setTimeout(function() { t.style.display = 'none'; }, 1800);
    }
  };
</script>
</body>
</html>`;
}

/**
 * Parses and executes a unified `.fa` file combining:
 * 1) Top section: `(FSC) ... (/FSC)` — Styling/Colors
 * 2) Middle section: `(FSH) ... (/FSH)` — Layout/Design/Buttons
 * 3) Bottom section: `(FS) ... (/FS)` — Script/Logic
 * Supports both `#` and `//` comments inside `.fa` blocks while preserving exact line numbers.
 */
export function parseAndExecuteFaFile(
  rawFa: string,
  fileName = 'unified_app.fa'
): FaParseAndExecuteResult {
  const issues: FireScriptValidationIssue[] = [];
  const emptyFsc: FscParseResult = { valid: true, issues: [], compiledCss: '', ruleCount: 0 };
  const emptyFsh: FshParseResult = { valid: true, issues: [], renderedHtml: '', tagSummary: [] };
  const emptyFs: FireScriptValidationResult = {
    valid: true,
    issues: [],
    simulatedOutput: [],
    screenDisplays: {},
    ansTable: {},
    domPreviewElements: [],
    storageSnapshot: { localStorage: {}, sessionStorage: {} },
    navigatedPage: null,
  };

  try {
    const normalized = (rawFa || '').replace(/\r\n/g, '\n');

    const findBlockRange = (tag: 'FSC' | 'FSH' | 'FS') => {
      const openRegex = new RegExp(`\\(\\s*${tag}\\s*\\)`, 'i');
      const closeRegex = new RegExp(`\\(\\s*\\/\\s*${tag}\\s*\\)`, 'i');
      const openMatch = openRegex.exec(normalized);
      const closeMatch = closeRegex.exec(normalized);
      if (!openMatch || !closeMatch || closeMatch.index < openMatch.index) {
        return null;
      }
      const openIdx = openMatch.index;
      const contentStartIdx = openIdx + openMatch[0].length;
      const closeIdx = closeMatch.index;
      const openLine = normalized.slice(0, openIdx).split('\n').length;
      const contentStartLine = normalized.slice(0, contentStartIdx).split('\n').length;
      const rawContent = normalized.slice(contentStartIdx, closeIdx);
      return {
        openIdx,
        closeIdx,
        openLine,
        contentStartLine,
        rawContent,
      };
    };

    const fscBlock = findBlockRange('FSC');
    const fshBlock = findBlockRange('FSH');
    const fsBlock = findBlockRange('FS');

    if (!fscBlock) {
      issues.push({
        line: 1,
        kind: 'syntax_error',
        expectedSyntax: '(FSC)\n  // ऊपर कलर और स्टाइलिंग\n(/FSC)',
        message: `Missing top (FSC) ... (/FSC) styling block in ${fileName}. A unified .fa file requires (FSC) ... (/FSC) at the top, (FSH) ... (/FSH) in the middle, and (FS) ... (/FS) at the bottom.`,
      });
    }
    if (!fshBlock) {
      issues.push({
        line: fscBlock ? fscBlock.openLine : 1,
        kind: 'syntax_error',
        expectedSyntax: '(FSH)\n  // बीच में डिजाइन और बटन\n(/FSH)',
        message: `Missing middle (FSH) ... (/FSH) layout block in ${fileName}. Wrap your FSH page layout and buttons inside (FSH) ... (/FSH).`,
      });
    }
    if (!fsBlock) {
      issues.push({
        line: fshBlock ? fshBlock.openLine : 1,
        kind: 'syntax_error',
        expectedSyntax: '(FS)\n  // सबसे नीचे स्क्रिप्ट/लॉजिक\n(/FS)',
        message: `Missing bottom (FS) ... (/FS) script block in ${fileName}. Wrap your FireScript logic inside (FS) ... (/FS) at the bottom.`,
      });
    }

    // Accept both Top (FSH) -> Middle (FSC) -> Bottom (FS) AND Top (FSC) -> Middle (FSH) -> Bottom (FS)
    if (fshBlock && fsBlock && fshBlock.openIdx > fsBlock.openIdx) {
      issues.push({
        line: fshBlock.openLine,
        kind: 'syntax_error',
        expectedSyntax: 'Top: (FSH)...(/FSH) -> Middle: (FSC)...(/FSC) -> Bottom: (FS)...(/FS)',
        message: `Line ${fshBlock.openLine}: Block order error in ${fileName} — (FSH) must come BEFORE (FS) at the bottom.`,
      });
    }
    if (fscBlock && fsBlock && fscBlock.openIdx > fsBlock.openIdx) {
      issues.push({
        line: fsBlock.openLine,
        kind: 'syntax_error',
        expectedSyntax: 'Top: (FSH)...(/FSH) -> Middle: (FSC)...(/FSC) -> Bottom: (FS)...(/FS)',
        message: `Line ${fsBlock.openLine}: Block order error in ${fileName} — (FS) must be at the bottom AFTER (FSH) and (FSC).`,
      });
    }

    // Normalize leading // comments inside .fa blocks to # while preserving exact 1-to-1 line count
    const normalizeFaBlockComments = (raw: string): string =>
      raw
        .split('\n')
        .map((ln) => (ln.trim().startsWith('//') ? ln.replace('//', '#') : ln))
        .join('\n');

    const fscRaw = fscBlock ? fscBlock.rawContent : '';
    const fshRaw = fshBlock ? fshBlock.rawContent : '';
    const fsRaw = fsBlock ? fsBlock.rawContent : '';

    const fscResult = fscBlock ? parseFscToCss(normalizeFaBlockComments(fscRaw)) : emptyFsc;
    const fshResult = fshBlock ? parseFshToHtml(normalizeFaBlockComments(fshRaw)) : emptyFsh;
    const fsValidation = fsBlock
      ? validateStrictFireScriptFile(normalizeFaBlockComments(fsRaw))
      : emptyFs;

    if (fscBlock && !fscResult.valid) {
      for (const iss of fscResult.issues) {
        const mappedLine = Math.max(1, fscBlock.contentStartLine + iss.line - 1);
        issues.push({
          ...iss,
          line: mappedLine,
          message: `[(FSC) Block · Line ${mappedLine}] ${iss.message.replace(/^Line \d+:\s*/i, '')}`,
        });
      }
    }

    if (fshBlock && !fshResult.valid) {
      for (const iss of fshResult.issues) {
        const mappedLine = Math.max(1, fshBlock.contentStartLine + iss.line - 1);
        issues.push({
          ...iss,
          line: mappedLine,
          message: `[(FSH) Block · Line ${mappedLine}] ${iss.message.replace(/^Line \d+:\s*/i, '')}`,
        });
      }
    }

    if (fsBlock && !fsValidation.valid) {
      for (const iss of fsValidation.issues) {
        const mappedLine = Math.max(1, fsBlock.contentStartLine + iss.line - 1);
        issues.push({
          ...iss,
          line: mappedLine,
          message: `[(FS) Block · Line ${mappedLine}] ${iss.message.replace(/^Line \d+:\s*/i, '')}`,
        });
      }
    }

    // Build unified live preview HTML that applies (FSC) CSS + (FSH) HTML + (FS) DOM updates & HUD
    const baseHtml = buildFshPreviewDocument(
      fshResult,
      `${fileName} — Unified .fa Preview`,
      fscResult.compiledCss
    );

    const domPatchesPayload = JSON.stringify(fsValidation.domPreviewElements || []);
    const screenHudPayload = JSON.stringify(fsValidation.screenDisplays || {});

    const faRuntimeScript = `
<script>
(function() {
  try {
    var patches = ${domPatchesPayload};
    for (var i = 0; i < patches.length; i++) {
      var p = patches[i];
      var el = document.getElementById(p.name) || document.querySelector('[data-fsh-name="' + p.name + '"]');
      if (el) {
        if (p.innerFSH) {
          el.innerHTML = p.innerFSH;
        } else if (p.textContent && p.textContent !== p.name) {
          el.textContent = p.textContent;
        }
        if (p.design) {
          for (var k in p.design) {
            el.style[k] = p.design[k];
          }
        }
        if (p.classes && p.classes.length) {
          for (var c = 0; c < p.classes.length; c++) {
            el.classList.add(p.classes[c]);
          }
        }
      }
    }
    var screens = ${screenHudPayload};
    var keys = Object.keys(screens);
    if (keys.length > 0) {
      var hud = document.createElement('div');
      hud.style.cssText = 'margin-top:12px;padding:10px 14px;border-radius:10px;background:rgba(168,85,247,0.14);border:1px solid rgba(168,85,247,0.45);color:#e9d5ff;font-size:12px;';
      hud.innerHTML = '<strong style="color:#c084fc;">Unified .fa (FS) Output:</strong> ' + keys.map(function(k) { return k + ' = ' + screens[k]; }).join(' · ');
      document.body.appendChild(hud);
    }
  } catch (e) {}
})();
</script>`;

    const webHtmlDoc = baseHtml.replace('</body>', `${faRuntimeScript}\n</body>`);

    return {
      valid: issues.length === 0,
      issues,
      fscBlockRaw: fscRaw,
      fshBlockRaw: fshRaw,
      fsBlockRaw: fsRaw,
      fscStartLine: fscBlock?.openLine || 1,
      fshStartLine: fshBlock?.openLine || 1,
      fsStartLine: fsBlock?.openLine || 1,
      fscResult,
      fshResult,
      fsValidation,
      webHtmlDoc,
    };
  } catch (err) {
    return {
      valid: false,
      issues: [
        {
          line: 1,
          kind: 'syntax_error',
          message:
            err instanceof Error
              ? `Unified .fa Parser Error: ${err.message}`
              : 'Unexpected .fa parsing error.',
        },
      ],
      fscBlockRaw: '',
      fshBlockRaw: '',
      fsBlockRaw: '',
      fscStartLine: 1,
      fshStartLine: 1,
      fsStartLine: 1,
      fscResult: emptyFsc,
      fshResult: emptyFsh,
      fsValidation: emptyFs,
      webHtmlDoc: '',
    };
  }
}

function formatFsValue(val: unknown): { value: string; type: string } {
  if (val === undefined) return { value: 'undefined (n)', type: 'undefined' };
  if (val === null) return { value: 'null', type: 'null' };
  if (typeof val === 'bigint') return { value: `${val.toString()}n`, type: 'BigInt' };
  if (typeof val === 'number') {
    if (Number.isNaN(val)) return { value: 'NaN', type: 'Number' };
    if (!Number.isFinite(val)) return { value: val > 0 ? 'Infinity' : '-Infinity', type: 'Number' };
    return { value: String(val), type: 'Number' };
  }
  if (typeof val === 'boolean') return { value: String(val), type: 'Boolean' };
  if (typeof val === 'string') return { value: `"${val}"`, type: 'String' };
  if (Array.isArray(val)) {
    try {
      return { value: JSON.stringify(val), type: `Array(${val.length})` };
    } catch {
      return { value: `[Array(${val.length})]`, type: 'Array' };
    }
  }
  if (typeof val === 'object') {
    try {
      return { value: JSON.stringify(val), type: 'Object' };
    } catch {
      return { value: '{...}', type: 'Object' };
    }
  }
  return { value: String(val), type: typeof val };
}

/**
 * Strict .fs (FireScript) Syntax Validator & Custom Runtime Interpreter.
 */
export function validateStrictFireScriptFile(rawCode: string): FireScriptValidationResult {
  const issues: FireScriptValidationIssue[] = [];
  const simulatedOutput: string[] = [];
  const screenDisplays: Record<string, string> = {};
  const ansTable: Record<string, { value: string; type: string }> = {};
  const domMap = new Map<string, FireScriptDomElementPreview>();
  const localStore: Record<string, string> = {};
  const sessionStore: Record<string, string> = {};
  let navigatedPage: string | null = null;

  try {
    const lines = (rawCode || '').replace(/\r\n/g, '\n').split('\n');

    const forbiddenRules: Array<{
      regex: RegExp;
      language: string;
      expected: string;
      hint: string;
    }> = [
      {
        regex: /^\s*(const|let|var)\s+([a-zA-Z_$][\w$]*)(\s*=|\s*;|$)/,
        language: 'JavaScript Variable Keyword (let / const / var)',
        expected: 'Direct without-variable assignment (or `x = n` for undefined, `data = null` for null)',
        hint: 'Do not use `let`, `const`, or `var` in FireScript (.fs). Write `name = value`, `x = n` (for undefined), or `data = null` directly.',
      },
      {
        regex: /\bdocument\.getElementById\s*\(/,
        language: 'JavaScript DOM (document.getElementById)',
        expected: 'page.getElementById("...") or page.getElementByName("...")',
        hint: 'Replace `document.getElementById(...)` with `page.getElementById(...)` (or `page.getElementByName(...)`) in FireScript (.fs).',
      },
      {
        regex: /\bdocument\.querySelector\s*\(/,
        language: 'JavaScript DOM (document.querySelector)',
        expected: 'page.selector("...")',
        hint: 'Use `page.selector("...")` instead of `document.querySelector(...)` in FireScript (.fs).',
      },
      {
        regex: /\bdocument\.querySelectorAll\s*\(/,
        language: 'JavaScript DOM (document.querySelectorAll)',
        expected: 'page.selectorAll("...")',
        hint: 'Use `page.selectorAll("...")` instead of `document.querySelectorAll(...)` in FireScript (.fs).',
      },
      {
        regex: /\bdocument\.createElement\s*\(/,
        language: 'JavaScript DOM (document.createElement)',
        expected: 'page.createElement("...")',
        hint: 'Use `page.createElement("...")` instead of `document.createElement(...)` in FireScript (.fs).',
      },
      {
        regex: /\bsetTimeout\s*\(/,
        language: 'JavaScript Timer (setTimeout)',
        expected: 'fixTimeout(() => { ... }, ms)',
        hint: 'Use `fixTimeout(...)` instead of `setTimeout(...)` in FireScript (.fs).',
      },
      {
        regex: /\bsetInterval\s*\(/,
        language: 'JavaScript Timer (setInterval)',
        expected: 'fixInterval(() => { ... }, ms)',
        hint: 'Use `fixInterval(...)` instead of `setInterval(...)` in FireScript (.fs).',
      },
      {
        regex: /\b[a-zA-Z_$][\w$]*\.style\.[a-zA-Z]+/,
        language: 'JavaScript DOM (.style)',
        expected: 'element.design.color = "..."',
        hint: 'Use `.design` (for example `box.design.color = "rgb(245, 197, 66)"`) instead of `.style` in FireScript (.fs).',
      },
      {
        regex: /\b[a-zA-Z_$][\w$]*\.innerHTML\s*=/,
        language: 'JavaScript DOM (.innerHTML)',
        expected: 'element.innerFSH = "..." or element.textContent = "..."',
        hint: 'Use `.innerFSH` (for FSH markup content) or `.textContent` (for plain text) instead of `.innerHTML` in FireScript (.fs).',
      },
      {
        regex: /^\s*(#include\s*<|using\s+namespace\s+std|int\s+main\s*\(|std::cout\s*<<|printf\s*\()/,
        language: 'C / C++',
        expected: 'FireScript (.fs) statements',
        hint: 'C/C++ syntax cannot run inside a `.fs` file. Create a `.cpp` file for C++ code, or write valid FireScript here.',
      },
      {
        regex: /^\s*(def\s+[a-zA-Z_]\w*\s*\(|elif\s+.*:|from\s+\w+\s+import\s+|print\s*\()/,
        language: 'Python',
        expected: 'FireScript (.fs) statements (`ans.var` or `Show on screen = "..."`)',
        hint: 'Python syntax (`def`, `print()`, `elif`) is not valid in `.fs` files. Use a `.py` file for Python or write FireScript.',
      },
      {
        regex: /^\s*(<!DOCTYPE\s+html|<html\b|<head\b|<body\b|<div\b|<script\b|<style\b)/i,
        language: 'HTML Markup',
        expected: 'FSH (.fsh) file or .innerFSH',
        hint: 'Raw HTML document tags cannot be placed inside a `.fs` file. Use a `.fsh` file for FlameFire Script HTML or an `.html` file.',
      },
    ];

    for (let i = 0; i < lines.length; i++) {
      const lineNum = i + 1;
      const trimmed = lines[i].trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      if (trimmed.startsWith('//')) {
        issues.push({
          line: lineNum,
          kind: 'language_mismatch',
          detectedLanguage: 'JavaScript / C++ Comment (//)',
          expectedSyntax: '# FireScript comment',
          message: `Line ${lineNum}: Invalid comment "//". FireScript (.fs) uses "#" for comments, not "//".`,
        });
        continue;
      }

      for (const rule of forbiddenRules) {
        if (rule.regex.test(trimmed)) {
          issues.push({
            line: lineNum,
            kind: 'language_mismatch',
            detectedLanguage: rule.language,
            expectedSyntax: rule.expected,
            message: `Line ${lineNum}: FireScript (.fs) Rule Error — Detected ${rule.language}. ${rule.hint}`,
          });
          break;
        }
      }
    }

    const nonCommentLines = lines.filter((l) => l.trim() && !l.trim().startsWith('#'));
    if (nonCommentLines.length === 0) {
      issues.push({
        line: 1,
        kind: 'syntax_error',
        message:
          'Line 1: Empty FireScript (.fs) file. Write FireScript code (e.g. `num = 4 + 4`, `ans.num.value`, or `page.getElementById("Hero")`).',
      });
    }

    if (issues.length > 0) {
      return {
        valid: false,
        issues,
        simulatedOutput,
        screenDisplays,
        ansTable,
        domPreviewElements: [],
        storageSnapshot: { localStorage: localStore, sessionStorage: sessionStore },
        navigatedPage,
      };
    }

    // Execute valid FireScript (.fs) lines & blocks safely
    const scope: Record<string, unknown> = {
      n: undefined,
      NaN: Number.NaN,
      Infinity: Number.POSITIVE_INFINITY,
      true: true,
      false: false,
      null: null,
      BigInt,
      JSON,
    };

    const ensureDomElement = (nameOrSelector: string, tag = 'div'): FireScriptDomElementPreview => {
      const key = nameOrSelector.trim() || 'Element';
      const existing = domMap.get(key);
      if (existing) return existing;
      const created: FireScriptDomElementPreview = {
        name: key,
        tag,
        text: key,
        textContent: key,
        innerFSH: '',
        innerCode: '',
        innerValue: '',
        design: {
          color: '#F8FAFC',
          background: 'rgba(30, 41, 59, 0.85)',
        },
        classes: [],
        events: [],
      };
      domMap.set(key, created);
      return created;
    };

    const createElementProxy = (el: FireScriptDomElementPreview) => {
      const designProxy = new Proxy(el.design, {
        set(target, prop, value) {
          if (typeof prop === 'string') {
            target[prop] = String(value);
            simulatedOutput.push(`[.design] ${el.name}.design.${prop} = "${value}"`);
          }
          return true;
        },
      });

      return {
        __fsElement: el,
        text: (newText?: unknown) => {
          if (newText !== undefined) {
            el.text = String(newText);
            el.textContent = el.text;
            simulatedOutput.push(`[.text()] ${el.name}.text("${el.text}")`);
          }
          return el.text;
        },
        get textContent() {
          return el.textContent;
        },
        set textContent(val: string) {
          el.textContent = String(val);
          el.text = el.textContent;
          simulatedOutput.push(`[.textContent] ${el.name}.textContent = "${el.textContent}"`);
        },
        get innerFSH() {
          return el.innerFSH;
        },
        set innerFSH(val: string) {
          const rawVal = String(val);
          const parsed = parseFshToHtml(rawVal);
          el.innerFSH = parsed.renderedHtml || rawVal;
          el.innerCode = el.innerFSH;
          simulatedOutput.push(`[.innerFSH] ${el.name}.innerFSH = "${rawVal}"`);
        },
        get innerCode() {
          return el.innerCode;
        },
        set innerCode(val: string) {
          el.innerCode = String(val);
          simulatedOutput.push(`[.innerCode] ${el.name}.innerCode = "${el.innerCode}"`);
        },
        get innerValue() {
          return el.innerValue;
        },
        set innerValue(val: string) {
          el.innerValue = String(val);
          simulatedOutput.push(`[.innerValue] ${el.name}.innerValue = "${el.innerValue}"`);
        },
        get design() {
          return designProxy;
        },
        set design(val: unknown) {
          if (typeof val === 'string') {
            const parts = val.split('=').map((s) => s.trim());
            if (parts.length === 2) {
              el.design[parts[0]] = parts[1];
              simulatedOutput.push(`[.design] ${el.name}.design (${parts[0]} = ${parts[1]})`);
            } else {
              el.design.color = val;
            }
          }
        },
        classList: {
          add: (...cls: string[]) => {
            for (const c of cls) {
              if (!el.classes.includes(c)) el.classes.push(c);
            }
            simulatedOutput.push(`[.classList.add] ${el.name} → [${el.classes.join(', ')}]`);
          },
          remove: (...cls: string[]) => {
            el.classes = el.classes.filter((c) => !cls.includes(c));
            simulatedOutput.push(`[.classList.remove] ${el.name} → [${el.classes.join(', ')}]`);
          },
          toggle: (c: string) => {
            if (el.classes.includes(c)) {
              el.classes = el.classes.filter((x) => x !== c);
            } else {
              el.classes.push(c);
            }
            simulatedOutput.push(`[.classList.toggle] ${el.name} (${c}) → [${el.classes.join(', ')}]`);
          },
        },
        appendChild: (child: unknown) => {
          const childName =
            child && typeof child === 'object' && '__fsElement' in child
              ? (child as { __fsElement: FireScriptDomElementPreview }).__fsElement.name
              : String(child);
          simulatedOutput.push(`[.appendChild] ${el.name} appended ${childName}`);
        },
        append: (child: unknown) => {
          const childName =
            child && typeof child === 'object' && '__fsElement' in child
              ? (child as { __fsElement: FireScriptDomElementPreview }).__fsElement.name
              : String(child);
          simulatedOutput.push(`[.append] ${el.name} appended ${childName}`);
        },
        remove: () => {
          domMap.delete(el.name);
          simulatedOutput.push(`[.remove] Removed element "${el.name}" from page`);
        },
        addEventListener: (eventName: string, handler?: () => void) => {
          if (!el.events.includes(eventName)) el.events.push(eventName);
          simulatedOutput.push(`[addEventListener] Bound "${eventName}" listener on ${el.name}`);
          if (typeof handler === 'function' && eventName === 'init') {
            handler();
          }
        },
      };
    };

    const pageRuntime = {
      getElementById: (id: string) => {
        const el = ensureDomElement(id, 'id-element');
        simulatedOutput.push(`[page.getElementById] "#${id}" selected`);
        return createElementProxy(el);
      },
      getElementByName: (name: string) => {
        const el = ensureDomElement(name, 'name-element');
        simulatedOutput.push(`[page.getElementByName] "${name}" selected`);
        return createElementProxy(el);
      },
      selector: (sel: string) => {
        const el = ensureDomElement(sel, 'selector');
        simulatedOutput.push(`[page.selector] "${sel}" resolved`);
        return createElementProxy(el);
      },
      selectorAll: (sel: string) => {
        const el = ensureDomElement(sel, 'selectorAll');
        simulatedOutput.push(`[page.selectorAll] "${sel}" matched [1 element]`);
        return [createElementProxy(el)];
      },
      createElement: (tag: string) => {
        const name = `<${tag}_${domMap.size + 1}>`;
        const el = ensureDomElement(name, tag);
        simulatedOutput.push(`[page.createElement] Created ${name}`);
        return createElementProxy(el);
      },
    };

    const ansProxy = new Proxy(
      {},
      {
        get(_, prop) {
          if (typeof prop !== 'string') return undefined;
          const rawVal = scope[prop];
          const formatted = formatFsValue(rawVal);
          ansTable[prop] = formatted;
          return {
            value: rawVal,
            toString: () => formatted.value,
          };
        },
      }
    );

    const objectHelper = {
      keys: (target: unknown) => {
        if (target && typeof target === 'object') {
          return Object.keys(target as Record<string, unknown>);
        }
        return [];
      },
    };

    const fixTimeoutRuntime = (fn: () => void, ms = 0) => {
      simulatedOutput.push(`[fixTimeout] Scheduled timer (${ms}ms)`);
      if (typeof fn === 'function') {
        fn();
      }
    };

    const fixIntervalRuntime = (fn: () => void, ms = 1000) => {
      simulatedOutput.push(`[fixInterval] Registered interval (${ms}ms)`);
      if (typeof fn === 'function') {
        fn();
      }
    };

    const localStorageRuntime = {
      setItem: (k: string, v: string) => {
        localStore[String(k)] = String(v);
        simulatedOutput.push(`[localStorage] setItem("${k}", "${v}")`);
      },
      getItem: (k: string) => localStore[String(k)] ?? null,
      removeItem: (k: string) => {
        delete localStore[String(k)];
      },
    };

    const sessionStorageRuntime = {
      setItem: (k: string, v: string) => {
        sessionStore[String(k)] = String(v);
        simulatedOutput.push(`[sessionStorage] setItem("${k}", "${v}")`);
      },
      getItem: (k: string) => sessionStore[String(k)] ?? null,
      removeItem: (k: string) => {
        delete sessionStore[String(k)];
      },
    };

    const transformedLines: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      const t = rawLine.trim();
      if (!t || t.startsWith('#') || t === ';') continue;

      if (/^on\s+(start|click|update|collide)\s*:$/i.test(t)) {
        const evtName = t.replace(/:$/, '').trim();
        transformedLines.push(`__logEvent(${JSON.stringify(evtName)});`);
        continue;
      }

      const showMatch = t.match(/^show\s+on\s+screen\s*=\s*(.+?);?$/i);
      if (showMatch) {
        transformedLines.push(`__showOnScreen(${showMatch[1]});`);
        continue;
      }

      const shiftMatch = t.match(/^shift\s+page\s*=\s*(.+?);?$/i);
      if (shiftMatch) {
        transformedLines.push(`__shiftPage(${shiftMatch[1]});`);
        continue;
      }

      const mediaOpenPickerMatch = t.match(/^(video|photo|audio)\s*=\s*open\s*;?$/i);
      if (mediaOpenPickerMatch) {
        const kind = mediaOpenPickerMatch[1].toLowerCase();
        transformedLines.push(`__openMediaPicker(${JSON.stringify(kind)});`);
        continue;
      }

      const fileOpenMatch = t.match(/^(?:file|onOpen)\s*=\s*(.+?);?$/i);
      if (fileOpenMatch) {
        transformedLines.push(`__openFile(${fileOpenMatch[1]});`);
        continue;
      }

      const speedUnitMatch = t.match(/^([a-zA-Z_]\w*)\s*=\s*(-?\d+(?:\.\d+)?)p;?$/i);
      if (speedUnitMatch) {
        transformedLines.push(`scope.${speedUnitMatch[1]} = "${speedUnitMatch[2]}p";`);
        continue;
      }

      const ansMatch = t.match(/^ans\.([a-zA-Z_$][\w$]*)(?:\.value)?;?$/);
      if (ansMatch) {
        transformedLines.push(`__inspectAns(${JSON.stringify(ansMatch[1])});`);
        continue;
      }

      const mapAssignMatch = t.match(
        /^([a-zA-Z_$][\w$]*)\s*=\s*([a-zA-Z_$][\w$]*)\.map\s+([a-zA-Z_$][\w$]*\s*=>\s*.+?);?$/
      );
      if (mapAssignMatch) {
        transformedLines.push(
          `scope.${mapAssignMatch[1]} = scope.${mapAssignMatch[2]}.map(${mapAssignMatch[3]});`
        );
        continue;
      }

      const pushUnshiftMatch = t.match(
        /^([a-zA-Z_$][\w$]*)\.(push|unshift)\s+(?!\()(.+?);?$/
      );
      if (pushUnshiftMatch) {
        transformedLines.push(
          `scope.${pushUnshiftMatch[1]}.${pushUnshiftMatch[2]}(${pushUnshiftMatch[3]});`
        );
        continue;
      }

      const popShiftMatch = t.match(/^([a-zA-Z_$][\w$]*)\.(pop|shift);?$/);
      if (popShiftMatch) {
        transformedLines.push(`scope.${popShiftMatch[1]}.${popShiftMatch[2]}();`);
        continue;
      }

      let processed = t.replace(
        /\bobject\.keys\s+(?!\()([a-zA-Z_$][\w$]*)/g,
        'object.keys($1)'
      );

      if (processed.includes('{') && processed.includes('}')) {
        processed = processed.replace(/\{([^{}]+)\}/g, (full, inner: string) => {
          if (inner.includes('=') && !inner.includes('===') && !inner.includes('==')) {
            const converted = inner.replace(
              /\b([a-zA-Z_$][\w$]*)\s*=\s*/g,
              '$1: '
            );
            return `{${converted}}`;
          }
          return full;
        });
      }

      transformedLines.push(processed);
    }

    const __logEvent = (evt: string) => {
      simulatedOutput.push(`[Event Block] ${evt}`);
    };
    const __showOnScreen = (val: unknown) => {
      const str = String(val);
      screenDisplays[`Screen_${Object.keys(screenDisplays).length + 1}`] = str;
      simulatedOutput.push(`[Screen HUD] ${str}`);
    };
    const __shiftPage = (target: unknown) => {
      navigatedPage = String(target);
      simulatedOutput.push(`[Page Navigation] shift page → "${navigatedPage}"`);
    };
    const __openFile = (targetFile: unknown) => {
      const fName = String(targetFile);
      scope.file = fName;
      screenDisplays['file'] = fName;
      simulatedOutput.push(`[Open File (file = ...)] Opened "${fName}"`);
    };
    const __openMediaPicker = (mediaKind: 'video' | 'photo' | 'audio') => {
      scope[mediaKind] = `open (${mediaKind} multi-file picker)`;
      screenDisplays[mediaKind] = `Select multiple ${mediaKind} files (comma-separated names & APK bundled)`;
      simulatedOutput.push(
        `[${mediaKind} = open] Triggered multi-file ${mediaKind} picker (restricted to ${mediaKind} formats, comma-separated display & APK bundled)`
      );
      triggerScriptMultiMediaPicker(mediaKind);
    };
    const __inspectAns = (varName: string) => {
      const val = scope[varName];
      const formatted = formatFsValue(val);
      ansTable[varName] = formatted;
      screenDisplays[`ans.${varName}`] = formatted.value;
      simulatedOutput.push(`[ans.${varName}.value] → ${formatted.value} (${formatted.type})`);
    };

    const firebaseStore: Record<string, unknown[]> = {
      leaderboard: [
        { rank: 1, player: 'DarkHero', score: 1850, mode: '3D Arena' },
        { rank: 2, player: 'FlameQueen', score: 1620, mode: '2D Hill Climb' },
        { rank: 3, player: 'QuizMaster', score: 1490, mode: 'Live Quiz' },
      ],
      videos: [
        { id: 'vid_1', title: 'FireScript 3D Engine Showcase', views: '24.5K', src: 'showcase.mp4' },
        { id: 'vid_2', title: '2D Hill Climb Physics Tutorial', views: '18.2K', src: 'hill_climb.mp4' },
      ],
      quiz_questions: [
        { q: 'Which symbol does FireScript CSS (.fsc) use instead of ":"?', answer: '=' },
        { q: 'Which function selects an element by ID in FireScript (.fs)?', answer: 'page.getElementById' },
      ],
    };

    const firebaseRuntime = {
      initializeApp: (cfg?: Record<string, unknown>) => {
        const pid = String(cfg?.projectId || 'demo-dark-create-cloud');
        const isDemo = !cfg?.projectId || pid.includes('YOUR_') || pid.includes('DEMO');
        const modeLabel = isDemo ? `Demo Cloud Fallback (${pid})` : `Live Firebase Project (${pid})`;
        simulatedOutput.push(`[Firebase] Initialized ${modeLabel}`);
        return { projectId: pid, mode: isDemo ? 'demo_fallback' : 'live', status: 'connected' };
      },
      db: {
        get: (collectionName: string) => {
          const col = String(collectionName || 'leaderboard');
          const rows = firebaseStore[col] || firebaseStore.leaderboard;
          simulatedOutput.push(`[Firebase db.get("${col}")] Loaded ${rows.length} record(s)`);
          return rows;
        },
        save: (collectionName: string, payload: unknown) => {
          const col = String(collectionName || 'leaderboard');
          if (!firebaseStore[col]) firebaseStore[col] = [];
          firebaseStore[col].unshift(payload);
          simulatedOutput.push(`[Firebase db.save("${col}")] Saved ${JSON.stringify(payload)}`);
          return { ok: true, collection: col, saved: payload };
        },
        add: (collectionName: string, payload: unknown) => {
          const col = String(collectionName || 'leaderboard');
          if (!firebaseStore[col]) firebaseStore[col] = [];
          firebaseStore[col].unshift(payload);
          simulatedOutput.push(`[Firebase db.add("${col}")] Added ${JSON.stringify(payload)}`);
          return { ok: true, collection: col, added: payload };
        },
      },
    };

    const scopeProxy = new Proxy(scope, {
      has() {
        return true;
      },
      get(target, prop) {
        if (prop === Symbol.unscopables) return undefined;
        if (prop === 'page') return pageRuntime;
        if (prop === 'firebase') return firebaseRuntime;
        if (prop === 'ans') return ansProxy;
        if (prop === 'object') return objectHelper;
        if (prop === 'fixTimeout') return fixTimeoutRuntime;
        if (prop === 'fixInterval') return fixIntervalRuntime;
        if (prop === 'localStorage') return localStorageRuntime;
        if (prop === 'sessionStorage') return sessionStorageRuntime;
        if (prop === '__logEvent') return __logEvent;
        if (prop === '__showOnScreen') return __showOnScreen;
        if (prop === '__shiftPage') return __shiftPage;
        if (prop === '__openFile') return __openFile;
        if (prop === '__openMediaPicker') return __openMediaPicker;
        if (prop === '__inspectAns') return __inspectAns;
        if (prop === 'scope') return target;
        if (typeof prop === 'string' && prop in target) {
          return target[prop];
        }
        if (typeof prop === 'string' && prop in globalThis) {
          return (globalThis as Record<string, unknown>)[prop];
        }
        return undefined;
      },
      set(target, prop, value) {
        if (typeof prop === 'string') {
          target[prop] = value;
          const formatted = formatFsValue(value);
          ansTable[prop] = formatted;
          screenDisplays[prop] = formatted.value;
        }
        return true;
      },
    });

    const executableBody = `with (sandbox) {\n${transformedLines.join('\n')}\n}`;
    const runner = new Function('sandbox', executableBody);
    runner(scopeProxy);

    if (simulatedOutput.length === 0 && Object.keys(ansTable).length > 0) {
      for (const [k, v] of Object.entries(ansTable)) {
        simulatedOutput.push(`${k} = ${v.value} (${v.type})`);
      }
    }

    return {
      valid: true,
      issues: [],
      simulatedOutput,
      screenDisplays,
      ansTable,
      domPreviewElements: Array.from(domMap.values()),
      storageSnapshot: {
        localStorage: localStore,
        sessionStorage: sessionStore,
      },
      navigatedPage,
    };
  } catch (err) {
    return {
      valid: false,
      issues: [
        {
          line: 1,
          kind: 'syntax_error',
          message:
            err instanceof Error
              ? `FireScript (.fs) Syntax/Runtime Error: ${err.message}. Open the Code Helper book for valid FireScript examples.`
              : 'Unexpected FireScript validation error.',
        },
      ],
      simulatedOutput,
      screenDisplays,
      ansTable,
      domPreviewElements: Array.from(domMap.values()),
      storageSnapshot: {
        localStorage: localStore,
        sessionStorage: sessionStore,
      },
      navigatedPage,
    };
  }
}

export interface PythonExecutionResult {
  ok: boolean;
  outputLines: string[];
  variables: { name: string; type: string; value: string }[];
  functions: string[];
  errorMessages: { line: number; type: string; message: string }[];
  executionTimeMs: number;
}

type PyVal = number | string | boolean | null | PyVal[] | { [key: string]: PyVal };

function formatPyVal(val: PyVal): string {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  if (Array.isArray(val)) {
    return `[${val.map((v) => (typeof v === 'string' ? `'${v}'` : formatPyVal(v))).join(', ')}]`;
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val).map(
      ([k, v]) => `'${k}': ${typeof v === 'string' ? `'${v}'` : formatPyVal(v)}`
    );
    return `{${entries.join(', ')}}`;
  }
  return String(val);
}

function getPyType(val: PyVal): string {
  if (val === null || val === undefined) return 'NoneType';
  if (typeof val === 'boolean') return 'bool';
  if (typeof val === 'number') return Number.isInteger(val) ? 'int' : 'float';
  if (typeof val === 'string') return 'str';
  if (Array.isArray(val)) return 'list';
  if (typeof val === 'object') return 'dict';
  return 'object';
}

function splitTopLevelPyArgs(input: string): string[] {
  const args: string[] = [];
  let cur = '';
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let inQuote: string | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const prev = i > 0 ? input[i - 1] : '';
    if (inQuote) {
      cur += ch;
      if (ch === inQuote && prev !== '\\') {
        inQuote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace = Math.max(0, depthBrace - 1);

    if (ch === ',' && depthParen === 0 && depthBracket === 0 && depthBrace === 0) {
      args.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

export function executePythonCodeSafely(rawCode: string, fileName = 'main.py'): PythonExecutionResult {
  const startTime = performance.now();
  const outputLines: string[] = [];
  const errorMessages: { line: number; type: string; message: string }[] = [];
  const env: Record<string, PyVal> = {};
  const functions: Record<
    string,
    { params: string[]; body: { lineNo: number; indent: number; text: string }[] }
  > = {};

  const rawLines = rawCode.split('\n');

  // 1. Pre-scan syntax validation (unclosed quotes, brackets, missing colons)
  const blockKeywords = /^(if|elif|else|for|while|def|class|try|except|finally|with)\b/;
  for (let i = 0; i < rawLines.length; i++) {
    const lineNo = i + 1;
    const raw = rawLines[i];
    // Strip inline comments outside quotes
    let codePart = '';
    let q: string | null = null;
    for (let c = 0; c < raw.length; c++) {
      const ch = raw[c];
      const prev = c > 0 ? raw[c - 1] : '';
      if (q) {
        codePart += ch;
        if (ch === q && prev !== '\\') q = null;
      } else if (ch === '"' || ch === "'") {
        q = ch;
        codePart += ch;
      } else if (ch === '#') {
        break;
      } else {
        codePart += ch;
      }
    }

    if (q !== null) {
      errorMessages.push({
        line: lineNo,
        type: 'SyntaxError',
        message: `Line ${lineNo}: SyntaxError: unterminated string literal (missing closing ${q})`,
      });
      continue;
    }

    const trimmed = codePart.trim();
    if (!trimmed) continue;

    // Check balanced parens/brackets on the line
    let pDepth = 0;
    let bDepth = 0;
    let inQ: string | null = null;
    for (let c = 0; c < trimmed.length; c++) {
      const ch = trimmed[c];
      const prev = c > 0 ? trimmed[c - 1] : '';
      if (inQ) {
        if (ch === inQ && prev !== '\\') inQ = null;
      } else if (ch === '"' || ch === "'") {
        inQ = ch;
      } else if (ch === '(') pDepth++;
      else if (ch === ')') pDepth--;
      else if (ch === '[') bDepth++;
      else if (ch === ']') bDepth--;
    }
    if (pDepth !== 0) {
      errorMessages.push({
        line: lineNo,
        type: 'SyntaxError',
        message: `Line ${lineNo}: SyntaxError: unmatched '(' or ')' in "${trimmed}"`,
      });
    }
    if (bDepth !== 0) {
      errorMessages.push({
        line: lineNo,
        type: 'SyntaxError',
        message: `Line ${lineNo}: SyntaxError: unmatched '[' or ']' in "${trimmed}"`,
      });
    }

    // Check block header colon
    if (blockKeywords.test(trimmed) && !trimmed.endsWith(':')) {
      errorMessages.push({
        line: lineNo,
        type: 'SyntaxError',
        message: `Line ${lineNo}: SyntaxError: expected ':' at the end of '${trimmed.split(/\s+/)[0]}' statement`,
      });
    }

    // Reject common JS-isms in Python files with helpful guidance
    if (/^(const|let|var|function)\s+/.test(trimmed) || trimmed.startsWith('console.log(')) {
      errorMessages.push({
        line: lineNo,
        type: 'SyntaxError',
        message: `Line ${lineNo}: SyntaxError: invalid Python syntax "${trimmed}". Use Python syntax (e.g. def, print(), direct variable assignment).`,
      });
    }
  }

  if (errorMessages.length > 0) {
    return {
      ok: false,
      outputLines,
      variables: [],
      functions: [],
      errorMessages,
      executionTimeMs: Math.max(1, Math.round(performance.now() - startTime)),
    };
  }

  // Build clean statement list with indentation
  const statements: { lineNo: number; indent: number; text: string }[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    let codePart = '';
    let q: string | null = null;
    for (let c = 0; c < raw.length; c++) {
      const ch = raw[c];
      const prev = c > 0 ? raw[c - 1] : '';
      if (q) {
        codePart += ch;
        if (ch === q && prev !== '\\') q = null;
      } else if (ch === '"' || ch === "'") {
        q = ch;
        codePart += ch;
      } else if (ch === '#') {
        break;
      } else {
        codePart += ch;
      }
    }
    const trimmed = codePart.trim();
    if (!trimmed) continue;
    const indentMatch = raw.match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[1].replace(/\t/g, '    ').length : 0;
    statements.push({ lineNo: i + 1, indent, text: trimmed });
  }

  // Evaluate Python expression safely
  const evalExpr = (exprRaw: string, localScope: Record<string, PyVal>, lineNo: number): PyVal => {
    const expr = exprRaw.trim();
    if (!expr) return null;

    // 1. Boolean & None literals
    if (expr === 'True') return true;
    if (expr === 'False') return false;
    if (expr === 'None') return null;

    // 2. Number literal
    if (/^-?\d+(\.\d+)?$/.test(expr)) {
      return Number(expr);
    }

    // 3. F-string: f"..." or f'...'
    if (
      (expr.startsWith('f"') && expr.endsWith('"')) ||
      (expr.startsWith("f'") && expr.endsWith("'"))
    ) {
      const inner = expr.slice(2, -1);
      return inner.replace(/\{([^}]+)\}/g, (_, subExpr) => {
        const val = evalExpr(subExpr.trim(), localScope, lineNo);
        return val === null ? 'None' : typeof val === 'string' ? val : formatPyVal(val);
      });
    }

    // 4. Plain string literal
    if (
      (expr.startsWith('"') && expr.endsWith('"') && expr.slice(1, -1).indexOf('"') === -1) ||
      (expr.startsWith("'") && expr.endsWith("'") && expr.slice(1, -1).indexOf("'") === -1)
    ) {
      return expr.slice(1, -1);
    }

    // 5. List literal [...]
    if (expr.startsWith('[') && expr.endsWith(']')) {
      const inner = expr.slice(1, -1).trim();
      if (!inner) return [];
      const items = splitTopLevelPyArgs(inner);
      return items.map((item) => evalExpr(item, localScope, lineNo));
    }

    // 6. Dict literal {...}
    if (expr.startsWith('{') && expr.endsWith('}')) {
      const inner = expr.slice(1, -1).trim();
      if (!inner) return {};
      const entries = splitTopLevelPyArgs(inner);
      const obj: Record<string, PyVal> = {};
      for (const entry of entries) {
        const colonIdx = entry.indexOf(':');
        if (colonIdx !== -1) {
          const k = evalExpr(entry.slice(0, colonIdx), localScope, lineNo);
          const v = evalExpr(entry.slice(colonIdx + 1), localScope, lineNo);
          obj[String(k)] = v;
        }
      }
      return obj;
    }

    // 7. Built-in and user function calls: func(...)
    const fnMatch = expr.match(/^([a-zA-Z_][\w.]*)\s*\((.*)\)$/);
    if (fnMatch) {
      const fnName = fnMatch[1];
      const rawArgs = splitTopLevelPyArgs(fnMatch[2]);
      const evaluatedArgs = rawArgs.map((a) => evalExpr(a, localScope, lineNo));

      if (fnName === 'len') {
        const target = evaluatedArgs[0];
        if (typeof target === 'string' || Array.isArray(target)) return target.length;
        if (target && typeof target === 'object') return Object.keys(target).length;
        return 0;
      }
      if (fnName === 'sum') {
        const target = evaluatedArgs[0];
        if (Array.isArray(target)) {
          return target.reduce<number>((acc, v) => acc + Number(v || 0), 0);
        }
        return 0;
      }
      if (fnName === 'min') {
        const list =
          evaluatedArgs.length === 1 && Array.isArray(evaluatedArgs[0])
            ? evaluatedArgs[0]
            : evaluatedArgs;
        return Math.min(...list.map((v) => Number(v)));
      }
      if (fnName === 'max') {
        const list =
          evaluatedArgs.length === 1 && Array.isArray(evaluatedArgs[0])
            ? evaluatedArgs[0]
            : evaluatedArgs;
        return Math.max(...list.map((v) => Number(v)));
      }
      if (fnName === 'abs') return Math.abs(Number(evaluatedArgs[0] || 0));
      if (fnName === 'round') {
        const n = Number(evaluatedArgs[0] || 0);
        const digits = evaluatedArgs[1] !== undefined ? Number(evaluatedArgs[1]) : 0;
        const factor = Math.pow(10, digits);
        return Math.round(n * factor) / factor;
      }
      if (fnName === 'int') return Math.trunc(Number(evaluatedArgs[0] || 0));
      if (fnName === 'float') return Number(evaluatedArgs[0] || 0);
      if (fnName === 'str') return formatPyVal(evaluatedArgs[0]);
      if (fnName === 'bool') return Boolean(evaluatedArgs[0]);
      if (fnName === 'type') return `<class '${getPyType(evaluatedArgs[0])}'>`;
      if (fnName === 'sorted') {
        const target = evaluatedArgs[0];
        if (Array.isArray(target)) {
          return [...target].sort((a, b) => (Number(a) > Number(b) ? 1 : -1));
        }
        return [];
      }
      if (fnName === 'range') {
        let start = 0;
        let stop = 0;
        let step = 1;
        if (evaluatedArgs.length === 1) {
          stop = Number(evaluatedArgs[0]);
        } else if (evaluatedArgs.length === 2) {
          start = Number(evaluatedArgs[0]);
          stop = Number(evaluatedArgs[1]);
        } else if (evaluatedArgs.length >= 3) {
          start = Number(evaluatedArgs[0]);
          stop = Number(evaluatedArgs[1]);
          step = Number(evaluatedArgs[2]) || 1;
        }
        const arr: number[] = [];
        const maxLen = 500;
        if (step > 0) {
          for (let v = start; v < stop && arr.length < maxLen; v += step) arr.push(v);
        } else if (step < 0) {
          for (let v = start; v > stop && arr.length < maxLen; v += step) arr.push(v);
        }
        return arr;
      }
      if (fnName === 'input') {
        const promptText = evaluatedArgs[0] ? String(evaluatedArgs[0]) : '';
        if (promptText) outputLines.push(`${promptText}DarkUser`);
        return 'DarkUser';
      }
      if (fnName === 'math.sqrt') return Math.sqrt(Number(evaluatedArgs[0] || 0));
      if (fnName === 'math.floor') return Math.floor(Number(evaluatedArgs[0] || 0));
      if (fnName === 'math.ceil') return Math.ceil(Number(evaluatedArgs[0] || 0));
      if (fnName === 'math.pow')
        return Math.pow(Number(evaluatedArgs[0] || 0), Number(evaluatedArgs[1] || 1));
      if (fnName === 'math.sin') return Math.sin(Number(evaluatedArgs[0] || 0));
      if (fnName === 'math.cos') return Math.cos(Number(evaluatedArgs[0] || 0));
      if (fnName === 'random.randint') {
        const min = Number(evaluatedArgs[0] ?? 0);
        const max = Number(evaluatedArgs[1] ?? 10);
        return Math.floor((min + max) / 2);
      }
      if (fnName === 'random.choice') {
        const arr = evaluatedArgs[0];
        if (Array.isArray(arr) && arr.length > 0) return arr[0];
        return null;
      }

      // String methods like name.upper(), name.lower(), name.strip()
      if (fnName.includes('.')) {
        const dotIdx = fnName.lastIndexOf('.');
        const objName = fnName.slice(0, dotIdx);
        const method = fnName.slice(dotIdx + 1);
        const objVal = evalExpr(objName, localScope, lineNo);
        if (typeof objVal === 'string') {
          if (method === 'upper') return objVal.toUpperCase();
          if (method === 'lower') return objVal.toLowerCase();
          if (method === 'strip') return objVal.trim();
          if (method === 'title')
            return objVal.replace(/\b\w/g, (c) => c.toUpperCase());
          if (method === 'replace')
            return objVal
              .split(String(evaluatedArgs[0] ?? ''))
              .join(String(evaluatedArgs[1] ?? ''));
          if (method === 'split')
            return objVal.split(evaluatedArgs[0] ? String(evaluatedArgs[0]) : /\s+/);
        }
        if (Array.isArray(objVal)) {
          if (method === 'append') {
            objVal.push(evaluatedArgs[0]);
            return null;
          }
          if (method === 'pop') {
            return objVal.pop() ?? null;
          }
          if (method === 'reverse') {
            objVal.reverse();
            return null;
          }
          if (method === 'sort') {
            objVal.sort();
            return null;
          }
        }
      }

      // User-defined function call
      if (functions[fnName]) {
        const fnDef = functions[fnName];
        const fnScope: Record<string, PyVal> = { ...env, ...localScope };
        fnDef.params.forEach((param, idx) => {
          const cleanParam = param.split('=')[0].trim();
          const defaultPart = param.includes('=') ? param.split('=')[1].trim() : undefined;
          fnScope[cleanParam] =
            evaluatedArgs[idx] !== undefined
              ? evaluatedArgs[idx]
              : defaultPart !== undefined
              ? evalExpr(defaultPart, localScope, lineNo)
              : null;
        });
        const res = runBlock(fnDef.body, fnScope);
        return res.returned ? res.returnValue : null;
      }
    }

    // 8. Indexing: arr[0] or dict["key"]
    const indexMatch = expr.match(/^([a-zA-Z_]\w*)\s*\[\s*(.+)\s*\]$/);
    if (indexMatch) {
      const target = evalExpr(indexMatch[1], localScope, lineNo);
      const idxVal = evalExpr(indexMatch[2], localScope, lineNo);
      if (Array.isArray(target) && typeof idxVal === 'number') {
        const normIdx = idxVal < 0 ? target.length + idxVal : idxVal;
        if (normIdx < 0 || normIdx >= target.length) {
          throw new Error(`Line ${lineNo}: IndexError: list index out of range`);
        }
        return target[normIdx];
      }
      if (target && typeof target === 'object' && !Array.isArray(target)) {
        const k = String(idxVal);
        if (!(k in target)) {
          throw new Error(`Line ${lineNo}: KeyError: '${k}'`);
        }
        return (target as Record<string, PyVal>)[k];
      }
    }

    // 9. Simple variable lookup
    if (/^[a-zA-Z_]\w*$/.test(expr)) {
      if (expr in localScope) return localScope[expr];
      if (expr in env) return env[expr];
      if (expr === 'math' || expr === 'random') return expr;
      throw new Error(`Line ${lineNo}: NameError: name '${expr}' is not defined`);
    }

    if (expr === 'math.pi') return Math.PI;
    if (expr === 'math.e') return Math.E;

    // 10. Arithmetic / Boolean / String expression evaluation
    // Check for division by zero on explicit `/ 0` or `// 0` or `% 0`
    let jsExpr = expr
      .replace(/\band\b/g, '&&')
      .replace(/\bor\b/g, '||')
      .replace(/\bnot\s+/g, '!')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/\bNone\b/g, 'null')
      .replace(/\/\//g, '/');

    // Substitute variables outside quotes
    const combinedScope: Record<string, PyVal> = { ...env, ...localScope };
    jsExpr = jsExpr.replace(/(["'][^"']*["'])|\b([a-zA-Z_]\w*)\b/g, (match, strLit, ident) => {
      if (strLit) return strLit;
      if (
        ident === 'true' ||
        ident === 'false' ||
        ident === 'null' ||
        ident === 'Math'
      ) {
        return ident;
      }
      if (ident in combinedScope) {
        return JSON.stringify(combinedScope[ident]);
      }
      throw new Error(`Line ${lineNo}: NameError: name '${ident}' is not defined`);
    });

    if (/\/\s*0(?![.\d])/.test(jsExpr) || /%\s*0(?![.\d])/.test(jsExpr)) {
      throw new Error(`Line ${lineNo}: ZeroDivisionError: division by zero`);
    }

    try {
      const fn = new Function(`"use strict"; return (${jsExpr});`);
      const val = fn();
      if (typeof val === 'number' && !Number.isFinite(val)) {
        throw new Error(`Line ${lineNo}: ZeroDivisionError: division by zero`);
      }
      if (expr.includes('//') && typeof val === 'number') {
        return Math.floor(val);
      }
      return val as PyVal;
    } catch (e) {
      if (e instanceof Error && (e.message.includes('Error:') || e.message.startsWith('Line '))) {
        throw e;
      }
      throw new Error(
        `Line ${lineNo}: SyntaxError: invalid expression "${expr}"`
      );
    }
  };

  // Collect block of statements with indent > parentIndent
  const collectIndentedBlock = (
    stmts: { lineNo: number; indent: number; text: string }[],
    startIdx: number,
    parentIndent: number
  ): { block: { lineNo: number; indent: number; text: string }[]; nextIdx: number } => {
    const block: { lineNo: number; indent: number; text: string }[] = [];
    let i = startIdx;
    while (i < stmts.length && stmts[i].indent > parentIndent) {
      block.push(stmts[i]);
      i++;
    }
    return { block, nextIdx: i };
  };

  const runBlock = (
    stmts: { lineNo: number; indent: number; text: string }[],
    scope: Record<string, PyVal>
  ): { returned: boolean; returnValue: PyVal } => {
    let i = 0;
    while (i < stmts.length) {
      const stmt = stmts[i];
      const { lineNo, indent, text } = stmt;

      // 1. import / pass
      if (
        text === 'pass' ||
        text.startsWith('import ') ||
        text.startsWith('from ')
      ) {
        i++;
        continue;
      }

      // 2. def function_name(params):
      const defMatch = text.match(/^def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*:$/);
      if (defMatch) {
        const fnName = defMatch[1];
        const params = defMatch[2]
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean);
        const { block, nextIdx } = collectIndentedBlock(stmts, i + 1, indent);
        if (block.length === 0) {
          throw new Error(
            `Line ${lineNo}: IndentationError: expected an indented block after function definition '${fnName}'`
          );
        }
        functions[fnName] = { params, body: block };
        i = nextIdx;
        continue;
      }

      // 3. return ...
      if (text === 'return' || text.startsWith('return ')) {
        const retExpr = text.slice(6).trim();
        const val = retExpr ? evalExpr(retExpr, scope, lineNo) : null;
        return { returned: true, returnValue: val };
      }

      // 4. if / elif / else chain
      if (text.startsWith('if ') && text.endsWith(':')) {
        let branchTaken = false;
        let curIdx = i;

        while (curIdx < stmts.length) {
          const curStmt = stmts[curIdx];
          if (curStmt.indent !== indent) break;

          if (curStmt.text.startsWith('if ') && curStmt.text.endsWith(':')) {
            if (curIdx !== i) break; // A new separate if statement
            const condExpr = curStmt.text.slice(3, -1).trim();
            const { block, nextIdx } = collectIndentedBlock(stmts, curIdx + 1, indent);
            if (block.length === 0) {
              throw new Error(
                `Line ${curStmt.lineNo}: IndentationError: expected an indented block after 'if' statement`
              );
            }
            if (!branchTaken && Boolean(evalExpr(condExpr, scope, curStmt.lineNo))) {
              branchTaken = true;
              const res = runBlock(block, scope);
              if (res.returned) return res;
            }
            curIdx = nextIdx;
          } else if (curStmt.text.startsWith('elif ') && curStmt.text.endsWith(':')) {
            const condExpr = curStmt.text.slice(5, -1).trim();
            const { block, nextIdx } = collectIndentedBlock(stmts, curIdx + 1, indent);
            if (block.length === 0) {
              throw new Error(
                `Line ${curStmt.lineNo}: IndentationError: expected an indented block after 'elif' statement`
              );
            }
            if (!branchTaken && Boolean(evalExpr(condExpr, scope, curStmt.lineNo))) {
              branchTaken = true;
              const res = runBlock(block, scope);
              if (res.returned) return res;
            }
            curIdx = nextIdx;
          } else if (curStmt.text === 'else:') {
            const { block, nextIdx } = collectIndentedBlock(stmts, curIdx + 1, indent);
            if (block.length === 0) {
              throw new Error(
                `Line ${curStmt.lineNo}: IndentationError: expected an indented block after 'else:'`
              );
            }
            if (!branchTaken) {
              branchTaken = true;
              const res = runBlock(block, scope);
              if (res.returned) return res;
            }
            curIdx = nextIdx;
            break;
          } else {
            break;
          }
        }
        i = curIdx;
        continue;
      }

      // 5. for var in iterable:
      const forMatch = text.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+(.+):$/);
      if (forMatch) {
        const loopVar = forMatch[1];
        const iterExpr = forMatch[2].trim();
        const { block, nextIdx } = collectIndentedBlock(stmts, i + 1, indent);
        if (block.length === 0) {
          throw new Error(
            `Line ${lineNo}: IndentationError: expected an indented block after 'for' statement`
          );
        }
        const iterable = evalExpr(iterExpr, scope, lineNo);
        const items: PyVal[] = Array.isArray(iterable)
          ? iterable
          : typeof iterable === 'string'
          ? iterable.split('')
          : [];
        for (const item of items) {
          scope[loopVar] = item;
          if (scope === env) env[loopVar] = item;
          const res = runBlock(block, scope);
          if (res.returned) return res;
        }
        i = nextIdx;
        continue;
      }

      // 6. while condition:
      const whileMatch = text.match(/^while\s+(.+):$/);
      if (whileMatch) {
        const condExpr = whileMatch[1].trim();
        const { block, nextIdx } = collectIndentedBlock(stmts, i + 1, indent);
        if (block.length === 0) {
          throw new Error(
            `Line ${lineNo}: IndentationError: expected an indented block after 'while' statement`
          );
        }
        let guard = 0;
        while (Boolean(evalExpr(condExpr, scope, lineNo)) && guard < 250) {
          guard++;
          const res = runBlock(block, scope);
          if (res.returned) return res;
        }
        i = nextIdx;
        continue;
      }

      // 7. print(...)
      const printMatch = text.match(/^print\s*\((.*)\)$/);
      if (printMatch) {
        const rawInner = printMatch[1].trim();
        if (!rawInner) {
          outputLines.push('');
        } else {
          const argParts = splitTopLevelPyArgs(rawInner);
          let sep = ' ';
          const renderedArgs: string[] = [];
          for (const part of argParts) {
            const kwMatch = part.match(/^(sep|end)\s*=\s*(.+)$/);
            if (kwMatch) {
              if (kwMatch[1] === 'sep') {
                const sVal = evalExpr(kwMatch[2], scope, lineNo);
                sep = sVal !== null ? String(sVal) : ' ';
              }
              continue;
            }
            const val = evalExpr(part, scope, lineNo);
            renderedArgs.push(typeof val === 'string' ? val : formatPyVal(val));
          }
          outputLines.push(renderedArgs.join(sep));
        }
        i++;
        continue;
      }

      // 8. Compound assignment: x += 1, x -= 1, x *= 2, x /= 2
      const compoundMatch = text.match(/^([a-zA-Z_]\w*)\s*(\+=|-=|\*=|\/=)\s*(.+)$/);
      if (compoundMatch) {
        const varName = compoundMatch[1];
        const op = compoundMatch[2];
        const rhs = evalExpr(compoundMatch[3], scope, lineNo);
        const curVal = evalExpr(varName, scope, lineNo);
        if (op === '+=') {
          if (typeof curVal === 'string' || typeof rhs === 'string') {
            scope[varName] = String(curVal ?? '') + String(rhs ?? '');
          } else {
            scope[varName] = Number(curVal ?? 0) + Number(rhs ?? 0);
          }
        } else if (op === '-=') {
          scope[varName] = Number(curVal ?? 0) - Number(rhs ?? 0);
        } else if (op === '*=') {
          scope[varName] = Number(curVal ?? 0) * Number(rhs ?? 0);
        } else if (op === '/=') {
          if (Number(rhs) === 0) {
            throw new Error(`Line ${lineNo}: ZeroDivisionError: division by zero`);
          }
          scope[varName] = Number(curVal ?? 0) / Number(rhs ?? 1);
        }
        if (scope === env) env[varName] = scope[varName];
        i++;
        continue;
      }

      // 9. List/Dict item assignment: arr[0] = val
      const itemAssignMatch = text.match(/^([a-zA-Z_]\w*)\s*\[\s*(.+)\s*\]\s*=\s*(.+)$/);
      if (itemAssignMatch) {
        const target = evalExpr(itemAssignMatch[1], scope, lineNo);
        const keyVal = evalExpr(itemAssignMatch[2], scope, lineNo);
        const rhsVal = evalExpr(itemAssignMatch[3], scope, lineNo);
        if (Array.isArray(target) && typeof keyVal === 'number') {
          target[keyVal] = rhsVal;
        } else if (target && typeof target === 'object' && !Array.isArray(target)) {
          (target as Record<string, PyVal>)[String(keyVal)] = rhsVal;
        }
        i++;
        continue;
      }

      // 10. Standard assignment: var_name = expr
      const assignMatch = text.match(/^([a-zA-Z_]\w*)\s*=\s*(?!=)(.+)$/);
      if (assignMatch) {
        const varName = assignMatch[1];
        const rhsExpr = assignMatch[2].trim();
        const val = evalExpr(rhsExpr, scope, lineNo);
        scope[varName] = val;
        if (scope === env) env[varName] = val;
        i++;
        continue;
      }

      // 11. Standalone expression / function call (e.g. list.append(...) or my_func())
      evalExpr(text, scope, lineNo);
      i++;
    }
    return { returned: false, returnValue: null };
  };

  try {
    runBlock(statements, env);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lineMatch = msg.match(/^Line\s+(\d+):\s*([A-Za-z]+Error):\s*(.+)$/);
    if (lineMatch) {
      errorMessages.push({
        line: Number(lineMatch[1]),
        type: lineMatch[2],
        message: `File "${fileName}", line ${lineMatch[1]} — ${lineMatch[2]}: ${lineMatch[3]}`,
      });
    } else {
      errorMessages.push({
        line: 1,
        type: 'RuntimeError',
        message: `File "${fileName}" — ${msg}`,
      });
    }
  }

  const variables = Object.entries(env)
    .filter(([k]) => k !== 'math' && k !== 'random')
    .map(([name, val]) => ({
      name,
      type: getPyType(val),
      value: formatPyVal(val),
    }));

  return {
    ok: errorMessages.length === 0,
    outputLines,
    variables,
    functions: Object.keys(functions).map(
      (fn) => `${fn}(${functions[fn].params.join(', ')})`
    ),
    errorMessages,
    executionTimeMs: Math.max(1, Math.round(performance.now() - startTime)),
  };
}

/**
 * Safe multi-language evaluator for the Code Editor Terminal & Preview.
 */
export function executeCodeFileSafely(
  file: CodeEditorFile,
  allFiles: CodeEditorFile[]
): {
  ok: boolean;
  isEmpty?: boolean;
  language: string;
  terminalLines: string[];
  previewMode: 'empty' | 'fa' | 'firescript' | 'fsh' | 'web' | 'python' | 'console';
  errorMessages?: { line: number; message: string }[];
  faResult?: FaParseAndExecuteResult;
  fsValidation?: FireScriptValidationResult;
  fshResult?: FshParseResult;
  fscResult?: FscParseResult;
  pythonResult?: PythonExecutionResult;
  webHtmlDoc?: string;
} {
  try {
    const info = detectLanguageFromFilename(file.name);

    // 0. Empty Code Check: when editor has no code, show clean "Please write your code" state
    if (!file.content || file.content.trim().length === 0) {
      return {
        ok: true,
        isEmpty: true,
        language: info.language,
        previewMode: 'empty',
        errorMessages: [],
        terminalLines: ['Please write your code'],
      };
    }

    // 0.5 Unified .fa file (combines top (FSC) ... (/FSC), middle (FSH) ... (/FSH), bottom (FS) ... (/FS))
    if (info.extension === '.fa') {
      const faRes = parseAndExecuteFaFile(file.content, file.name);
      if (!faRes.valid) {
        return {
          ok: false,
          language: info.language,
          previewMode: 'fa',
          faResult: faRes,
          fsValidation: faRes.fsValidation,
          fshResult: faRes.fshResult,
          fscResult: faRes.fscResult,
          webHtmlDoc: faRes.webHtmlDoc,
          errorMessages: faRes.issues.map((i) => ({
            line: i.line,
            message: i.message,
          })),
          terminalLines: [
            `[Unified .fa Compiler] Error in ${file.name}:`,
            ...faRes.issues.map((i) => `  ✖ ${i.message}`),
            `Tip: In .fa files, write (FSC) ... (/FSC) at the top, (FSH) ... (/FSH) in the middle, and (FS) ... (/FS) at the bottom.`,
          ],
        };
      }
      return {
        ok: true,
        language: info.language,
        previewMode: 'fa',
        faResult: faRes,
        fsValidation: faRes.fsValidation,
        fshResult: faRes.fshResult,
        fscResult: faRes.fscResult,
        webHtmlDoc: faRes.webHtmlDoc,
        errorMessages: [],
        terminalLines: [
          `[Unified .fa Compiler] ${file.name} compiled cleanly (Top (FSC): ${faRes.fscResult.ruleCount} style rule(s) · Middle (FSH): ${faRes.fshResult.tagSummary.length} element(s) · Bottom (FS): 0 errors).`,
          ...faRes.fsValidation.simulatedOutput.map((line) => `  ✓ ${line}`),
        ],
      };
    }

    // 1. Strict .fs (FireScript) execution path
    if (info.extension === '.fs') {
      const validation = validateStrictFireScriptFile(file.content);
      if (!validation.valid) {
        return {
          ok: false,
          language: info.language,
          previewMode: 'firescript',
          fsValidation: validation,
          errorMessages: validation.issues.map((i) => ({
            line: i.line,
            message: i.message,
          })),
          terminalLines: [
            `[FireScript (.fs) Compiler] Error in ${file.name}:`,
            ...validation.issues.map((i) => `  ✖ ${i.message}`),
            `Execution halted: .fs files only execute valid FireScript syntax. Open "Code Helper (.fa / .fs / .fsh / .fsc Guide)" for syntax examples.`,
          ],
        };
      }
      return {
        ok: true,
        language: info.language,
        previewMode: 'firescript',
        fsValidation: validation,
        errorMessages: [],
        terminalLines: [
          `[FireScript (.fs) Compiler] ${file.name} compiled & executed cleanly (0 errors).`,
          ...validation.simulatedOutput.map((line) => `  ✓ ${line}`),
        ],
      };
    }

    // 2. FSH (.fsh — FlameFire Script HTML) & FSC (.fsc — FireScript CSS) combined live preview path
    if (info.extension === '.fsh' || info.extension === '.fsc') {
      const fshFile =
        info.extension === '.fsh'
          ? file
          : allFiles.find((f) => f.name.toLowerCase().endsWith('.fsh')) || null;
      const fscFiles =
        info.extension === '.fsc'
          ? [file]
          : allFiles.filter((f) => f.name.toLowerCase().endsWith('.fsc'));

      const fshSource =
        fshFile && fshFile.content.trim().length > 0
          ? fshFile.content
          : `(page)\n  (header) (h1) FireScript CSS (.fsc) Live Preview (/h1) (/header)\n  (box heroBox)\n    (p) Styling preview for ${file.name} (/p)\n    button Sample FSH Button button / button\n    [input sample_input /]\n  (/box)\n(/page)`;

      const fshResult = parseFshToHtml(fshSource);
      const fscResults = fscFiles.map((f) => parseFscToCss(f.content));
      const activeFscResult =
        info.extension === '.fsc' ? parseFscToCss(file.content) : fscResults[0];
      const combinedFscCss = fscResults.map((r) => r.compiledCss).join('\n');
      const webHtmlDoc = buildFshPreviewDocument(fshResult, file.name, combinedFscCss);

      if (info.extension === '.fsc' && activeFscResult && !activeFscResult.valid) {
        return {
          ok: false,
          language: info.language,
          previewMode: 'fsh',
          fshResult,
          fscResult: activeFscResult,
          webHtmlDoc,
          errorMessages: activeFscResult.issues.map((i) => ({
            line: i.line,
            message: i.message,
          })),
          terminalLines: [
            `[FireScript CSS (.fsc) Validator] Syntax error in ${file.name}:`,
            ...activeFscResult.issues.map((i) => `  ✖ ${i.message}`),
            `Tip: In .fsc files, use "=" instead of ":" and separate properties with "," (never ";").`,
          ],
        };
      }

      if (info.extension === '.fsh' && !fshResult.valid) {
        return {
          ok: false,
          language: info.language,
          previewMode: 'fsh',
          fshResult,
          fscResult: activeFscResult,
          webHtmlDoc,
          errorMessages: fshResult.issues.map((i) => ({
            line: i.line,
            message: i.message,
          })),
          terminalLines: [
            `[FSH (.fsh) Parser] Syntax issue in ${file.name}:`,
            ...fshResult.issues.map((i) => `  ✖ ${i.message}`),
          ],
        };
      }

      return {
        ok: true,
        language: info.language,
        previewMode: 'fsh',
        fshResult,
        fscResult: activeFscResult,
        webHtmlDoc,
        errorMessages: [],
        terminalLines:
          info.extension === '.fsc'
            ? [
                `[FireScript CSS (.fsc) Engine] ${file.name} compiled (${activeFscResult?.ruleCount || 0} style block(s), 0 errors).`,
                `  ✓ Applied live .fsc "=" rules to ${fshFile ? fshFile.name : 'FSH Preview'}.`,
              ]
            : [
                `[FSH (.fsh) Parser] ${file.name} parsed cleanly with ${fscFiles.length} .fsc style file(s).`,
                ...(fshResult.tagSummary.length > 0
                  ? [`  ✓ Rendered elements: ${fshResult.tagSummary.slice(0, 10).join(', ')}`]
                  : ['  ✓ Rendered FSH page layout']),
              ],
      };
    }

    // 3. HTML / CSS / JS live web preview bundle with syntax error checks
    if (
      info.extension === '.html' ||
      info.extension === '.css' ||
      info.extension === '.js' ||
      info.extension === '.javascript' ||
      info.extension === '.ts'
    ) {
      const webErrors: { line: number; message: string }[] = [];

      // Validate JS syntax if active file is JS/TS
      if (
        info.extension === '.js' ||
        info.extension === '.javascript' ||
        info.extension === '.ts'
      ) {
        try {
          new Function(file.content);
        } catch (syntaxErr) {
          const msg = syntaxErr instanceof Error ? syntaxErr.message : String(syntaxErr);
          webErrors.push({
            line: 1,
            message: `JavaScript SyntaxError in ${file.name}: ${msg}`,
          });
        }
      }

      // Validate CSS brace matching if active file is CSS
      if (info.extension === '.css') {
        const openBraces = (file.content.match(/\{/g) || []).length;
        const closeBraces = (file.content.match(/\}/g) || []).length;
        if (openBraces !== closeBraces) {
          webErrors.push({
            line: file.content.split('\n').length,
            message: `CSS SyntaxError in ${file.name}: Unbalanced curly braces ({ count: ${openBraces}, } count: ${closeBraces}).`,
          });
        }
      }

      // Validate HTML bracket matching if active file is HTML
      if (info.extension === '.html') {
        const lines = file.content.split('\n');
        lines.forEach((ln, idx) => {
          const openCount = (ln.match(/</g) || []).length;
          const closeCount = (ln.match(/>/g) || []).length;
          if (openCount !== closeCount && !ln.includes('<!--')) {
            webErrors.push({
              line: idx + 1,
              message: `Line ${idx + 1}: HTML SyntaxError — unclosed '<' or '>' tag bracket in "${ln.trim()}"`,
            });
          }
        });
      }

      const htmlFile =
        (info.extension === '.html' ? file : allFiles.find((f) => f.name.endsWith('.html'))) ||
        null;
      const cssFiles = allFiles.filter((f) => f.name.endsWith('.css'));
      const jsFiles = allFiles.filter(
        (f) =>
          f.name.endsWith('.js') || f.name.endsWith('.javascript') || f.name.endsWith('.ts')
      );

      const cssCombined =
        info.extension === '.css'
          ? file.content
          : cssFiles.map((f) => f.content).join('\n');
      const jsCombined =
        info.extension === '.js' || info.extension === '.javascript' || info.extension === '.ts'
          ? file.content
          : jsFiles.map((f) => f.content).join('\n');

      const baseHtml =
        info.extension === '.html'
          ? file.content
          : htmlFile && htmlFile.content.trim()
          ? htmlFile.content
          : `<div class="app-card"><h2>${file.name}</h2><p id="status">Running ${info.language} preview...</p></div>`;

      const webHtmlDoc = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
${cssCombined}
</style>
</head>
<body>
${baseHtml.replace(/<link[^>]*styles\.css[^>]*>/gi, '').replace(/<script[^>]*app\.js[^>]*><\/script>/gi, '')}
<script>
try {
${jsCombined}
} catch (err) {
  const errBanner = document.createElement('pre');
  errBanner.style.cssText = 'background:#450a0a;color:#fecaca;padding:12px;border-radius:8px;margin:12px;font-size:12px;border:1px solid #ef4444;white-space:pre-wrap;';
  errBanner.textContent = 'Runtime Error: ' + (err && err.message ? err.message : String(err));
  document.body.appendChild(errBanner);
}
</script>
</body>
</html>`;

      if (webErrors.length > 0) {
        return {
          ok: false,
          language: info.language,
          previewMode: 'web',
          webHtmlDoc,
          errorMessages: webErrors,
          terminalLines: [
            `[${info.language} Error] Found ${webErrors.length} error(s) in ${file.name}:`,
            ...webErrors.map((e) => `  ✖ ${e.message}`),
          ],
        };
      }

      return {
        ok: true,
        language: info.language,
        previewMode: 'web',
        webHtmlDoc,
        errorMessages: [],
        terminalLines: [
          `[${info.language}] Bundled ${file.name} (${cssFiles.length} CSS, ${jsFiles.length} JS) into live sandboxed preview.`,
        ],
      };
    }

    // 4. Python (.py) rich execution & error checker
    if (info.extension === '.py') {
      const pyRes = executePythonCodeSafely(file.content, file.name);
      if (!pyRes.ok) {
        return {
          ok: false,
          language: info.language,
          previewMode: 'python',
          pythonResult: pyRes,
          errorMessages: pyRes.errorMessages.map((e) => ({
            line: e.line,
            message: e.message,
          })),
          terminalLines: [
            `$ python3 ${file.name}`,
            `Traceback (most recent call last):`,
            ...pyRes.errorMessages.map((e) => `  ✖ ${e.message}`),
          ],
        };
      }

      const terminalLines = [
        `$ python3 ${file.name}`,
        ...(pyRes.outputLines.length > 0
          ? pyRes.outputLines
          : [`[Python 3] Executed ${file.name} (${pyRes.variables.length} variable(s), 0 errors) in ${pyRes.executionTimeMs}ms.`]),
      ];

      return {
        ok: true,
        language: info.language,
        previewMode: 'python',
        pythonResult: pyRes,
        errorMessages: [],
        terminalLines,
      };
    }

    // 5. C / C++ / C# (.cpp, .c, .cs) safe execution & syntax checking
    if (
      info.extension === '.cpp' ||
      info.extension === '.c' ||
      info.extension === '.cs' ||
      info.extension === '.cc' ||
      info.extension === '.h'
    ) {
      const cmdBanner =
        info.extension === '.cs'
          ? `$ csc ${file.name} && mono ${file.name.replace(/\.cs$/i, '.exe')}`
          : info.extension === '.c'
          ? `$ gcc -O2 ${file.name} -o app.out && ./app.out`
          : `$ g++ -O2 ${file.name} -o app.out && ./app.out`;
      const out: string[] = [cmdBanner];
      const cppErrors: { line: number; message: string }[] = [];
      const vars: Record<string, string> = {};
      const lines = file.content.split('\n');

      const openBraces = (file.content.match(/\{/g) || []).length;
      const closeBraces = (file.content.match(/\}/g) || []).length;
      if (openBraces !== closeBraces) {
        cppErrors.push({
          line: lines.length,
          message: `${info.language} SyntaxError: Unmatched curly braces '{' (${openBraces}) vs '}' (${closeBraces}).`,
        });
      }

      for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx].trim();
        if (!line || line.startsWith('//') || line.startsWith('#')) continue;

        const strMatch = line.match(
          /(?:std::string|string|const\s+char\s*\*|auto)\s+([a-zA-Z_]\w*)\s*=\s*"([^"]*)"/
        );
        if (strMatch) vars[strMatch[1]] = strMatch[2];
        const intMatch = line.match(/(?:int|float|double)\s+([a-zA-Z_]\w*)\s*=\s*([0-9.]+)/);
        if (intMatch) vars[intMatch[1]] = intMatch[2];

        if (line.includes('cout') && line.includes('<<')) {
          if (!line.endsWith(';')) {
            cppErrors.push({
              line: idx + 1,
              message: `Line ${idx + 1}: C++ error: expected ';' at end of statement "${line}"`,
            });
          }
          const parts = line
            .replace(/^.*cout\s*<<\s*/, '')
            .replace(/;\s*$/, '')
            .split('<<')
            .map((p) => p.trim())
            .filter((p) => p !== 'std::endl' && p !== 'endl');
          const rendered = parts
            .map((p) => {
              if (/^".*"$/.test(p)) return p.slice(1, -1);
              if (vars[p] !== undefined) return vars[p];
              return p;
            })
            .join('');
          out.push(rendered);
        } else if (line.includes('Console.WriteLine(')) {
          const innerMatch = line.match(/Console\.WriteLine\s*\((.*)\)\s*;?/);
          if (innerMatch) {
            const parts = innerMatch[1].split('+').map((p) => p.trim());
            const rendered = parts
              .map((p) => {
                if (/^".*"$/.test(p)) return p.slice(1, -1);
                if (vars[p] !== undefined) return vars[p];
                return p;
              })
              .join('');
            out.push(rendered);
          }
        } else if (line.startsWith('printf(')) {
          const printfMatch = line.match(/printf\s*\(\s*"([^"]*)"(?:,\s*(.*))?\)\s*;?/);
          if (printfMatch) {
            let fmt = printfMatch[1].replace(/\\n/g, '');
            const argList = printfMatch[2]
              ? printfMatch[2].split(',').map((a) => a.trim())
              : [];
            let argIdx = 0;
            fmt = fmt.replace(/%[sdif]/g, () => {
              const a = argList[argIdx++] || '';
              if (/^".*"$/.test(a)) return a.slice(1, -1);
              return vars[a] !== undefined ? vars[a] : a;
            });
            out.push(fmt);
          }
        }
      }

      if (cppErrors.length > 0) {
        return {
          ok: false,
          language: info.language,
          previewMode: 'console',
          errorMessages: cppErrors,
          terminalLines: [cmdBanner, ...cppErrors.map((e) => `  ✖ ${e.message}`)],
        };
      }

      out.push('[Process exited with return code 0]');
      return {
        ok: true,
        language: info.language,
        previewMode: 'console',
        errorMessages: [],
        terminalLines: out,
      };
    }

    return {
      ok: true,
      language: info.language,
      previewMode: 'console',
      errorMessages: [],
      terminalLines: [
        `$ run ${file.name}`,
        `[${info.language}] Checked ${file.content.split('\n').length} line(s) cleanly.`,
      ],
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unexpected execution failure';
    return {
      ok: false,
      language: 'Code Runner',
      previewMode: 'console',
      errorMessages: [{ line: 1, message: errMsg }],
      terminalLines: [`Runner Error: ${errMsg}`],
    };
  }
}

/**
 * Generates synchronized real-time code (Element Code + FireScript + Component/FSH Markup)
 * for any single object on an App Maker or Quiz Maker page.
 */
export function generateSingleElementCodeBlock(
  obj: GameObject,
  orientation: 'portrait' | 'landscape' = 'portrait'
): {
  summaryLine: string;
  fireScriptBlock: string;
  componentMarkup: string;
} {
  const layout = obj.hudLayout?.[orientation] || {
    placed: true,
    xPct: 50,
    yPct: 50,
    sizePx: 180,
    opacity: 1,
    rotation: 0,
  };
  const label = obj.textContent || obj.hudLayout?.label || obj.name;
  const navLine = obj.targetPageName ? `\n  shift page = "${obj.targetPageName}"` : '';
  const navAttr = obj.targetPageName ? ` onClick={() => navigateToPage("${obj.targetPageName}")}` : '';

  switch (obj.type) {
    case 'app_video_player': {
      const m = obj.mediaConfig;
      const src = m?.sourceUrl || m?.fileName || 'clip.mp4';
      return {
        summaryLine: `[Video Player] "${obj.name}" at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px) · src="${src}"${obj.targetPageName ? ` → Page "${obj.targetPageName}"` : ''}`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Video Player: ${obj.name}\nvideoEl = page.getElementById("${obj.name}")\nvideoEl.innerFSH = "[video ${src} /]"\nvideoEl.addEventListener("click", () => {${navLine || `\n  Show on screen = "Playing ${obj.name}"`}\n})`,
        componentMarkup: `[video ${src} /]\n<VideoPlayer id="${obj.name}" title="${m?.title || label}" src="${src}" x="${layout.xPct}%" y="${layout.yPct}%" width={${layout.sizePx}}${navAttr} />`,
      };
    }

    case 'app_music_player': {
      const m = obj.mediaConfig;
      const src = m?.sourceUrl || m?.fileName || 'song.mp3';
      return {
        summaryLine: `[Music Player] "${obj.name}" at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px) · track="${m?.title || label}"${obj.targetPageName ? ` → Page "${obj.targetPageName}"` : ''}`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Music Player: ${obj.name}\nmusicEl = page.getElementById("${obj.name}")\nmusicEl.innerFSH = "[audio ${src} /]"\nmusicEl.textContent = "${m?.title || label}"\nmusicEl.addEventListener("click", () => {${navLine || `\n  Show on screen = "Playing ${m?.title || label}"`}\n})`,
        componentMarkup: `[audio ${src} /]\n<MusicPlayer id="${obj.name}" trackTitle="${m?.title || label}" src="${src}" x="${layout.xPct}%" y="${layout.yPct}%" width={${layout.sizePx}}${navAttr} />`,
      };
    }

    case 'app_navbar': {
      const items = obj.navItems || [];
      const fshLinks = items
        .map((it) => `(link ${it.targetPageName || 'Main'}) ${it.label} (/link)`)
        .join(' ');
      return {
        summaryLine: `[Navbar] "${obj.name}" at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px) · ${items.length} links`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Top/Flow Navbar: ${obj.name}\nnavEl = page.getElementById("${obj.name}")\nnavEl.innerFSH = "(nav) ${fshLinks} (/nav)"`,
        componentMarkup: `(nav) ${fshLinks} (/nav)`,
      };
    }

    case 'app_down_navbar': {
      const items = obj.navItems || [];
      const fshLinks = items
        .map((it) => `(link ${it.targetPageName || 'Main'}) ${it.label} (/link)`)
        .join(' ');
      return {
        summaryLine: `[Down Navbar] "${obj.name}" at Bottom (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px) · ${items.length} tabs`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Down Navbar (Bottom): ${obj.name}\ndownNav = page.getElementById("${obj.name}")\ndownNav.innerFSH = "(footer) ${fshLinks} (/footer)"\ndownNav.design.dock = "bottom"`,
        componentMarkup: `(footer) ${fshLinks} (/footer)`,
      };
    }

    case 'app_scrolling_page': {
      const cfg = obj.scrollPageConfig;
      const items = cfg?.items || [];
      const childrenFsh = items
        .map((it) => `  (item) ${it.title}${it.targetPageName ? ` → ${it.targetPageName}` : ''} (/item)`)
        .join('\n');
      return {
        summaryLine: `[Middle Scrolling Page] "${obj.name}" at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px, H:${cfg?.heightPx || 220}px) · ${items.length} scrollable items`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Middle Scrolling Page: ${obj.name}\nscrollArea = page.getElementById("${obj.name}")\nscrollArea.design.overflowY = "scroll"\nitemsCount = ${items.length}`,
        componentMarkup: `(box ${obj.name})\n  (h3) ${cfg?.headerTitle || label} (/h3)\n  (list)\n${childrenFsh}\n  (/list)\n(/box)`,
      };
    }

    case 'app_image': {
      return {
        summaryLine: `[Photo / Image] "${obj.name}" at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px)${obj.targetPageName ? ` → Connected to Page "${obj.targetPageName}"` : ''}`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Photo: ${obj.name}\nphotoEl = page.getElementById("${obj.name}")\nphotoEl.innerFSH = "[img ${obj.name}.png /]"\nphotoEl.addEventListener("click", () => {${navLine || `\n  Show on screen = "${obj.name} tapped"`}\n})`,
        componentMarkup: `[img ${obj.name}.png /]`,
      };
    }

    case 'app_text': {
      const openFileLine = obj.openFileName ? `\n  file = "${obj.openFileName}"` : '';
      return {
        summaryLine: `[Text] "${obj.name}" ("${label}") at (X:${layout.xPct}%, Y:${layout.yPct}%)${obj.targetPageName ? ` → Connected to Page "${obj.targetPageName}"` : ''}${obj.openFileName ? ` · file="${obj.openFileName}"` : ''}`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Text Element: ${obj.name}\ntextEl = page.getElementById("${obj.name}")\ntextEl.textContent = "${label}"\ntextEl.design.color = "${obj.textColor || '#F8FAFC'}"\ntextEl.addEventListener("click", () => {${openFileLine}${navLine || `\n  Show on screen = "${label}"`}\n})`,
        componentMarkup: `(p) ${label} (/p)`,
      };
    }

    case 'app_upload_audio':
    case 'app_upload_video':
    case 'app_upload_photo': {
      const kind =
        obj.type === 'app_upload_audio'
          ? 'Audio'
          : obj.type === 'app_upload_video'
          ? 'Video'
          : 'Photo';
      const acceptExt =
        obj.type === 'app_upload_audio'
          ? '.mp3,.wav'
          : obj.type === 'app_upload_video'
          ? '.mp4,.webm'
          : '.png,.jpg';
      return {
        summaryLine: `[${kind} Upload Button] "${obj.name}" ("${label}") at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px) · Open File → Select ${kind}`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# ${kind} Upload Button: ${obj.name}\nuploadBtn = page.getElementById("${obj.name}")\nuploadBtn.textContent = "${label}"\nuploadBtn.addEventListener("click", () => {\n  file = "select_${kind.toLowerCase()}(${acceptExt})"\n  Show on screen = "Open File → Select ${kind}"\n})`,
        componentMarkup: `button ${label} (Upload ${kind}) button / button`,
      };
    }

    case 'app_notification_btn': {
      return {
        summaryLine: `[Notification Button] "${obj.name}" ("${label}") at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px)`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Notification Button: ${obj.name}\nnotifBtn = page.getElementById("${obj.name}")\nnotifBtn.textContent = "${label}"\nnotifBtn.addEventListener("click", () => {\n  Show on screen = "🔔 Notification: New update available!"\n})`,
        componentMarkup: `button 🔔 ${label} button / button`,
      };
    }

    case 'app_exit_btn': {
      return {
        summaryLine: `[Exit Button] "${obj.name}" ("${label}") at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px)`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Exit Button: ${obj.name}\nexitBtn = page.getElementById("${obj.name}")\nexitBtn.textContent = "${label}"\nexitBtn.addEventListener("click", () => {${navLine || `\n  Show on screen = "Exiting current screen..."`}\n})`,
        componentMarkup: `button ✖ ${label} button / button`,
      };
    }

    case 'app_fullscreen_btn': {
      const targetLabel = obj.connectedTargetName || obj.connectedTargetId || 'Screen';
      return {
        summaryLine: `[Fullscreen / Zoom Button] "${obj.name}" ("${label}") at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px) → Connected to "${targetLabel}"`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# Fullscreen / Zoom Button: ${obj.name}\nfsBtn = page.getElementById("${obj.name}")\ntargetEl = page.getElementById("${targetLabel}")\nfsBtn.addEventListener("click", () => {\n  targetEl.design.fullscreen = "true"\n  Show on screen = "Fullscreen Zoom: ${targetLabel}"\n})`,
        componentMarkup: `button ⛶ ${label} (Zoom ${targetLabel}) button / button`,
      };
    }

    default: {
      const openFileLine = obj.openFileName ? `\n  file = "${obj.openFileName}"` : '';
      return {
        summaryLine: `[${getFriendlyElementTypeLabel(obj.type)}] "${obj.name}" ("${label}") at (X:${layout.xPct}%, Y:${layout.yPct}%, W:${layout.sizePx}px)${obj.targetPageName ? ` → Connected to Page "${obj.targetPageName}"` : ''}${obj.openFileName ? ` · file="${obj.openFileName}"` : ''}`,
        fireScriptBlock:
          obj.fireScript?.trim() ||
          `# ${getFriendlyElementTypeLabel(obj.type)}: ${obj.name}\nbtnEl = page.getElementById("${obj.name}")\nbtnEl.textContent = "${label}"\nbtnEl.design.background = "${obj.material.color || '#2563EB'}"\nbtnEl.addEventListener("click", () => {${openFileLine}${navLine || `\n  Show on screen = "${label} Pressed"`}\n})`,
        componentMarkup: `button ${label} button / button`,
      };
    }
  }
}

export function executeFireScript(rawCode: string): {
  logs: string[];
  errors: string[];
  output: string[];
} {
  const result = validateStrictFireScriptFile(rawCode);
  const errors = result.issues.map((iss) => `Line ${iss.line}: ${iss.message}`);
  const logs =
    result.simulatedOutput.length > 0
      ? result.simulatedOutput
      : errors.length === 0
      ? ['✓ FireScript (.fs) executed cleanly with 0 errors.']
      : [];
  return {
    logs,
    errors,
    output: errors.length > 0 ? errors : logs,
  };
}

/**
 * Generates the complete Real-Time Page Code view (Summary + .fa Unified + .fs FireScript + .fsh FlameFire HTML + .fsc CSS)
 * for the adjacent [Pages] | [Code] tab in App Maker & Quiz Maker.
 */
export function generateRealTimePageCode(
  scene: GameScene,
  allScenes: GameScene[] = [scene],
  orientation: 'portrait' | 'landscape' = 'portrait'
): {
  elementBlocks: Array<{
    objectId: string;
    name: string;
    type: ObjectType;
    typeLabel: string;
    targetPageName?: string;
    summaryLine: string;
    fireScriptBlock: string;
    componentMarkup: string;
  }>;
  fullFireScriptCode: string;
  fullComponentCode: string;
  faCode: string;
  fsCode: string;
  fshCode: string;
  fscCode: string;
  elementSnippets: Record<string, string>;
} {
  const elementSnippets: Record<string, string> = {};
  const elementBlocks = scene.objects.map((obj) => {
    const gen = generateSingleElementCodeBlock(obj, orientation);
    elementSnippets[obj.id] = gen.fireScriptBlock;
    return {
      objectId: obj.id,
      name: obj.name,
      type: obj.type,
      typeLabel: getFriendlyElementTypeLabel(obj.type),
      targetPageName: obj.targetPageName,
      ...gen,
    };
  });

  const quizCount = scene.quizData?.questions.length || 0;
  const pageNamesList = allScenes.map((s) => s.name).join(', ');

  const fullFireScriptCode = [
    `# =========================================================`,
    `# REAL-TIME FIRESCRIPT (.fs) — Page: ${scene.name}`,
    `# Project Pages (${allScenes.length}): [${pageNamesList}]`,
    `# Added Elements (${scene.objects.length})${scene.type === 'quiz_game' ? ` · Quiz Questions (${quizCount})` : ''}`,
    `# =========================================================`,
    ``,
    `currentPage = "${scene.name}"`,
    `orientation = "${orientation}"`,
    `elementsCount = ${scene.objects.length}`,
    `ans.elementsCount.value`,
    ``,
    ...elementBlocks.map((b) => `${b.fireScriptBlock}\n`),
  ].join('\n');

  const fullComponentCode = [
    `# Real-Time Generated FSH (.fsh — FlameFire Script HTML) — Page: ${scene.name}`,
    `(page ${scene.name.replace(/[^a-zA-Z0-9_]/g, '_')})`,
    `  (header) (h2) ${scene.name} (/h2) (/header)`,
    `  (main)`,
    ...(elementBlocks.length > 0
      ? elementBlocks.map((b) =>
          b.componentMarkup
            .split('\n')
            .map((l) => `    ${l}`)
            .join('\n')
        )
      : [`    (p) No elements added yet — use the + Add bar above to add Buttons, Video/Music Players, Navbars, or Scrolling Pages (/p)`]),
    `  (/main)`,
    `(/page)`,
  ].join('\n');

  const fscCode = [
    `# Real-Time FireScript CSS (.fsc — uses "=" and "," only) — Page: ${scene.name}`,
    `page {`,
    `  bg = #0f172a,`,
    `  color = #f8fafc,`,
    `  space = 16px`,
    `}`,
    ...scene.objects.map((obj) => {
      const layout = obj.hudLayout?.[orientation];
      return [
        `#${obj.name.replace(/[^a-zA-Z0-9_]/g, '_')} {`,
        `  bg = ${obj.material?.color || '#2563eb'},`,
        `  color = ${obj.textColor || '#ffffff'},`,
        `  size = ${layout?.sizePx || 88}px,`,
        `  border - radius = 12px`,
        `}`,
      ].join('\n');
    }),
  ].join('\n\n');

  const faCode = [
    `# Unified .fa File (All-in-One: FSC + FSH + FS) — Page: ${scene.name}`,
    `(FSC)`,
    ...fscCode.split('\n').map((l) => `  ${l}`),
    `(/FSC)`,
    ``,
    `(FSH)`,
    ...fullComponentCode.split('\n').map((l) => `  ${l}`),
    `(/FSH)`,
    ``,
    `(FS)`,
    ...fullFireScriptCode.split('\n').map((l) => `  ${l}`),
    `(/FS)`,
  ].join('\n');

  return {
    elementBlocks,
    fullFireScriptCode,
    fullComponentCode,
    faCode,
    fsCode: fullFireScriptCode,
    fshCode: fullComponentCode,
    fscCode,
    elementSnippets,
  };
}
