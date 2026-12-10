import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  HardDrive,
  Laptop,
  ShieldCheck,
  Smartphone,
  Terminal,
  Thermometer,
  X,
} from 'lucide-react';
import {
  downloadDesktopInstallerPackage,
  downloadMobileLitePackage,
} from '../../services/ApkPackageService';
import { getPublishedSelfBuildSnapshot } from '../../services/KeystoreAndBuildPipelineService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const InstallSoftwareModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isInstallHubOpen);
  const setInstallHubOpen = useRuntimeStore((s) => s.setInstallHubOpen);
  const editionMode = useRuntimeStore((s) => s.editionMode);
  const setEditionMode = useRuntimeStore((s) => s.setEditionMode);
  const thermalMetrics = useRuntimeStore((s) => s.thermalMetrics);
  const showToast = useRuntimeStore((s) => s.showToast);

  const updateEngineSettings = useSceneStore((s) => s.updateEngineSettings);

  const publishedSnapshot = useMemo(() => getPublishedSelfBuildSnapshot(), [isOpen]);

  if (!isOpen) return null;

  const handleDownloadDesktop = (platform: 'windows' | 'macos' | 'linux') => {
    try {
      const file = downloadDesktopInstallerPackage(platform);
      usePlatformStore.getState().recordAcquisitionDownload('on_download', platform);
      showToast(`Downloaded ${file} (Installable Standalone Desktop App Package).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to build desktop package.');
    }
  };

  const handleDownloadMobile = (platform: 'android' | 'ios') => {
    try {
      const file = downloadMobileLitePackage(platform);
      usePlatformStore.getState().recordAcquisitionDownload('on_download', platform);
      showToast(`Downloaded ${file} (Installable Standalone Mobile Package).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to build mobile package.');
    }
  };

  const handleSwitchEdition = (mode: 'desktop_pro' | 'mobile_lite') => {
    setEditionMode(mode);
    updateEngineSettings({
      editionMode: mode,
      thermalGuardEnabled: mode === 'mobile_lite',
      graphicsQuality: mode === 'mobile_lite' ? 'medium' : 'high',
    });
    showToast(
      mode === 'mobile_lite'
        ? 'Switched to Mobile Lite Edition (Thermal & Battery Guard Active).'
        : 'Switched to Desktop Full Pro Edition.'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl bg-[#0F141E] border border-[#242C3D] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#242C3D] bg-[#161B26]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Install Dark Create · Desktop Pro &amp; Mobile Lite Packages
              </h2>
              <p className="text-[11px] text-slate-400">
                1-Click runnable standalone packages for Android (.apk), Windows (.exe), macOS (.dmg) &amp; Linux
              </p>
            </div>
          </div>
          <button
            onClick={() => setInstallHubOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Official Verified Build Release Banner (Published from Admin Code Runner) */}
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {publishedSnapshot.logoUrl && (
                <img
                  src={publishedSnapshot.logoUrl}
                  alt={publishedSnapshot.appName || 'Dark Create Studio'}
                  className="w-10 h-10 rounded-xl object-cover border border-emerald-400/50 bg-[#0A0E17]"
                />
              )}
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-white">{publishedSnapshot.appName || 'Dark Create Studio Official'}</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Official Signed Release v{publishedSnapshot.versionName}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {publishedSnapshot.releaseNotes || 'Official Admin-compiled Dark Create release signed with Admin Master Keystore.'}
                </p>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                  Package: {publishedSnapshot.packageId || 'com.darkcreate.studio.official'} · Formats: {(publishedSnapshot.formatsAvailable || ['.apk', '.aab', '.exe', '.dmg']).join(', ')} · Signed by Admin Master Keystore
                </div>
              </div>
            </div>
          </div>

          {/* Active Studio Edition Switcher + Live Thermal Readout */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => handleSwitchEdition('desktop_pro')}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                editionMode === 'desktop_pro'
                  ? 'bg-blue-600/15 border-blue-500/60'
                  : 'bg-[#161B26] border-[#242C3D] hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Laptop className="w-4 h-4 text-blue-400" /> Desktop Full Pro
                </span>
                {editionMode === 'desktop_pro' && (
                  <span className="text-[10px] font-semibold text-blue-300">ACTIVE</span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                High-precision PBR lighting, real-time Reflector mirrors &amp; full standalone desktop launcher export.
              </p>
            </button>

            <button
              onClick={() => handleSwitchEdition('mobile_lite')}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                editionMode === 'mobile_lite'
                  ? 'bg-emerald-600/15 border-emerald-500/60'
                  : 'bg-[#161B26] border-[#242C3D] hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Smartphone className="w-4 h-4 text-emerald-400" /> Mobile Lite (Thermal Guard)
                </span>
                {editionMode === 'mobile_lite' && (
                  <span className="text-[10px] font-semibold text-emerald-300">ACTIVE</span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Auto-throttles FPS/shadows &amp; auto-saves projects when thermal stress rises.
              </p>
            </button>
          </div>

          {/* Desktop Pro Platforms (End-User Runnable App Packages) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-blue-400" /> Installable Desktop App Packages
                <span className="text-emerald-400 font-normal">· Ready-to-Run End-User Launchers (.exe / .dmg / .AppImage)</span>
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-[#161B26] border border-[#242C3D] flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">Windows (.exe / 64-bit)</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    1-Click <code className="text-blue-300">Launch_App_Windows.bat</code> + Standalone Runtime &amp; <code className="text-blue-300">.ico</code>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">Windows 10 &amp; 11 Ready (No CLI needed)</div>
                </div>
                <button
                  onClick={() => handleDownloadDesktop('windows')}
                  className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download Windows (.exe)
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#161B26] border border-[#242C3D] flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">macOS / Apple (.dmg)</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Double-Click <code className="text-indigo-300">.command</code> + <code className="text-indigo-300">.app</code> Bundle &amp; <code className="text-indigo-300">.icns</code>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">Apple Silicon M-Series &amp; Intel</div>
                </div>
                <button
                  onClick={() => handleDownloadDesktop('macos')}
                  className="w-full py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download macOS (.dmg)
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#161B26] border border-[#242C3D] flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">Linux Desktop (.AppImage)</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Runnable <code className="text-emerald-300">launch_app_linux.sh</code> + <code className="text-emerald-300">.desktop</code> Entry &amp; Icons
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">Ubuntu, Fedora, Arch Ready</div>
                </div>
                <button
                  onClick={() => handleDownloadDesktop('linux')}
                  className="w-full py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <Terminal className="w-3.5 h-3.5" /> Download Linux App
                </button>
              </div>
            </div>
          </section>

          {/* Mobile Lite Platforms + Live Thermal Guard Status */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Mobile Installable Packages (.apk &amp; iOS)
              <span className="text-slate-500 font-normal">· Auto-Logo, Permissions &amp; V1/V2 Signature</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#161B26] border border-[#242C3D] flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">Android (.apk Package)</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Valid <code className="text-emerald-300">AndroidManifest.xml</code>, 48–512px mipmap icons &amp; standalone entry
                  </div>
                </div>
                <button
                  onClick={() => handleDownloadMobile('android')}
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shrink-0"
                >
                  Download APK
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#161B26] border border-[#242C3D] flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">iOS Standalone WebApp / PWA</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    iPhone &amp; iPad home-screen bundle with Apple touch icons
                  </div>
                </div>
                <button
                  onClick={() => handleDownloadMobile('ios')}
                  className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white shrink-0"
                >
                  Download iOS
                </button>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#141923] border border-[#242C3D] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-3 text-slate-300 tabular-nums">
                <span className="flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5 text-cyan-400" /> {thermalMetrics.fps} FPS · {thermalMetrics.frameMs} ms
                </span>
                <span>Heap ~{thermalMetrics.heapMb} MB</span>
                <span
                  className={`flex items-center gap-1 font-semibold ${
                    thermalMetrics.status === 'critical'
                      ? 'text-rose-400'
                      : thermalMetrics.status === 'hot'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                >
                  <Thermometer className="w-3 h-3" /> Thermal: {thermalMetrics.status.toUpperCase()}
                </span>
              </div>
              <span className="text-slate-500">
                {thermalMetrics.autoSavedAt
                  ? `Auto-saved at ${thermalMetrics.autoSavedAt}`
                  : 'Backup Shield Ready'}
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
