import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Image as ImageIcon,
  Layers,
  Link2,
  Megaphone,
  Sparkles,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import {
  formatAdLabel,
  generateUniqueAdId20,
  isAdBlockedByAdmin,
} from '../../services/AdRegistryService';
import { securityGuardService } from '../../services/SecurityGuardService';
import { backendHandshakeStore } from '../../services/BackendHandshakeAndTimerService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { GameObject } from '../../types/object';
import type { AdFormatType, AdSetupConfig } from '../../types/scene';
import { AutoCroppedAdMedia } from '../Ads/AutoCroppedAdMedia';

const AD_FORMATS: { id: AdFormatType; label: string; desc: string }[] = [
  { id: 'banner', label: 'Banner Ad', desc: 'Top/Bottom persistent strip ad' },
  { id: 'popup', label: 'Popup / 3D Popup', desc: 'Interstitial modal popup screen' },
  { id: 'popunder', label: 'Popunder Ad', desc: 'Background tab/session ad' },
  { id: 'reward', label: 'Reward Ad', desc: 'Watch-to-earn Coins/Skip trigger' },
  { id: 'purchase', label: 'Purchase Ad', desc: 'Promo offer or store purchase card' },
  { id: 'social_bar', label: 'Social Bar Ad', desc: 'Floating social/promo bar overlay' },
  { id: 'native_banner', label: 'Native Banner Ad', desc: 'Blended content strip banner' },
  { id: 'button', label: 'Button Ad', desc: 'Tappable sponsored CTA button' },
  { id: 'other', label: 'Other Ad', desc: 'Custom HTML or multi-format slot' },
];

