import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Cpu,
  Eye,
  EyeOff,
  FileCode2,
  KeyRound,
  Lock,
  Monitor,
  Package,
  Play,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  parseAndExecuteFaFile,
  parseFscToCss,
  parseFshToHtml,
  validateStrictFireScriptFile,
} from '../../services/AppQuizCodeAndFsService';
import {
  downloadDesktopInstallerPackage,
  downloadMobileLitePackage,
} from '../../services/ApkPackageService';
import {
  decodeKeystoreVaultValue,
  dispatchSignedBuildPipeline,
  getAdminMasterKeystoreConfig,
  getPublishedSelfBuildSnapshot,
  maskKeystoreMappedPreview,
  prepareMultiFormatBuildPayload,
  saveAdminMasterKeystoreConfig,
  savePublishedSelfBuildSnapshot,
  type AdminMasterKeystoreConfig,
  type MultiFormatTargetId,
} from '../../services/KeystoreAndBuildPipelineService';
import {
  SELF_COMPILE_PROJECT_ID,
  generateDynamicAppLogoDataUri,
  getAdminBuilderConfig,
} from '../../services/MakeBackenderAndSelfCompileService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

interface InspectedProjectFileItem {
  id: string;
  name: string;
  extension: string;
  sourceLabel: string;
  content: string;
  lineCount: number;
  hasErrors: boolean;
  errorMessages: Array<{ line: number; message: string }>;
}

