import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Coins,
  Cpu,
  Image as ImageIcon,
  KeyRound,
  Package,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { maskTokenPreview } from '../../services/ConnectorCodecService';
import {
  type AdminBuilderAndProviderConfig,
  type BackendProviderId,
  SELF_COMPILE_PROJECT_ID,
  generateDynamicAppLogoDataUri,
  getAdminBuilderConfig,
  saveAdminBuilderConfig,
} from '../../services/MakeBackenderAndSelfCompileService';
import { useRuntimeStore } from '../../store/runtimeStore';

export const AdminAppBuilderAndBackenderPanel: React.FC = () => {
  const showToast = useRuntimeStore((s) => s.showToast);
  const setApkExportProjectId = useRuntimeStore((s) => s.setApkExportProjectId);
  const setAdminFileOpen = useRuntimeStore((s) => s.setAdminFileOpen);

  const [config, setConfig] = useState<AdminBuilderAndProviderConfig>(() => getAdminBuilderConfig());
  const [netlifyKeyInput, setNetlifyKeyInput] = useState('');
  const [renderKeyInput, setRenderKeyInput] = useState('');
  const [gcpKeyInput, setGcpKeyInput] = useState('');
  const [customCloudKeyInput, setCustomCloudKeyInput] = useState('');

  const [netlifyEndpoint, setNetlifyEndpoint] = useState(
    () => config.providers.netlify?.deployHookOrEndpoint || 'https://api.netlify.com/api/v1/sites'
  );
  const [renderEndpoint, setRenderEndpoint] = useState(
    () => config.providers.render?.deployHookOrEndpoint || 'https://api.render.com/v1/services'
  );
  const [gcpEndpoint, setGcpEndpoint] = useState(
    () => config.providers.google_cloud?.regionOrZone || 'asia-southeast1 (Cloud Run)'
  );
  const [customCloudEndpoint, setCustomCloudEndpoint] = useState(
    () => config.providers.custom_cloud?.deployHookOrEndpoint || 'https://darkcreate.netlify.app/v1/custom-provider'
  );

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveLogoPreview =
    config.adminCustomLogoUrl && config.adminCustomLogoUrl.startsWith('data:image/')
      ? config.adminCustomLogoUrl
      : generateDynamicAppLogoDataUri(
          config.adminAppName || 'Dark Create',
          config.adminThemeAccent || '#D4AF37',
          192
        );

  const handleUploadAdminLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const updated = saveAdminBuilderConfig({
          adminCustomLogoUrl: reader.result,
        });
        setConfig(updated);
        showToast('Admin Custom App Logo saved for Self-Compile & default project builds.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleResetToAutoLogo = () => {
    const updated = saveAdminBuilderConfig({
      adminCustomLogoUrl: '',
    });
    setConfig(updated);
    showToast('Switched to Automatic Fallback Multi-Resolution Logo Generator.');
  };

  const handleSaveProvidersAndConfig = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = saveAdminBuilderConfig({
        adminAppName: config.adminAppName,
        adminPackageId: config.adminPackageId,
        adminThemeAccent: config.adminThemeAccent,
        defaultProviderId: config.defaultProviderId,
        unlockPremiumCoinsForAll: config.unlockPremiumCoinsForAll,
        rawProviderApiKeys: {
          netlify: netlifyKeyInput.trim() || undefined,
          render: renderKeyInput.trim() || undefined,
          google_cloud: gcpKeyInput.trim() || undefined,
          custom_cloud: customCloudKeyInput.trim() || undefined,
        },
        providers: {
          netlify: {
            ...config.providers.netlify,
            deployHookOrEndpoint: netlifyEndpoint.trim(),
          },
          render: {
            ...config.providers.render,
            deployHookOrEndpoint: renderEndpoint.trim(),
          },
          google_cloud: {
            ...config.providers.google_cloud,
            regionOrZone: gcpEndpoint.trim(),
          },
          custom_cloud: {
            ...config.providers.custom_cloud,
            deployHookOrEndpoint: customCloudEndpoint.trim(),
          },
        },
      });
      setConfig(updated);
      setNetlifyKeyInput('');
      setRenderKeyInput('');
      setGcpKeyInput('');
      setCustomCloudKeyInput('');
      showToast('Saved Admin Builder Logo, Self-Compile metadata & converted Multi-Provider API Keys.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save Admin Builder settings.');
    }
  };

  const handleOpenSelfCompileBuilder = () => {
    setAdminFileOpen(false);
    setApkExportProjectId(SELF_COMPILE_PROJECT_ID);
  };

  return (
    <div className="p-4 rounded-xl bg-[#0D111C] border border-[#D4AF37]/35 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#F5C542]" />
            <h4 className="text-xs sm:text-sm font-semibold text-white">
              Admin App Logo, Self-Compile Builder &amp; Make Backender Cloud Providers
            </h4>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Configure custom or auto-generated app logo, compile Dark Create itself into Mobile/Desktop packages, and store masked API keys for Netlify, Render, Google Cloud &amp; Custom Cloud.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenSelfCompileBuilder}
          className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-amber-500 hover:from-[#F5C542] hover:to-amber-400 text-[#090B10] text-xs font-bold flex items-center gap-1.5 shadow-md"
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Compile Dark Create App (Self-Compile)</span>
        </button>
      </div>

      {/* Section 1: Admin Logo Upload & Automatic Fallback App Logo Generator */}
      <div className="p-3.5 rounded-xl bg-[#080B12] border border-[#1E263B] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>1. Admin App Logo Upload &amp; Automatic Fallback Logo Generator</span>
          </div>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] text-emerald-300 font-semibold">
            {config.adminCustomLogoUrl ? 'Custom Admin Logo Active' : 'Auto-Fallback Generator Active (48px–512px)'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <img
            src={effectiveLogoPreview}
            alt="Admin App Logo"
            className="w-16 h-16 rounded-2xl border border-[#2B3752] object-cover bg-[#111726] shrink-0"
          />
          <div className="flex-1 space-y-1.5 text-[11px] text-slate-300">
            <p>
              Used when compiling Dark Create itself (Self-Compile) or when a user project has no custom icon. Automatically generates valid Android mipmaps (<code className="text-emerald-300">mdpi</code> to <code className="text-emerald-300">xxxhdpi</code>), Windows <code className="text-emerald-300">.ico</code>, macOS <code className="text-emerald-300">.icns</code>, and Linux <code className="text-emerald-300">512x512.png</code>.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUploadAdminLogo}
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Custom Admin Logo</span>
              </button>
              <button
                type="button"
                onClick={handleResetToAutoLogo}
                className="px-3 py-1.5 rounded-lg bg-[#161D2E] hover:bg-[#1E273D] border border-[#2A3550] text-slate-200 text-xs font-medium flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                <span>Use Auto-Generated Fallback Logo</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Self-Compile App Metadata & Multi-Provider API Keys */}
      <form onSubmit={handleSaveProvidersAndConfig} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <label className="block space-y-1">
            <span className="text-slate-300">Default / Self-Compile App Name</span>
            <input
              type="text"
              value={config.adminAppName}
              onChange={(e) => setConfig((prev) => ({ ...prev, adminAppName: e.target.value }))}
              className="w-full bg-[#080B12] border border-[#222C42] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-300">Default Package ID</span>
            <input
              type="text"
              value={config.adminPackageId}
              onChange={(e) => setConfig((prev) => ({ ...prev, adminPackageId: e.target.value }))}
              className="w-full bg-[#080B12] border border-[#222C42] rounded-lg px-2.5 py-1.5 text-white font-mono outline-none focus:border-[#D4AF37]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-300">Default Make Backender Target</span>
            <select
              value={config.defaultProviderId}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, defaultProviderId: e.target.value as BackendProviderId }))
              }
              className="w-full bg-[#080B12] border border-[#222C42] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
            >
              <option value="google_cloud">Google Cloud Run</option>
              <option value="render">Render Cloud</option>
              <option value="netlify">Netlify Edge</option>
              <option value="custom_cloud">Custom Cloud</option>
            </select>
          </label>
        </div>

        {/* Multi-Provider API Keys */}
        <div className="p-3.5 rounded-xl bg-[#080B12] border border-[#1E263B] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-cyan-400" />
              <span>2. Make Backender Multi-Provider API Keys (Netlify, Render, Google Cloud, Custom)</span>
            </div>
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <KeyRound className="w-3 h-3 text-[#F5C542]" /> Stored in converted <code className="text-[#F5C542]">DC_ENC_v1</code> format
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* Netlify */}
            <div className="p-2.5 rounded-lg bg-[#0D121F] border border-[#222C44] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Netlify Edge Functions</span>
                <span className="text-[10px] font-mono text-[#F5C542]">
                  {config.providers.netlify.apiKeyConverted
                    ? maskTokenPreview(config.providers.netlify.apiKeyConverted)
                    : 'Default Managed Key'}
                </span>
              </div>
              <input
                type="password"
                value={netlifyKeyInput}
                onChange={(e) => setNetlifyKeyInput(e.target.value)}
                placeholder="Paste new Netlify API token to replace..."
                className="w-full bg-[#070A12] border border-[#1E273C] rounded px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={netlifyEndpoint}
                onChange={(e) => setNetlifyEndpoint(e.target.value)}
                placeholder="Endpoint / Region"
                className="w-full bg-[#070A12] border border-[#1E273C] rounded px-2.5 py-1 text-[11px] text-slate-300 font-mono outline-none"
              />
            </div>

            {/* Render */}
            <div className="p-2.5 rounded-lg bg-[#0D121F] border border-[#222C44] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Render Web Services</span>
                <span className="text-[10px] font-mono text-[#F5C542]">
                  {config.providers.render.apiKeyConverted
                    ? maskTokenPreview(config.providers.render.apiKeyConverted)
                    : 'Default Managed Key'}
                </span>
              </div>
              <input
                type="password"
                value={renderKeyInput}
                onChange={(e) => setRenderKeyInput(e.target.value)}
                placeholder="Paste new Render API key to replace..."
                className="w-full bg-[#070A12] border border-[#1E273C] rounded px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={renderEndpoint}
                onChange={(e) => setRenderEndpoint(e.target.value)}
                placeholder="Endpoint / Region"
                className="w-full bg-[#070A12] border border-[#1E273C] rounded px-2.5 py-1 text-[11px] text-slate-300 font-mono outline-none"
              />
            </div>

            {/* Google Cloud */}
            <div className="p-2.5 rounded-lg bg-[#0D121F] border border-[#222C44] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Google Cloud Run / Functions</span>
                <span className="text-[10px] font-mono text-[#F5C542]">
                  {config.providers.google_cloud.apiKeyConverted
                    ? maskTokenPreview(config.providers.google_cloud.apiKeyConverted)
                    : 'Default Managed Key'}
                </span>
              </div>
              <input
                type="password"
                value={gcpKeyInput}
                onChange={(e) => setGcpKeyInput(e.target.value)}
                placeholder="Paste Google Cloud service token to replace..."
                className="w-full bg-[#070A12] border border-[#1E273C] rounded px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={gcpEndpoint}
                onChange={(e) => setGcpEndpoint(e.target.value)}
                placeholder="Region (e.g. asia-southeast1)"
                className="w-full bg-[#070A12] border border-[#1E273C] rounded px-2.5 py-1 text-[11px] text-slate-300 font-mono outline-none"
              />
            </div>

            {/* Custom Cloud */}
            <div className="p-2.5 rounded-lg bg-[#0D121F] border border-[#222C44] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Custom Cloud Endpoint</span>
                <span className="text-[10px] font-mono text-[#F5C542]">
                  {config.providers.custom_cloud.apiKeyConverted
                    ? maskTokenPreview(config.providers.custom_cloud.apiKeyConverted)
                    : 'Default Managed Key'}
                </span>
              </div>
              <input
                type="password"
                value={customCloudKeyInput}
                onChange={(e) => setCustomCloudKeyInput(e.target.value)}
                placeholder="Paste Custom Cloud API key to replace..."
                className="w-full bg-[#070A12] border border-[#1E273C] rounded px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={customCloudEndpoint}
                onChange={(e) => setCustomCloudEndpoint(e.target.value)}
                placeholder="https://cloud.example.com/v1"
                className="w-full bg-[#070A12] border border-[#1E273C] rounded px-2.5 py-1 text-[11px] text-slate-300 font-mono outline-none"
              />
            </div>
          </div>
        </div>

        {/* Premium Coins & Scheduled Enablement Gate */}
        <div className="p-3 rounded-xl bg-[#080B12] border border-[#1E263B] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>3. Premium Custom Backend &amp; 10,000 Coins Scheduled Gate</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Free tier grants 2 backends/month (~5h/day · 150h/month). When Premium is unlocked/enabled, users get 10,000 Coins (200 Coins/backend, 500 Coins/Custom URL).
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-amber-200 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.unlockPremiumCoinsForAll}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  unlockPremiumCoinsForAll: e.target.checked,
                }))
              }
              className="rounded border-amber-500"
            />
            <span>Enable 10,000 Premium Coins Globally (Scheduled Release)</span>
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Raw provider keys are immediately converted into masked tokens and never exposed in client bundles.
          </span>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Save Builder &amp; Provider Config</span>
          </button>
        </div>
      </form>
    </div>
  );
};