export const AdBuilderModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isAdBuilderOpen);
  const setAdBuilderOpen = useRuntimeStore((s) => s.setAdBuilderOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const projectName = useSceneStore((s) => s.project.name);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const selectedObjectId = useSceneStore((s) => s.selectedObjectId);
  const addObject = useSceneStore((s) => s.addObject);
  const updateObject = useSceneStore((s) => s.updateObject);
  const selectObject = useSceneStore((s) => s.selectObject);

  const platformAds = usePlatformStore((s) => s.platformAds);
  const blockedAdRules = usePlatformStore((s) => s.blockedAdRules);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const activeProjectId = usePlatformStore((s) => s.activeProjectId);
  const ensureCreatorAppId = usePlatformStore((s) => s.ensureCreatorAppId);
  const activePlatformAds = useMemo(
    () => platformAds.filter((a) => a.active && !isAdBlockedByAdmin(a, blockedAdRules)),
    [platformAds, blockedAdRules]
  );

  const selectedAdObj = useMemo(
    () => activeScene.objects.find((o) => o.id === selectedObjectId && o.type === 'ad_widget'),
    [activeScene.objects, selectedObjectId]
  );

  const [format, setFormat] = useState<AdFormatType>('banner');
  const [setupMode, setSetupMode] = useState<'code' | 'admob' | 'in_app'>('in_app');
  const [adName, setAdName] = useState('Main_Banner_Ad');
  const [adCode, setAdCode] = useState('<div class="darkcreate-ad">Sponsored Slot</div>');
  const [appName, setAppName] = useState(projectName.replace(/_/g, ' '));
  const [admobAppId, setAdmobAppId] = useState('ca-app-pub-3940256099942544~3347511713');
  const [admobUnitId, setAdmobUnitId] = useState('ca-app-pub-3940256099942544/6300978111');
  const [selectedPlatformAdId, setSelectedPlatformAdId] = useState<string>(
    activePlatformAds[0]?.id || ''
  );
  const [inAppLinkUrl, setInAppLinkUrl] = useState(
    activePlatformAds[0]?.linkUrl || 'https://darkcreate.netlify.app/'
  );
  const [inAppMediaUrl, setInAppMediaUrl] = useState<string>(
    activePlatformAds[0]?.photoUrl || ''
  );
  const [inAppVideoUrl, setInAppVideoUrl] = useState<string>(
    activePlatformAds[0]?.videoUrl || ''
  );
  const [includeOnPlayAds, setIncludeOnPlayAds] = useState(true);
  const [routingBusy, setRoutingBusy] = useState(false);
  const [routingError, setRoutingError] = useState<string | null>(null);
  const [lastRoutedUpdateSelected, setLastRoutedUpdateSelected] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleSelectPlatformAd = (adId: string) => {
    setSelectedPlatformAdId(adId);
    const found = platformAds.find((a) => a.id === adId);
    if (found) {
      setAdName(found.name.replace(/\s+/g, '_'));
      setInAppLinkUrl(found.linkUrl || 'https://darkcreate.netlify.app/');
      setInAppMediaUrl(found.photoUrl || '');
      setInAppVideoUrl(found.videoUrl || '');
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const check = securityGuardService.validateImageSource(dataUrl);
      if (!check.allowed) {
        showToast(check.reason || 'Blocked unsafe ad image.');
        return;
      }
      setInAppMediaUrl(dataUrl);
      showToast(`Loaded ad photo: ${file.name}`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      showToast('Please select a valid video file.');
      return;
    }
    if (file.size <= 3.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        setInAppVideoUrl(String(reader.result));
        showToast(`Loaded ad video: ${file.name}`);
      };
      reader.readAsDataURL(file);
    } else {
      const objUrl = URL.createObjectURL(file);
      setInAppVideoUrl(objUrl);
      showToast(`Attached session video: ${file.name}`);
    }
    e.target.value = '';
  };

  const buildSanitizedConfig = (existingAdId20?: string): AdSetupConfig => {
    const cleanName = adName.trim().replace(/\s+/g, '_') || `${format}_Ad`;
    const userAppId = creatorProfile.userAppId || ensureCreatorAppId();
    const projectId = activeProjectId || 'dc_studio_project';
    const creatorEmail = creatorProfile.email || '';
    const linkedPlatform = platformAds.find((a) => a.id === selectedPlatformAdId);
    const adId20 =
      existingAdId20 && existingAdId20.length === 20
        ? existingAdId20
        : linkedPlatform?.adId20 || generateUniqueAdId20();

    if (setupMode === 'code') {
      return {
        adName: cleanName,
        format,
        setupMode: 'code',
        adId20,
        userAppId,
        projectId,
        creatorEmail,
        adCode: adCode.trim() || `<div class="darkcreate-ad">${cleanName}</div>`,
      };
    }
    if (setupMode === 'admob') {
      return {
        adName: cleanName,
        format,
        setupMode: 'admob',
        adId20,
        userAppId,
        projectId,
        creatorEmail,
        appName: appName.trim() || 'Dark Create App',
        admobAppId: admobAppId.trim() || 'ca-app-pub-3940256099942544~3347511713',
        admobUnitId:
          admobUnitId.trim() ||
          (format === 'reward'
            ? 'ca-app-pub-3940256099942544/5224354917'
            : 'ca-app-pub-3940256099942544/6300978111'),
      };
    }
    const urlCheck = securityGuardService.validateExternalUrl(inAppLinkUrl);
    const safeLink = urlCheck.allowed
      ? urlCheck.normalizedUrl || 'https://darkcreate.netlify.app/'
      : 'https://darkcreate.netlify.app/';
    const hasPhoto = Boolean(inAppMediaUrl);
    const hasVideo = Boolean(inAppVideoUrl);
    return {
      adName: cleanName,
      format,
      setupMode: 'in_app',
      adId20,
      userAppId,
      projectId,
      creatorEmail,
      inAppAdId: selectedPlatformAdId || undefined,
      linkUrl: safeLink,
      mediaUrl: inAppMediaUrl || undefined,
      videoUrl: inAppVideoUrl || undefined,
      mediaType: hasPhoto && hasVideo ? 'both' : hasVideo ? 'video' : hasPhoto ? 'photo' : 'none',
    };
  };

  const handleAutoFixAds = () => {
    let fixedCount = 0;

    // 1. Repair current modal draft state
    if (!adName.trim()) {
      setAdName(`Auto_${format}_Ad`);
      fixedCount++;
    }
    if (setupMode === 'admob') {
      if (!admobAppId.trim() || !admobAppId.includes('ca-app-pub-')) {
        setAdmobAppId('ca-app-pub-3940256099942544~3347511713');
        fixedCount++;
      }
      if (!admobUnitId.trim() || !admobUnitId.includes('ca-app-pub-')) {
        setAdmobUnitId(
          format === 'reward'
            ? 'ca-app-pub-3940256099942544/5224354917'
            : 'ca-app-pub-3940256099942544/6300978111'
        );
        fixedCount++;
      }
    } else if (setupMode === 'code') {
      if (!adCode.trim() || /<\s*script\b/i.test(adCode)) {
        setAdCode(`<div class="darkcreate-ad">${adName.trim() || 'Sponsored Slot'}</div>`);
        fixedCount++;
      }
    } else if (setupMode === 'in_app') {
      const check = securityGuardService.validateExternalUrl(inAppLinkUrl);
      if (!check.allowed) {
        setInAppLinkUrl('https://darkcreate.netlify.app/');
        fixedCount++;
      }
      if (!inAppMediaUrl && !inAppVideoUrl && activePlatformAds.length > 0) {
        const first = activePlatformAds[0];
        setSelectedPlatformAdId(first.id);
        setInAppLinkUrl(first.linkUrl);
        if (first.photoUrl) setInAppMediaUrl(first.photoUrl);
        if (first.videoUrl) setInAppVideoUrl(first.videoUrl);
        fixedCount++;
      }
    }

    // 2. Repair every ad_widget in the active scene (missing IDs, placement, or reward FireScript)
    const sceneAds = activeScene.objects.filter((o) => o.type === 'ad_widget');
    for (const obj of sceneAds) {
      const cfg = obj.adConfig;
      const repairedFormat: AdFormatType = cfg?.format || 'banner';
      const repairedMode: AdSetupConfig['setupMode'] = cfg?.setupMode || 'in_app';
      const cleanName = cfg?.adName?.trim() || obj.name || 'Ad_Slot';
      const userAppId = cfg?.userAppId || creatorProfile.userAppId || ensureCreatorAppId();

      const repairedConfig: AdSetupConfig = {
        adName: cleanName,
        format: repairedFormat,
        setupMode: repairedMode,
        adId20: cfg?.adId20 && cfg.adId20.length === 20 ? cfg.adId20 : generateUniqueAdId20(),
        userAppId,
        projectId: cfg?.projectId || activeProjectId || 'dc_studio_project',
        creatorEmail: cfg?.creatorEmail || creatorProfile.email || '',
        adCode: cfg?.adCode,
        appName: cfg?.appName || projectName.replace(/_/g, ' '),
        admobAppId: cfg?.admobAppId,
        admobUnitId: cfg?.admobUnitId,
        inAppAdId: cfg?.inAppAdId,
        linkUrl: cfg?.linkUrl,
        mediaUrl: cfg?.mediaUrl,
        videoUrl: cfg?.videoUrl,
        mediaType: cfg?.mediaType,
      };

      let changed = !cfg || !cfg.adId20 || cfg.adId20.length !== 20 || !cfg.userAppId;

      if (repairedMode === 'admob') {
        if (!repairedConfig.admobAppId?.includes('ca-app-pub-')) {
          repairedConfig.admobAppId = 'ca-app-pub-3940256099942544~3347511713';
          changed = true;
        }
        if (!repairedConfig.admobUnitId?.includes('ca-app-pub-')) {
          repairedConfig.admobUnitId =
            repairedFormat === 'reward'
              ? 'ca-app-pub-3940256099942544/5224354917'
              : 'ca-app-pub-3940256099942544/6300978111';
          changed = true;
        }
      } else if (repairedMode === 'code') {
        if (!repairedConfig.adCode?.trim() || /<\s*script\b/i.test(repairedConfig.adCode)) {
          repairedConfig.adCode = `<div class="darkcreate-ad">${cleanName}</div>`;
          changed = true;
        }
      } else {
        const urlCheck = securityGuardService.validateExternalUrl(repairedConfig.linkUrl || '');
        if (!urlCheck.allowed) {
          repairedConfig.linkUrl = 'https://darkcreate.netlify.app/';
          changed = true;
        }
      }

      let nextHud = obj.hudLayout;
      if (!nextHud || !nextHud.portrait.placed || !nextHud.landscape.placed) {
        nextHud = {
          portrait: {
            placed: true,
            xPct: nextHud?.portrait?.xPct ?? 50,
            yPct: nextHud?.portrait?.yPct ?? (repairedFormat === 'banner' ? 88 : 50),
            sizePx: nextHud?.portrait?.sizePx ?? (repairedFormat === 'banner' ? 280 : 190),
            opacity: nextHud?.portrait?.opacity ?? 1,
            rotation: nextHud?.portrait?.rotation ?? 0,
          },
          landscape: {
            placed: true,
            xPct: nextHud?.landscape?.xPct ?? 50,
            yPct: nextHud?.landscape?.yPct ?? (repairedFormat === 'banner' ? 88 : 50),
            sizePx: nextHud?.landscape?.sizePx ?? (repairedFormat === 'banner' ? 320 : 210),
            opacity: nextHud?.landscape?.opacity ?? 1,
            rotation: nextHud?.landscape?.rotation ?? 0,
          },
          deadZone: nextHud?.deadZone ?? 0,
          label: cleanName,
        };
        changed = true;
      }

      let nextScript = obj.fireScript || '';
      if (repairedFormat === 'reward' && !/On ad reward/i.test(nextScript)) {
        nextScript = `${nextScript ? `${nextScript}\n\n` : ''}On click :\n  show reward ad = "${cleanName}"\n;\n\nOn ad reward :\n  Coins = Coins + 50\n  Show on screen = "Reward Granted +50"\n;`;
        changed = true;
      } else if (!nextScript.trim()) {
        nextScript = `On click :\n  show ad = "${cleanName}"\n;`;
        changed = true;
      }

      if (obj.stagedOnly || !obj.visible) {
        changed = true;
      }

      if (changed) {
        updateObject(
          obj.id,
          {
            stagedOnly: false,
            visible: true,
            adConfig: repairedConfig,
            hudLayout: nextHud,
            fireScript: nextScript,
          },
          true
        );
        fixedCount++;
      }
    }

    showToast(
      fixedCount > 0
        ? `Auto-Fix repaired ${fixedCount} ad binding(s), layout(s), or reward scripts.`
        : 'All ad slots & scripts are already healthy.'
    );
  };

  const handlePlaceAd = async (updateSelected = false) => {
    setLastRoutedUpdateSelected(updateSelected);
    setRoutingError(null);
    setRoutingBusy(true);

    try {
      const adConfig = buildSanitizedConfig(
        updateSelected ? selectedAdObj?.adConfig?.adId20 : undefined
      );
      const cleanName = adConfig.adName;

      // Route app/created-ad display through the backend within a 60-second (1-minute) window
      const routeRes = await backendHandshakeStore.routeAppAdThroughBackendWith60sTimer({
        adId20: adConfig.adId20 || 'dc_ad_20',
        adName: cleanName,
        format: adConfig.format,
        setupMode: adConfig.setupMode || 'in_app',
        projectId: adConfig.projectId || activeProjectId || 'dc_studio_project',
      });

      if (routeRes.internetError) {
        setRoutingError('Internet Error');
        showToast('Internet Error — 60s ad routing window timed out.');
        return;
      }

      const playAdsBlock = includeOnPlayAds
        ? `\n\nOn PlayAds :\n  bannerAds = allow\n  rewardAds = allow\n  popupAds = allow\n  popunderAds = allow\n;`
        : '';
      const fireScript =
        format === 'reward'
          ? `On click :\n  show reward ad = "${cleanName}"\n;\n\nOn ad reward :\n  Coins = Coins + 50\n  Show on screen = "Reward Granted +50"\n;${playAdsBlock}`
          : `On click :\n  show ad = "${cleanName}"\n;${playAdsBlock}`;

      if (updateSelected && selectedAdObj) {
        updateObject(
          selectedAdObj.id,
          {
            name: cleanName,
            textContent:
              format === 'reward'
                ? 'Watch Reward Ad (+50)'
                : `${format.toUpperCase()} AD · ${cleanName}`,
            adConfig,
            fireScript,
            visible: true,
            stagedOnly: false,
          },
          true
        );
        setAdBuilderOpen(false);
        showToast(`Updated & routed "${cleanName}" via Backend (ID: ${adConfig.adId20}).`);
        return;
      }

      const widget: GameObject = {
        id: `ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: cleanName,
        type: 'ad_widget',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: {
          color: format === 'reward' ? '#F59E0B' : '#1E293B',
          roughness: 0.4,
          metalness: 0.1,
          opacity: 0.96,
          emissive: '#3B82F6',
          emissiveIntensity: 0.15,
          smoothingAngle: 30,
          segments: 4,
          pivotMode: 'center',
        },
        textContent:
          format === 'reward'
            ? 'Watch Reward Ad (+50)'
            : `${format.toUpperCase()} AD · ${cleanName}`,
        textColor: '#F8FAFC',
        adConfig,
        fireScript,
        attachedTo: null,
        animationId: null,
        visible: true,
        stagedOnly: false,
        zIndex: 40,
        hudLayout: {
          portrait: {
            placed: true,
            xPct: 50,
            yPct: format === 'banner' ? 88 : 50,
            sizePx: format === 'banner' ? 280 : 190,
            opacity: 1,
            rotation: 0,
          },
          landscape: {
            placed: true,
            xPct: 50,
            yPct: format === 'banner' ? 88 : 50,
            sizePx: format === 'banner' ? 320 : 210,
            opacity: 1,
            rotation: 0,
          },
          deadZone: 0,
          label: cleanName,
        },
      };

      addObject(widget);
      selectObject(widget.id);
      setAdBuilderOpen(false);
      showToast(
        `Added & backend-routed "${cleanName}" (${format}) to ${activeScene.name} · Drag anywhere on canvas!`
      );
    } catch {
      setRoutingError('Internet Error');
    } finally {
      setRoutingBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoUpload}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleVideoUpload}
      />

      <div className="w-full max-w-2xl bg-[#0F141E] border border-[#242C3D] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#242C3D] bg-[#161B26]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Add Ads &amp; Monetization ({activeScene.type.toUpperCase()})
              </h2>
              <p className="text-[11px] text-slate-400">
                Backend-Routed In-App Ads, No-Code AdMob IDs, or Custom Code (60s Backend Window)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAutoFixAds}
              title="Auto-repair missing Ad IDs, layout placement, safe links & Reward FireScripts"
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-semibold flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Auto-Fix</span>
            </button>
            <button
              type="button"
              onClick={() => setAdBuilderOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {routingError && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 flex items-center justify-between gap-2 text-xs text-rose-200">
              <span>
                <strong>{routingError}</strong> — Backend ad routing did not complete within 60 seconds.
              </span>
              <button
                type="button"
                onClick={() => handlePlaceAd(lastRoutedUpdateSelected)}
                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold text-[11px]"
              >
                Retry (60s)
              </button>
            </div>
          )}

          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-400 block mb-2">
              1. Ad Format
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {AD_FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFormat(f.id);
                    setAdName(`${f.label.replace(/\s+/g, '_')}`);
                  }}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    format === f.id
                      ? 'bg-emerald-500/15 border-emerald-500/60 text-white'
                      : 'bg-[#161B26] border-[#242C3D] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs font-semibold">{f.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{f.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Integration Method Toggle (External Adsterra kept separate until explicitly added later) */}
          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-400 block mb-2">
              2. Integration Method (Backend-Routed In-App, AdMob, or Custom Code)
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSetupMode('in_app')}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border text-xs font-medium ${
                  setupMode === 'in_app'
                    ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                    : 'bg-[#161B26] border-[#242C3D] text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> In-App Ads
              </button>
              <button
                type="button"
                onClick={() => setSetupMode('admob')}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border text-xs font-medium ${
                  setupMode === 'admob'
                    ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                    : 'bg-[#161B26] border-[#242C3D] text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> AdMob IDs
              </button>
              <button
                type="button"
                onClick={() => setSetupMode('code')}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border text-xs font-medium ${
                  setupMode === 'code'
                    ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                    : 'bg-[#161B26] border-[#242C3D] text-slate-400 hover:text-white'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" /> With Code
              </button>
            </div>
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-400 block mb-1">
              Ad Slot Name
            </label>
            <input
              value={adName}
              onChange={(e) => setAdName(e.target.value)}
              className="w-full bg-[#161B26] border border-[#2A3347] rounded-lg px-3 py-2 text-xs text-white outline-none"
            />
          </div>

          {setupMode === 'in_app' ? (
            <div className="space-y-3 bg-[#161B26] border border-[#242C3D] rounded-lg p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1">
                  Quick Presets:
                </span>
                {(
                  [
                    ['banner', 'Banner'],
                    ['popup', '3D Popup'],
                    ['popunder', 'Popunder'],
                    ['reward', 'Reward'],
                    ['purchase', 'Purchase'],
                    ['social_bar', 'Social Bar'],
                    ['native_banner', 'Native Banner'],
                  ] as [AdFormatType, string][]
                ).map(([fmt, lbl]) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      setFormat(fmt);
                      setAdName(`InApp_${lbl.replace(/\s+/g, '_')}`);
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium border ${
                      format === fmt
                        ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                        : 'bg-[#0F141E] border-[#2A3347] text-slate-300 hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {/* Pick from Platform Ads created in Drawer -> Ads / Create Ads ID */}
              {activePlatformAds.length > 0 && (
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Select Saved Platform Ad ({activePlatformAds.length} active)
                  </label>
                  <select
                    value={selectedPlatformAdId}
                    onChange={(e) => handleSelectPlatformAd(e.target.value)}
                    className="w-full bg-[#0F141E] border border-[#2A3347] rounded-lg px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="">-- Custom Inline Creative --</option>
                    {activePlatformAds.map((pa) => (
                      <option key={pa.id} value={pa.id}>
                        {pa.name} · {pa.adId20} ({formatAdLabel(pa.format)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] text-slate-400 flex items-center gap-1 mb-1">
                  <Link2 className="w-3 h-3 text-cyan-400" />
                  <span>Destination Link (http / https)</span>
                </label>
                <input
                  value={inAppLinkUrl}
                  onChange={(e) => setInAppLinkUrl(e.target.value)}
                  placeholder="https://darkcreate.netlify.app/"
                  className="w-full bg-[#0F141E] border border-[#2A3347] rounded-lg px-3 py-2 text-xs text-cyan-200 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-lg bg-[#0F141E] border border-[#242C3D] p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-300 flex items-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-400" /> Ad Photo
                    </span>
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="px-2 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 text-[10px] font-medium"
                    >
                      {inAppMediaUrl ? 'Change' : 'Upload'}
                    </button>
                  </div>
                  {inAppMediaUrl ? (
                    <div className="flex items-center justify-between gap-2 text-[10px] text-emerald-300">
                      <span className="flex items-center gap-1 truncate">
                        <CheckCircle2 className="w-3 h-3 shrink-0" /> Photo auto-cropped
                      </span>
                      <button
                        type="button"
                        onClick={() => setInAppMediaUrl('')}
                        className="text-rose-400 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500">Auto-cropped photo creative</div>
                  )}
                </div>

                <div className="rounded-lg bg-[#0F141E] border border-[#242C3D] p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-300 flex items-center gap-1">
                      <Video className="w-3.5 h-3.5 text-purple-400" /> Ad Video
                    </span>
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      className="px-2 py-1 rounded bg-purple-600/20 hover:bg-purple-600/35 text-purple-200 text-[10px] font-medium"
                    >
                      {inAppVideoUrl ? 'Change' : 'Upload'}
                    </button>
                  </div>
                  {inAppVideoUrl ? (
                    <div className="flex items-center justify-between gap-2 text-[10px] text-purple-300">
                      <span className="flex items-center gap-1 truncate">
                        <CheckCircle2 className="w-3 h-3 shrink-0" /> Video auto-cropped
                      </span>
                      <button
                        type="button"
                        onClick={() => setInAppVideoUrl('')}
                        className="text-rose-400 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500">Auto-cropped video clip</div>
                  )}
                </div>
              </div>

              {(inAppMediaUrl || inAppVideoUrl) && (
                <AutoCroppedAdMedia
                  format={format}
                  photoUrl={inAppMediaUrl}
                  videoUrl={inAppVideoUrl}
                  title={adName || 'Ad Preview'}
                />
              )}

              <label className="flex items-center gap-2 text-[11px] text-slate-300 pt-1">
                <input
                  type="checkbox"
                  checked={includeOnPlayAds}
                  onChange={(e) => setIncludeOnPlayAds(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>Include FireScript <code className="text-emerald-300">On PlayAds :</code> channel policy</span>
              </label>
            </div>
          ) : setupMode === 'admob' ? (
            <div className="space-y-3 bg-[#161B26] border border-[#242C3D] rounded-lg p-3.5">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Game / App Name</label>
                <input
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  className="w-full bg-[#0F141E] border border-[#2A3347] rounded-lg px-3 py-2 text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">AdMob App ID</label>
                <input
                  value={admobAppId}
                  onChange={(e) => setAdmobAppId(e.target.value)}
                  className="w-full bg-[#0F141E] border border-[#2A3347] rounded-lg px-3 py-2 text-xs font-mono text-emerald-300 outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">AdMob Ad Unit ID</label>
                <input
                  value={admobUnitId}
                  onChange={(e) => setAdmobUnitId(e.target.value)}
                  className="w-full bg-[#0F141E] border border-[#2A3347] rounded-lg px-3 py-2 text-xs font-mono text-emerald-300 outline-none"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="text-[11px] uppercase tracking-wider text-slate-400 block mb-1">
                Custom Ad HTML / JS Code
              </label>
              <textarea
                rows={4}
                value={adCode}
                onChange={(e) => setAdCode(e.target.value)}
                className="w-full bg-[#161B26] border border-[#2A3347] rounded-lg px-3 py-2 text-xs font-mono text-cyan-300 outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-[#242C3D] bg-[#161B26]">
          <div className="text-[11px] text-slate-400">
            Active Scene Widgets: {activeScene.objects.filter((o) => o.type === 'ad_widget').length}
            {routingBusy ? ' · Routing through Backend (60s window)...' : ''}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAdBuilderOpen(false)}
              className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            {selectedAdObj && (
              <button
                type="button"
                disabled={routingBusy}
                onClick={() => handlePlaceAd(true)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white"
              >
                {routingBusy ? 'Routing (60s)...' : 'Update Selected Ad'}
              </button>
            )}
            <button
              type="button"
              disabled={routingBusy}
              onClick={() => handlePlaceAd(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white"
            >
              {routingBusy ? 'Routing via Backend (60s)...' : 'Add Ad Widget to Canvas'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