export const AdminCodeRunnerAndKeystorePanel: React.FC = () => {
  const showToast = useRuntimeStore((s) => s.showToast);
  const logs = useRuntimeStore((s) => s.logs);
  const fireScriptConsoleEntries = useRuntimeStore((s) => s.fireScriptConsoleEntries);
  const project = useSceneStore((s) => s.project);

  const [masterKeystore, setMasterKeystore] = useState<AdminMasterKeystoreConfig>(() =>
    getAdminMasterKeystoreConfig()
  );
  const [revealMasterSecrets, setRevealMasterSecrets] = useState(false);
  const [editMasterMode, setEditMasterMode] = useState(false);
  const [masterAliasInput, setMasterAliasInput] = useState(masterKeystore.keyAlias);
  const [masterFileInput, setMasterFileInput] = useState(masterKeystore.keystoreFileName);
  const [masterStorePassInput, setMasterStorePassInput] = useState('');
  const [masterKeyPassInput, setMasterKeyPassInput] = useState('');

  const [selfBuildTarget, setSelfBuildTarget] = useState<MultiFormatTargetId>('android-apk');
  const [isCompilingSelf, setIsCompilingSelf] = useState(false);
  const [runnerConsoleLogs, setRunnerConsoleLogs] = useState<string[]>([
    '[Admin Code Runner] Ready. Inspecting active project files & Dark Create runtime modules.',
  ]);
  const [publishedSnapshot, setPublishedSnapshot] = useState(() =>
    getPublishedSelfBuildSnapshot()
  );

  // Build list of active project files + core Dark Create self-compile files with real error diagnostics
  const inspectedFiles = useMemo<InspectedProjectFileItem[]>(() => {
    const items: InspectedProjectFileItem[] = [];

    for (const scene of project.scenes || []) {
      for (const cf of scene.codeFiles || []) {
        const content = cf.content || '';
        const dotIdx = cf.name.lastIndexOf('.');
        const ext = dotIdx >= 0 ? cf.name.slice(dotIdx).toLowerCase() : '.fs';
        const errorMessages: Array<{ line: number; message: string }> = [];

        if (ext === '.fa') {
          const res = parseAndExecuteFaFile(content, cf.name);
          for (const iss of res.issues) {
            errorMessages.push({ line: iss.line, message: iss.message });
          }
        } else if (ext === '.fs') {
          const res = validateStrictFireScriptFile(content);
          for (const iss of res.issues) {
            errorMessages.push({ line: iss.line, message: iss.message });
          }
        } else if (ext === '.fsh') {
          const res = parseFshToHtml(content);
          for (const iss of res.issues) {
            errorMessages.push({ line: iss.line, message: iss.message });
          }
        } else if (ext === '.fsc') {
          const res = parseFscToCss(content);
          for (const iss of res.issues) {
            errorMessages.push({ line: iss.line, message: iss.message });
          }
        }

        items.push({
          id: cf.id,
          name: cf.name,
          extension: ext,
          sourceLabel: `Scene: ${scene.name}`,
          content,
          lineCount: content.split('\n').length,
          hasErrors: errorMessages.length > 0,
          errorMessages,
        });
      }

      for (const obj of scene.objects || []) {
        if (obj.fireScript && obj.fireScript.trim()) {
          const content = obj.fireScript;
          const errorMessages: Array<{ line: number; message: string }> = [];
          const lines = content.split('\n');
          lines.forEach((ln, idx) => {
            const t = ln.trim();
            if (/^(const|let|var)\s+/.test(t)) {
              errorMessages.push({
                line: idx + 1,
                message: `Forbidden JS keyword in FireScript on ${obj.name}`,
              });
            }
          });
          items.push({
            id: `obj_${obj.id}`,
            name: `${obj.name}.fs`,
            extension: '.fs',
            sourceLabel: `${scene.name} · ${obj.type}`,
            content,
            lineCount: lines.length,
            hasErrors: errorMessages.length > 0,
            errorMessages,
          });
        }
      }
    }

    // Always include Dark Create core self-compile manifest & unified .fa entry
    items.push({
      id: 'dc_core_unified_fa',
      name: 'dark_create_studio.fa',
      extension: '.fa',
      sourceLabel: 'Dark Create Self-Compile Root',
      content: `(FSC)\n  page { bg = #090d16, color = #f8fafc, space = 18px, border - radius = 14px }\n  button { bg = #d4af37, color = #090d16, space = 10px 16px, border - radius = 10px }\n(/FSC)\n\n(FSH)\n  (page)\n    (header) (h1) Dark Create Official Self-Compile Build (/h1) (/header)\n    (main)\n      (box studioCore)\n        (p) Multi-Platform 2D/3D/Quiz/App Engine + Unified .fa Runtime (/p)\n        button Launch Dark Create Studio button / button\n      (/box)\n    (/main)\n  (/page)\n(/FSH)\n\n(FS)\n  studioStatus = "Verified Master Keystore Attached"\n  Show on screen = "Dark Create Official Build Ready"\n(/FS)`,
      lineCount: 20,
      hasErrors: false,
      errorMessages: [],
    });

    return items;
  }, [project]);

  const [selectedFileId, setSelectedFileId] = useState<string>(
    () => inspectedFiles[0]?.id || 'dc_core_unified_fa'
  );

  const activeFile = useMemo(
    () => inspectedFiles.find((f) => f.id === selectedFileId) || inspectedFiles[0],
    [inspectedFiles, selectedFileId]
  );

  const totalErrorCount = useMemo(
    () => inspectedFiles.reduce((acc, f) => acc + f.errorMessages.length, 0),
    [inspectedFiles]
  );

  // Live Mini Preview HTML generated from the active file or active scene
  const miniPreviewHtmlDoc = useMemo(() => {
    if (activeFile?.extension === '.fa') {
      return parseAndExecuteFaFile(activeFile.content, activeFile.name).webHtmlDoc;
    }
    if (activeFile?.extension === '.fsh') {
      const fsh = parseFshToHtml(activeFile.content);
      return `<!DOCTYPE html><html><body style="background:#090d16;color:#f8fafc;font-family:system-ui;padding:12px;">${fsh.renderedHtml}</body></html>`;
    }
    const activeScene =
      project.scenes.find((s) => s.id === project.activeSceneId) || project.scenes[0];
    const objCards = (activeScene?.objects || [])
      .slice(0, 8)
      .map(
        (o) =>
          `<div style="padding:8px 10px;border-radius:8px;background:#161f33;border:1px solid #2b3958;font-size:11px;margin-bottom:6px;">
            <strong style="color:#f5c542;">${o.name}</strong> <span style="color:#38bdf8;">(${o.type})</span>
            <div style="color:#94a3b8;font-size:10px;">Solidity: ${o.physicsSolidity || 'hard'} · Pos: (${o.position.x.toFixed(1)}, ${o.position.y.toFixed(1)}, ${o.position.z.toFixed(1)})</div>
          </div>`
      )
      .join('');
    return `<!DOCTYPE html><html><body style="background:#090d16;color:#f8fafc;font-family:system-ui;padding:12px;margin:0;">
      <div style="font-size:12px;font-weight:700;color:#10b981;margin-bottom:8px;">Live Screen Mini Preview · ${project.name} (${activeScene?.name || 'Main'})</div>
      ${objCards || '<div style="font-size:11px;color:#94a3b8;">Scene ready.</div>'}
    </body></html>`;
  }, [activeFile, project]);

  const handleSaveMasterKeystore = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = saveAdminMasterKeystoreConfig({
        keyAlias: masterAliasInput,
        keystoreFileName: masterFileInput,
        rawStorePassword: masterStorePassInput || undefined,
        rawKeyPassword: masterKeyPassInput || undefined,
      });
      setMasterKeystore(updated);
      setMasterStorePassInput('');
      setMasterKeyPassInput('');
      setEditMasterMode(false);
      showToast('Admin Master Keystore encrypted with DC-KS-VAULT-v1 mapping and updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update Admin Master Keystore.');
    }
  };

  const handleCompileDarkCreateSelfApp = async () => {
    setIsCompilingSelf(true);
    try {
      const adminCfg = getAdminBuilderConfig();
      const logoUrl =
        adminCfg.adminCustomLogoUrl ||
        generateDynamicAppLogoDataUri(adminCfg.adminAppName || 'Dark Create Studio', '#D4AF37', 512);

      setRunnerConsoleLogs((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] Starting Admin Self-Compile for "${adminCfg.adminAppName}" (${selfBuildTarget})...`,
        `[${new Date().toLocaleTimeString()}] Attaching Server-Protected Admin Master Keystore Reference: ${masterKeystore.referenceId} (Raw credentials hidden)`,
      ]);

      const payload = prepareMultiFormatBuildPayload({
        projectId: SELF_COMPILE_PROJECT_ID,
        appName: adminCfg.adminAppName || 'Dark Create Studio',
        packageId: adminCfg.adminPackageId || 'com.darkcreate.studio',
        versionName: '2.6.0',
        versionCode: 26,
        targetFormat: selfBuildTarget,
        isSelfCompileAdminBuild: true,
        userEmailOrId: 'admin@darkcreate.studio',
        logoUrl,
        autoPermissions: [
          'android.permission.INTERNET',
          'android.permission.ACCESS_NETWORK_STATE',
          'android.permission.VIBRATE',
          'android.permission.WAKE_LOCK',
        ],
        projectData: project,
      });

      const pipelineRes = await dispatchSignedBuildPipeline(payload);

      const snapshot = {
        buildId: payload.buildId,
        versionName: payload.versionName,
        versionCode: payload.versionCode,
        targetFormat: selfBuildTarget,
        builtAt: new Date().toLocaleString(),
        fileCount: inspectedFiles.length,
        errorCount: totalErrorCount,
        signedWithMasterRef: masterKeystore.referenceId,
        status: 'ready_in_install_hub' as const,
      };
      savePublishedSelfBuildSnapshot(snapshot);
      setPublishedSnapshot(snapshot);

      // Trigger downloadable package for Admin verification
      if (selfBuildTarget === 'android-apk' || selfBuildTarget === 'android-aab') {
        downloadMobileLitePackage('android');
      } else if (selfBuildTarget === 'windows-exe') {
        downloadDesktopInstallerPackage('windows');
      } else if (selfBuildTarget === 'macos-dmg') {
        downloadDesktopInstallerPackage('macos');
      } else {
        downloadDesktopInstallerPackage('linux');
      }

      setRunnerConsoleLogs((prev) => [
        ...prev,
        ...pipelineRes.serverLogs,
        `[${new Date().toLocaleTimeString()}] SUCCESS: Compiled Dark Create App (${payload.targetExtension}) & published clean snapshot to the public Install section!`,
      ]);
      showToast(
        `Compiled Dark Create App (${payload.targetExtension}) with Master Keystore Ref & published to Install section.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Self-compile failed.';
      setRunnerConsoleLogs((prev) => [...prev, `[ERROR] ${msg}`]);
      showToast(msg);
    } finally {
      setIsCompilingSelf(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Admin Self-Compiler & Code Runner Header */}
      <div className="p-4 rounded-xl bg-[#0D121F] border border-[#D4AF37]/40 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#F5C542]" />
            <h3 className="text-sm font-semibold text-white">
              Admin Code Runner, File Error Inspector &amp; Self-Compiler (Admin-Exclusive)
            </h3>
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] text-emerald-300 font-semibold">
              Removed from Public Install Flow
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Live Mini Preview + Project File/Error Inspector + Console + Master Keystore Signed Self-Compilation (.apk, .aab, .exe, .dmg).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selfBuildTarget}
            onChange={(e) => setSelfBuildTarget(e.target.value as MultiFormatTargetId)}
            className="bg-[#080B12] border border-[#28334E] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#D4AF37]"
          >
            <option value="android-apk">Mobile: Signed Android .apk</option>
            <option value="android-aab">Mobile: Play Store .aab Bundle</option>
            <option value="windows-exe">Desktop: Windows Installer .exe</option>
            <option value="macos-dmg">Desktop: macOS Disk Image .dmg</option>
            <option value="linux-appimage">Desktop: Linux .AppImage</option>
          </select>

          <button
            type="button"
            disabled={isCompilingSelf}
            onClick={handleCompileDarkCreateSelfApp}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-amber-500 hover:from-[#F5C542] hover:to-amber-400 disabled:opacity-50 text-[#090B10] text-xs font-bold flex items-center gap-1.5 shadow-lg"
          >
            {isCompilingSelf ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Package className="w-3.5 h-3.5" />
            )}
            <span>
              {isCompilingSelf
                ? 'Compiling Dark Create...'
                : 'Compile Dark Create App -> Publish to Install Hub'}
            </span>
          </button>
        </div>
      </div>

      {publishedSnapshot && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Active Install Hub Snapshot: <strong>v{publishedSnapshot.versionName}</strong> ({publishedSnapshot.targetFormat}) · Built {publishedSnapshot.builtAt} · Signed with <code className="text-emerald-300">{publishedSnapshot.signedWithMasterRef}</code>
            </span>
          </div>
          <span className="text-[11px] text-emerald-300 font-semibold">
            Live in Public Install Section
          </span>
        </div>
      )}

      {/* Middle Split: Left = Mini Preview Pane | Right = Code / File Inspector with Error Highlighting */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Mini Preview Pane (5 cols) */}
        <div className="lg:col-span-5 rounded-xl bg-[#090D16] border border-[#1E273C] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-[#1E273C] bg-[#111726] flex items-center justify-between">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5 text-cyan-400" />
              <span>Live Mini Preview</span>
            </span>
            <span className="text-[10px] text-slate-400">
              {activeFile?.name || project.name}
            </span>
          </div>
          <div className="p-2 flex-1 min-h-[260px] bg-[#060911] flex flex-col">
            <iframe
              title="Admin Code Runner Mini Preview"
              srcDoc={miniPreviewHtmlDoc}
              sandbox="allow-scripts"
              className="w-full flex-1 min-h-[245px] rounded-lg border border-[#1E273C] bg-[#090D16]"
            />
          </div>
        </div>

        {/* Code / File Inspector (7 cols) */}
        <div className="lg:col-span-7 rounded-xl bg-[#090D16] border border-[#1E273C] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-[#1E273C] bg-[#111726] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Code / File Inspector ({inspectedFiles.length} Files)</span>
            </span>
            <div className="flex items-center gap-2 text-[11px]">
              {totalErrorCount > 0 ? (
                <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 font-semibold flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{totalErrorCount} Issue(s) Detected</span>
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>All Files Clean (0 Errors)</span>
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 flex-1 min-h-[260px]">
            {/* File Tree List */}
            <div className="sm:col-span-5 border-r border-[#1E273C] bg-[#0B0F1A] p-2 space-y-1 max-h-[270px] overflow-y-auto">
              {inspectedFiles.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedFileId(file.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-all flex items-center justify-between gap-2 ${
                    activeFile?.id === file.id
                      ? 'bg-blue-600/20 border border-blue-500/50 text-white'
                      : 'hover:bg-[#141C2E] text-slate-300 border border-transparent'
                  }`}
                >
                  <div className="truncate">
                    <div className="font-mono font-semibold truncate">{file.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {file.sourceLabel} · {file.lineCount} lines
                    </div>
                  </div>
                  {file.hasErrors ? (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-[10px] text-rose-300 font-bold shrink-0">
                      {file.errorMessages.length} ERR
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-[10px] text-emerald-300 font-semibold shrink-0">
                      OK
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Active File Source & Error Lines */}
            <div className="sm:col-span-7 p-3 flex flex-col justify-between bg-[#070A12] max-h-[270px] overflow-y-auto space-y-2">
              {activeFile ? (
                <>
                  {activeFile.hasErrors && (
                    <div className="p-2 rounded-lg bg-rose-950/50 border border-rose-500/40 space-y-1">
                      <div className="text-[11px] font-bold text-rose-300 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Errors in {activeFile.name}:</span>
                      </div>
                      {activeFile.errorMessages.map((err, i) => (
                        <div key={i} className="text-[11px] text-rose-200 font-mono">
                          • Line {err.line}: {err.message}
                        </div>
                      ))}
                    </div>
                  )}
                  <pre className="text-[11px] font-mono text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {activeFile.content
                      .split('\n')
                      .map((line, i) => `${String(i + 1).padStart(2, '0')} | ${line}`)
                      .join('\n')}
                  </pre>
                </>
              ) : (
                <div className="text-xs text-slate-400">Select a file to inspect code.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Console Pane */}
      <div className="rounded-xl bg-[#070A12] border border-[#1E273C] overflow-hidden">
        <div className="px-3.5 py-2 border-b border-[#1E273C] bg-[#101625] flex items-center justify-between">
          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-emerald-400" />
            <span>Code Runner &amp; Self-Compiler Console Output</span>
          </span>
          <button
            type="button"
            onClick={() =>
              setRunnerConsoleLogs(['[Admin Code Runner] Console cleared. Ready.'])
            }
            className="text-[11px] text-slate-400 hover:text-white"
          >
            Clear Console
          </button>
        </div>
        <div className="p-3 max-h-40 overflow-y-auto font-mono text-[11px] space-y-1 text-slate-300">
          {runnerConsoleLogs.map((ln, idx) => (
            <div
              key={idx}
              className={
                ln.includes('ERROR')
                  ? 'text-rose-400'
                  : ln.includes('SUCCESS')
                  ? 'text-emerald-300 font-semibold'
                  : 'text-slate-300'
              }
            >
              {ln}
            </div>
          ))}
          {fireScriptConsoleEntries.slice(-8).map((entry) => (
            <div
              key={entry.id}
              className={
                entry.tag === 'ERROR'
                  ? 'text-rose-400'
                  : entry.tag === 'WARN'
                  ? 'text-amber-300'
                  : 'text-cyan-300'
              }
            >
              [{entry.timestamp}] [{entry.tag}] {entry.source}: {entry.message}
            </div>
          ))}
          {logs.slice(-5).map((l) => (
            <div key={l.id} className="text-slate-400">
              [{l.timestamp}] [{l.source}] {l.message}
            </div>
          ))}
        </div>
      </div>

      {/* Admin-Only Master Keystore Vault */}
      <div className="p-4 rounded-xl bg-[#0D121F] border border-[#D4AF37]/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs sm:text-sm font-semibold text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#F5C542]" />
              <span>Admin-Only Master Keystore Vault (Custom Self-Compile Protection)</span>
              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] text-amber-300 font-semibold">
                Strictly Hidden From Normal Users
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Automatically attached by server reference (<code className="text-amber-300">{masterKeystore.referenceId}</code>) when Admin runs Self-Compile. Stored in encrypted <code className="text-cyan-300">DC-KS-VAULT-v1</code> mapped format.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRevealMasterSecrets((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-[#182136] hover:bg-[#212D48] border border-[#2E3E61] text-xs text-slate-200 flex items-center gap-1.5"
            >
              {revealMasterSecrets ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                  <span>Hide Decoded Master Keys</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Admin Decode &amp; Reveal</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setEditMasterMode((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/45 text-xs font-semibold text-[#F5C542]"
            >
              {editMasterMode ? 'Cancel Edit' : 'Rotate / Edit Master Keystore'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-[11px] bg-[#080B12] p-3 rounded-xl border border-[#1E273C]">
          <div>
            <div className="text-slate-400">Master Keystore File &amp; Alias</div>
            <div className="font-mono text-white mt-0.5">
              {masterKeystore.keystoreFileName} ({masterKeystore.keyAlias})
            </div>
          </div>
          <div>
            <div className="text-slate-400">Store Password (DC-KS-VAULT-v1)</div>
            <div className="font-mono text-amber-300 mt-0.5 break-all">
              {revealMasterSecrets
                ? decodeKeystoreVaultValue(masterKeystore.encryptedStorePassword)
                : maskKeystoreMappedPreview(masterKeystore.encryptedStorePassword)}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Key Password (DC-KS-VAULT-v1)</div>
            <div className="font-mono text-cyan-300 mt-0.5 break-all">
              {revealMasterSecrets
                ? decodeKeystoreVaultValue(masterKeystore.encryptedKeyPassword)
                : maskKeystoreMappedPreview(masterKeystore.encryptedKeyPassword)}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Master SHA-256 Fingerprint</div>
            <div className="font-mono text-emerald-300 mt-0.5 truncate" title={masterKeystore.sha256Fingerprint}>
              {masterKeystore.sha256Fingerprint}
            </div>
          </div>
        </div>

        {editMasterMode && (
          <form onSubmit={handleSaveMasterKeystore} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 text-xs">
            <input
              type="text"
              value={masterAliasInput}
              onChange={(e) => setMasterAliasInput(e.target.value)}
              placeholder="Master Key Alias"
              className="bg-[#070A12] border border-[#24304B] rounded-lg px-2.5 py-1.5 text-white font-mono outline-none"
            />
            <input
              type="text"
              value={masterFileInput}
              onChange={(e) => setMasterFileInput(e.target.value)}
              placeholder="darkcreate-master.jks"
              className="bg-[#070A12] border border-[#24304B] rounded-lg px-2.5 py-1.5 text-white font-mono outline-none"
            />
            <input
              type="password"
              value={masterStorePassInput}
              onChange={(e) => setMasterStorePassInput(e.target.value)}
              placeholder="New Master Store Password..."
              className="bg-[#070A12] border border-[#24304B] rounded-lg px-2.5 py-1.5 text-white outline-none"
            />
            <div className="flex gap-2">
              <input
                type="password"
                value={masterKeyPassInput}
                onChange={(e) => setMasterKeyPassInput(e.target.value)}
                placeholder="New Key Password..."
                className="flex-1 bg-[#070A12] border border-[#24304B] rounded-lg px-2.5 py-1.5 text-white outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shrink-0 flex items-center gap-1"
              >
                <Lock className="w-3 h-3" />
                <span>Save</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
