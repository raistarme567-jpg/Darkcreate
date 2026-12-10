import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  Eye,
  LayoutGrid,
  Pause,
  Play,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  buildAdsterraIframeSrcDoc,
  buildFormatSlotsForWatchAds,
  createDefaultAdsterraRegistryState,
  DEFAULT_SMART_LINK_URL,
  getSmartLinkCategories,
  isGenuineHumanClick,
  loadAdsterraRegistryState,
  OrderedAdsterraFormatIds,
  recordGenuineUserAdClick,
  recordWatchAds15sRefreshCycle,
  sanitizePublicAdUrl,
  saveAdsterraRegistryState,
  type AdsterraFormatConfig,
  type AdsterraFormatId,
  type AdsterraRegistryState,
  type AdsterraSlotItem,
} from '../../services/AdsterraService';

/**
 * 1. Home Screen Social Bar Component (`1. Social Bar — सोशल बार` · `FRONTEND_SLOT_1_SOCIAL_BAR`)
 * Directly injects the configured Adsterra Social Bar script on the Frontend and renders
 * the Social Bar slot preview container.
 * STRICT RULE: Zero Smart Link URLs or fake buttons inside Social Bar.
 */
export const AdsterraHomeSocialBar: React.FC<{
  adsBlocked?: boolean;
}> = React.memo(({ adsBlocked = false }) => {
  const [registry] = useState<AdsterraRegistryState>(() => loadAdsterraRegistryState());
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const hostRef = useRef<HTMLDivElement | null>(null);

  const socialBarCfg = registry.formats.social_bar;

  useEffect(() => {
    if (adsBlocked || !registry.enabled || !registry.homeSocialBarEnabled || !socialBarCfg?.enabled) {
      return;
    }
    try {
      const safeSrc = sanitizePublicAdUrl(socialBarCfg.scriptSrc);
      if (!safeSrc) return;
      const existing = document.querySelector(`script[data-dc-adsterra-social-bar="true"]`);
      if (existing) {
        setScriptLoaded(true);
        return;
      }
      const script = document.createElement('script');
      script.type = 'text/javascript';
      script.async = true;
      script.setAttribute('data-cfasync', 'false');
      script.setAttribute('data-dc-adsterra-social-bar', 'true');
      script.src = safeSrc;
      script.onload = () => setScriptLoaded(true);
      script.onerror = () => setScriptLoaded(false);
      (hostRef.current || document.body).appendChild(script);
    } catch {
      // Safe fallback if script execution is blocked by browser extension
    }
  }, [adsBlocked, registry.enabled, registry.homeSocialBarEnabled, socialBarCfg]);

  if (adsBlocked || !registry.enabled || !registry.homeSocialBarEnabled || !socialBarCfg?.enabled) {
    return null;
  }

  return (
    <div
      ref={hostRef}
      data-config-slot={socialBarCfg.configSlotName}
      className="rounded-xl bg-gradient-to-r from-[#0D1322] via-[#121C32] to-[#0D1322] border border-sky-500/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-md"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-[10px] font-bold uppercase tracking-wider text-sky-300 shrink-0">
          Ads · 1. Social Bar
        </span>
        <span className="text-xs font-semibold text-white truncate">
          Social Bar ({socialBarCfg.hindiLabel}) · Direct Frontend Script Unit
        </span>
      </div>

      <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 shrink-0">
        <span className="px-2 py-0.5 rounded bg-[#0A0F1A] border border-sky-500/30 text-sky-300">
          {socialBarCfg.configSlotName}
        </span>
        <span className="hidden sm:inline">
          {scriptLoaded ? 'Script Mounted (Live)' : `Key: ${socialBarCfg.key.slice(0, 10)}...`}
        </span>
      </div>
    </div>
  );
});

/**
 * Direct Frontend Real Ad Code Executor:
 * Executes configured Adsterra `<script>` tags, `atOptions`, and `<div id="container-...">`
 * inside a live same-origin sandboxed frame (`doc.open()/doc.write()/doc.close()`) AND direct DOM
 * container attachment with safe cleanup on unmount or 15-second refresh.
 * Only displays "Ad slot awaiting code/config" when no ad code is configured for that slot.
 */
const RealAdCodeSlotExecutor: React.FC<{
  slotId: string;
  formatId: AdsterraFormatId;
  keyStr: string;
  scriptSrc: string;
  containerId?: string;
  width?: number;
  height?: number;
  rawCodeSnippet?: string;
  slotLabel: string;
  frameHeight: number;
  attachDirectDomContainer?: boolean;
}> = React.memo(
  ({
    slotId,
    formatId,
    keyStr,
    scriptSrc,
    containerId,
    width,
    height,
    rawCodeSnippet,
    slotLabel,
    frameHeight,
    attachDirectDomContainer = false,
  }) => {
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const directHostRef = useRef<HTMLDivElement | null>(null);

    const safeScriptSrc = useMemo(() => sanitizePublicAdUrl(scriptSrc), [scriptSrc]);
    const safeKey = useMemo(() => String(keyStr || '').replace(/[^a-zA-Z0-9_-]/g, ''), [keyStr]);
    const hasConfiguredCode = Boolean(
      safeScriptSrc || safeKey || (rawCodeSnippet && rawCodeSnippet.trim().length > 0)
    );

    const htmlDoc = useMemo(
      () =>
        buildAdsterraIframeSrcDoc({
          formatId,
          key: keyStr,
          scriptSrc,
          containerId,
          width,
          height,
          rawCodeSnippet,
          slotLabel,
        }),
      [formatId, keyStr, scriptSrc, containerId, width, height, rawCodeSnippet, slotLabel]
    );

    // Execute real <script> inside the iframe document with real origin & synchronous script order
    useEffect(() => {
      if (!hasConfiguredCode) return;
      const frame = iframeRef.current;
      if (!frame) return;
      try {
        const doc = frame.contentDocument || frame.contentWindow?.document;
        if (doc) {
          doc.open();
          doc.write(htmlDoc);
          doc.close();
        }
      } catch {
        // Fallback to srcDoc if contentDocument write is restricted
      }
    }, [hasConfiguredCode, htmlDoc, slotId]);

    // Optional direct DOM container + <script> injection for Native Banner / Social Bar primary unit
    useEffect(() => {
      if (!attachDirectDomContainer || !hasConfiguredCode) return;
      const host = directHostRef.current;
      if (!host) return;
      try {
        host.innerHTML = '';
        const resolvedContainerId =
          (containerId || (safeKey ? `container-${safeKey}` : '')).replace(/[^a-zA-Z0-9_-]/g, '') ||
          `container-${safeKey}`;

        if (formatId === 'native_banner') {
          const targetDiv = document.createElement('div');
          targetDiv.id = resolvedContainerId;
          host.appendChild(targetDiv);
        }

        const effectiveSrc =
          safeScriptSrc ||
          (formatId === 'native_banner' && safeKey
            ? `https://bicea.org/21/${safeKey}`
            : formatId === 'social_bar' && safeKey
            ? `https://bicea.org/14/${safeKey}`
            : '');

        if (effectiveSrc) {
          const scriptEl = document.createElement('script');
          scriptEl.type = 'text/javascript';
          scriptEl.async = true;
          scriptEl.setAttribute('data-cfasync', 'false');
          if (formatId === 'native_banner') {
            scriptEl.setAttribute('fetchpriority', 'high');
          }
          scriptEl.src = effectiveSrc;
          host.appendChild(scriptEl);
        }
      } catch {
        // Safe DOM script cleanup guard
      }
      return () => {
        try {
          if (host) host.innerHTML = '';
        } catch {
          // Safe unmount cleanup
        }
      };
    }, [attachDirectDomContainer, containerId, formatId, hasConfiguredCode, safeKey, safeScriptSrc, slotId]);

    if (!hasConfiguredCode) {
      return (
        <div
          style={{ minHeight: `${Math.max(54, Math.min(110, frameHeight))}px` }}
          className="w-full rounded-lg bg-[#090D16] border border-[#1E273C] flex items-center justify-center px-3 py-2 text-[11px] text-slate-500"
        >
          Ad slot awaiting code/config
        </div>
      );
    }

    return (
      <div className="w-full space-y-1.5">
        {attachDirectDomContainer && <div ref={directHostRef} className="w-full" />}
        <div className="w-full rounded-lg overflow-hidden border border-[#1E273C] bg-[#0B0F19] flex items-center justify-center">
          <iframe
            ref={iframeRef}
            key={slotId}
            title={slotLabel}
            srcDoc={htmlDoc}
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
            style={{
              height: `${frameHeight}px`,
              width: width ? `${Math.min(width, 468)}px` : '100%',
              maxWidth: '100%',
            }}
            className="border-0 block mx-auto"
          />
        </div>
      </div>
    );
  }
);

/**
 * 2. Home Screen Native Banner Component (`3. Native Banner — नेटिव बैनर` · `FRONTEND_SLOT_3_NATIVE_BANNER`)
 * Placed ONLY in the two designated spots on the Home screen:
 *   1. Above the template area (`position="above_templates"`)
 *   2. Near the lower/profile section (`position="near_profile"`)
 * Renders the actual Native Banner `<script>` and `<div id="container-...">` directly in the Frontend.
 * STRICT RULE: Zero Smart Link URLs or fake buttons inside Native Banner.
 */
export const AdsterraHomeNativeBannerSlot: React.FC<{
  position: 'above_templates' | 'near_profile';
  adsBlocked?: boolean;
}> = React.memo(({ position, adsBlocked = false }) => {
  const [registry] = useState<AdsterraRegistryState>(() => loadAdsterraRegistryState());

  const nativeCfg = registry.formats.native_banner;
  const isPositionAllowed =
    position === 'above_templates'
      ? registry.homeTopNativeBannerEnabled
      : registry.homeBottomProfileNativeBannerEnabled;

  if (adsBlocked || !registry.enabled || !isPositionAllowed || !nativeCfg?.enabled) {
    return null;
  }

  const placementBadge =
    position === 'above_templates'
      ? 'Home Spot #1 · Above Templates'
      : 'Home Spot #2 · Near Profile / Lower Section';

  const containerDivId =
    nativeCfg.containerId || `container-${nativeCfg.key}`;

  return (
    <section
      aria-label={`Adsterra Native Banner (${placementBadge})`}
      data-config-slot={`${nativeCfg.configSlotName}_${position.toUpperCase()}`}
      className="rounded-2xl bg-[#101522] border border-[#D4AF37]/35 p-3.5 space-y-2.5 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[10px] font-bold uppercase tracking-wider text-[#F5C542]">
            Ads · 3. Native Banner
          </span>
          <span className="text-xs font-semibold text-white">
            Native Banner ({nativeCfg.hindiLabel.split('—')[0].trim()})
          </span>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            · {placementBadge}
          </span>
        </div>

        <span className="px-2 py-0.5 rounded bg-[#0A0E17] border border-[#26324E] text-[10px] font-mono text-slate-400">
          {nativeCfg.configSlotName} · #{containerDivId}
        </span>
      </div>

      <RealAdCodeSlotExecutor
        slotId={`home_native_${position}`}
        formatId="native_banner"
        keyStr={nativeCfg.key}
        scriptSrc={nativeCfg.scriptSrc}
        containerId={containerDivId}
        rawCodeSnippet={nativeCfg.rawCodeSnippet}
        slotLabel={`Home Native Banner (${placementBadge})`}
        frameHeight={110}
        attachDirectDomContainer={position === 'above_templates'}
      />
    </section>
  );
});

/**
 * Individual Adsterra Slot Card inside the "Watch Ads" Section
 * - Smart Link is rendered ONLY when `slot.formatId === 'smart_link'`.
 * - Social Bar, Native Banner, and Banner formats (160x300, 160x600, 320x50, 300x250, 468x60)
 *   execute their actual configured frontend script/container code directly with ZERO dummy boxes and ZERO Smart Link buttons.
 */
const WatchAdsSlotCard: React.FC<{
  slot: AdsterraSlotItem;
  refreshCycle: number;
  onUserClick: () => void;
}> = React.memo(({ slot, refreshCycle, onUserClick }) => {
  // EXCLUSIVELY Smart Link slots get the Smart Link URL & button
  if (slot.formatId === 'smart_link') {
    const safeUrl = sanitizePublicAdUrl(slot.smartLinkUrl);
    if (!safeUrl) {
      return (
        <div
          data-config-slot={slot.configSlotName}
          className="rounded-xl bg-[#111624] border border-[#242E46] p-3.5 flex items-center justify-center text-[11px] text-slate-500 min-h-[96px]"
        >
          Ad slot awaiting code/config
        </div>
      );
    }
    return (
      <div
        data-config-slot={slot.configSlotName}
        className="rounded-xl bg-[#121828] border border-emerald-500/35 p-3.5 flex flex-col justify-between gap-3 hover:border-emerald-400/60 transition-colors"
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold uppercase text-emerald-300">
              Ads · 2. Smart Link
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              Slot #{slot.slotIndex} · Cycle #{refreshCycle + 1}
            </span>
          </div>
          <div className="text-xs font-semibold text-white mt-1">{slot.title}</div>
          <div className="text-[11px] font-mono text-slate-400 truncate">
            {slot.configSlotName}
          </div>
        </div>
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            try {
              if (!isGenuineHumanClick(e)) {
                e.preventDefault();
                return;
              }
              onUserClick();
            } catch {
              // Safe handler
            }
          }}
          className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#090B10] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>Open Smart Link Offer</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  // All other 7 formats (Social Bar, Native Banner, 160x300, 160x600, 320x50, 300x250, 468x60):
  // Execute real configured frontend script/container code — NO dummy placeholder boxes & NO Smart Link URL!
  const frameHeight =
    slot.formatId === 'banner_160x600'
      ? 600
      : slot.formatId === 'banner_160x300'
      ? 300
      : slot.formatId === 'banner_300x250'
      ? 250
      : slot.formatId === 'banner_468x60'
      ? 60
      : slot.formatId === 'banner_320x50'
      ? 50
      : slot.formatId === 'native_banner'
      ? 110
      : 78;

  return (
    <div
      data-config-slot={slot.configSlotName}
      className="rounded-xl bg-[#111624] border border-[#242E46] p-3 flex flex-col justify-between gap-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="px-1.5 py-0.5 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[10px] font-bold text-[#F5C542] shrink-0">
            Ads
          </span>
          <span className="text-xs font-semibold text-white truncate">{slot.title}</span>
        </div>
        <span className="text-[10px] font-mono text-slate-400 shrink-0">
          {slot.width && slot.height ? `${slot.width}x${slot.height}` : slot.formatName}
        </span>
      </div>

      <RealAdCodeSlotExecutor
        slotId={slot.slotId}
        formatId={slot.formatId}
        keyStr={slot.key}
        scriptSrc={slot.scriptSrc}
        containerId={slot.containerId}
        width={slot.width}
        height={slot.height}
        rawCodeSnippet={slot.rawCodeSnippet}
        slotLabel={slot.title}
        frameHeight={frameHeight}
        attachDirectDomContainer={
          (slot.formatId === 'native_banner' || slot.formatId === 'social_bar') &&
          slot.slotIndex === 1
        }
      />

      <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] font-mono text-slate-400">
        <span className="truncate">{slot.configSlotName}</span>
        <span className="text-emerald-300 shrink-0">Cycle #{refreshCycle + 1}</span>
      </div>
    </div>
  );
});

/**
 * 3. Dedicated "Watch Ads" Section on Home Screen
 */
export const WatchAdsSection: React.FC<{
  onNotify?: (msg: string) => void;
}> = React.memo(({ onNotify }) => {
  const [registry, setRegistry] = useState<AdsterraRegistryState>(() =>
    loadAdsterraRegistryState()
  );
  const [selectedFormatTab, setSelectedFormatTab] = useState<'all' | AdsterraFormatId>('all');
  const [refreshCycle, setRefreshCycle] = useState(0);
  const [secondsRemaining, setSecondsRemaining] = useState(15);
  const [autoRefreshActive, setAutoRefreshActive] = useState(true);
  const [configOpen, setConfigOpen] = useState(false);

  // 15-Second (15000ms) Smooth Display Auto-Refresh Timer with strict cleanup on unmount
  useEffect(() => {
    if (!autoRefreshActive) return;

    const tickInterval = window.setInterval(() => {
      try {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            setRefreshCycle((c) => c + 1);
            setRegistry(recordWatchAds15sRefreshCycle());
            return 15;
          }
          return prev - 1;
        });
      } catch {
        // Safe non-throwing timer guard
      }
    }, 1000);

    return () => {
      try {
        window.clearInterval(tickInterval);
      } catch {
        // Safe interval cleanup
      }
    };
  }, [autoRefreshActive]);

  const handleManualRefresh = useCallback(() => {
    try {
      setRefreshCycle((c) => c + 1);
      setSecondsRemaining(15);
      setRegistry(recordWatchAds15sRefreshCycle());
      onNotify?.('Watch Ads frontend slots refreshed (15s cycle reset).');
    } catch {
      // Safe manual refresh
    }
  }, [onNotify]);

  const handleGenuineUserClick = useCallback(() => {
    try {
      setRegistry(recordGenuineUserAdClick());
    } catch {
      // Safe click counter
    }
  }, []);

  const smartLinkCategories = useMemo(
    () => getSmartLinkCategories(registry.smartLinkUrl),
    [registry.smartLinkUrl]
  );

  const visibleFormatConfigs = useMemo(() => {
    if (selectedFormatTab === 'all') {
      return OrderedAdsterraFormatIds.map((id) => registry.formats[id]).filter(Boolean);
    }
    const single = registry.formats[selectedFormatTab];
    return single ? [single] : [];
  }, [registry.formats, selectedFormatTab]);

  const handleUpdateFormatField = (
    formatId: AdsterraFormatId,
    patch: Partial<AdsterraFormatConfig>
  ) => {
    try {
      const next: AdsterraRegistryState = {
        ...registry,
        formats: {
          ...registry.formats,
          [formatId]: {
            ...registry.formats[formatId],
            ...patch,
          },
        },
      };
      setRegistry(saveAdsterraRegistryState(next));
    } catch {
      // Safe config update
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Watch Ads Overview + 15-Second Auto-Refresh Timer Bar */}
      <div className="rounded-2xl bg-gradient-to-br from-[#121829] via-[#0F1422] to-[#151C30] border border-[#D4AF37]/45 p-4 sm:p-5 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[#F5C542] shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-display font-bold text-white">
                  Watch Ads · Direct Frontend Ad Slots &amp; Smart Link Categories
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>100% Real User Traffic · Direct Frontend Rendering</span>
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Native Banner, Banner Ads (160x300, 160x600, 320x50, 300x250, 468x60), and Social Bar render directly from their frontend script slots. Smart Link is strictly isolated to Smart Link slots and category buttons.
              </p>
            </div>
          </div>

          {/* 15-Second (15000ms) Auto-Refresh Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-[#0B0F1A] border border-cyan-500/40 flex items-center gap-2 text-xs">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-300">15s Auto-Refresh:</span>
              <span className="font-mono font-bold text-cyan-300 tabular-nums">
                {autoRefreshActive ? `${secondsRemaining}s` : 'PAUSED'}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                (Cycle #{refreshCycle + 1})
              </span>
            </div>

            <button
              type="button"
              onClick={() => setAutoRefreshActive((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                autoRefreshActive
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-200 hover:bg-amber-500/25'
                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/25'
              }`}
            >
              {autoRefreshActive ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause 15s Timer</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume 15s Timer</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleManualRefresh}
              className="px-3 py-1.5 rounded-xl bg-[#182238] hover:bg-[#22304F] border border-[#2E3E63] text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#F5C542]" />
              <span>Refresh Slots Now</span>
            </button>

            <button
              type="button"
              onClick={() => setConfigOpen((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-[#161C2C] hover:bg-[#1F283E] border border-[#2A3550] text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <Settings className="w-3.5 h-3.5 text-slate-300" />
              <span>Frontend Slot Config</span>
            </button>
          </div>
        </div>

        {/* All 8 Ad Formats Quick Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-2 border-t border-[#1F2940]">
          {OrderedAdsterraFormatIds.map((id) => {
            const fmt = registry.formats[id];
            const isSelected = selectedFormatTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() =>
                  setSelectedFormatTab((prev) => (prev === id ? 'all' : id))
                }
                className={`p-2 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-white'
                    : 'bg-[#0C111D] border-[#1E273D] hover:border-[#D4AF37]/45 text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold text-[#F5C542]">
                    #{fmt.orderNumber}
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-[9px] font-mono text-emerald-300">
                    {fmt.slotCount} slots
                  </span>
                </div>
                <div className="text-xs font-semibold text-white truncate mt-0.5">
                  {fmt.name}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {fmt.hindiLabel.split('—')[0].trim()}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Direct Frontend Ad Slot Configuration Registry */}
      {configOpen && (
        <div className="rounded-2xl bg-[#0E1320] border border-[#28334E] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5C542] flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5" />
                <span>Direct Frontend Ad Slot Config (No Backend Routing · Smart Link Strictly Isolated)</span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Paste or update the frontend script/code/URL for each format directly into its named config slot below. Smart Link is used only in <code className="text-emerald-300">FRONTEND_SLOT_2_SMART_LINK</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const reset = saveAdsterraRegistryState(
                  createDefaultAdsterraRegistryState()
                );
                setRegistry(reset);
                onNotify?.('Restored default frontend Adsterra slot codes for all 8 formats.');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#182236] hover:bg-[#222F4B] border border-[#2D3D5E] text-xs font-semibold text-slate-200"
            >
              Restore Default Slot Codes
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {OrderedAdsterraFormatIds.map((id) => {
              const fmt = registry.formats[id];
              const isSmartLink = id === 'smart_link';
              return (
                <div
                  key={id}
                  className="p-3 rounded-xl bg-[#131A2B] border border-[#222D46] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-white">
                        {fmt.orderNumber}. {fmt.name} ({fmt.hindiLabel.split('—')[0].trim()})
                      </span>
                      <div className="text-[10px] font-mono text-cyan-300">
                        {fmt.configSlotName}
                      </div>
                    </div>
                    <label className="flex items-center gap-1.5 text-[11px] text-emerald-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={fmt.enabled}
                        onChange={(e) =>
                          handleUpdateFormatField(id, { enabled: e.target.checked })
                        }
                      />
                      <span>Active</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">
                        Adsterra Unit Key
                      </label>
                      <input
                        type="text"
                        value={fmt.key}
                        onChange={(e) =>
                          handleUpdateFormatField(id, { key: e.target.value })
                        }
                        className="w-full bg-[#0A0E17] border border-[#26324D] rounded-lg px-2.5 py-1 text-[11px] font-mono text-cyan-300"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">
                        {isSmartLink ? 'Smart Link URL (Only in Smart Link)' : 'Direct Script Src URL'}
                      </label>
                      <input
                        type="text"
                        value={isSmartLink ? fmt.smartLinkUrl || '' : fmt.scriptSrc}
                        onChange={(e) =>
                          handleUpdateFormatField(
                            id,
                            isSmartLink
                              ? { smartLinkUrl: e.target.value, rawCodeSnippet: e.target.value }
                              : { scriptSrc: e.target.value }
                          )
                        }
                        className="w-full bg-[#0A0E17] border border-[#26324D] rounded-lg px-2.5 py-1 text-[11px] font-mono text-amber-200"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Frontend Slot Code Snippet ({fmt.configSlotName})
                    </label>
                    <textarea
                      rows={2}
                      value={fmt.rawCodeSnippet}
                      onChange={(e) =>
                        handleUpdateFormatField(id, { rawCodeSnippet: e.target.value })
                      }
                      className="w-full bg-[#0A0E17] border border-[#26324D] rounded-lg px-2.5 py-1.5 text-[10px] font-mono text-slate-200"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Section A: Smart Link Category Buttons (Exclusively where Smart Link URL is used) */}
      <section className="rounded-2xl bg-[#101523] border border-emerald-500/35 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm sm:text-base font-display font-bold text-white">
                2. Smart Link Categories (स्मार्ट लिंक — कैटेगरी बटन + Ads टैग के साथ)
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Smart Link (<code className="text-emerald-300">FRONTEND_SLOT_2_SMART_LINK</code>) is used exclusively in these category buttons and Smart Link slots—opening only on genuine user click.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-mono text-emerald-300">
            {smartLinkCategories.length} Smart Link Categories
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {smartLinkCategories.map((cat) => (
            <a
              key={cat.id}
              href={cat.smartLinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                try {
                  if (!isGenuineHumanClick(e)) {
                    e.preventDefault();
                    return;
                  }
                  handleGenuineUserClick();
                } catch {
                  // Safe click handler
                }
              }}
              className="group p-3 rounded-xl bg-[#151D30] hover:bg-[#1B2640] border border-[#263454] hover:border-emerald-400/60 transition-all flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white group-hover:text-emerald-200 truncate">
                    {cat.categoryName}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {cat.hindiSubtitle}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-[#D4AF37]/25 border border-[#D4AF37]/60 text-[10px] font-bold uppercase tracking-wider text-[#F5C542] shrink-0">
                  {cat.badgeText}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#202C46] text-[11px] text-emerald-300 font-semibold">
                <span className="truncate text-[10px] text-slate-400">
                  {cat.description}
                </span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Filter Bar for All 8 Adsterra Formats */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedFormatTab('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
            selectedFormatTab === 'all'
              ? 'bg-[#D4AF37] text-[#090B10]'
              : 'bg-[#141A29] text-slate-300 hover:text-white border border-[#242F49]'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>All 8 Formats (96 Slots)</span>
        </button>
        {OrderedAdsterraFormatIds.map((id) => {
          const fmt = registry.formats[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedFormatTab(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                selectedFormatTab === id
                  ? 'bg-[#D4AF37] text-[#090B10]'
                  : 'bg-[#141A29] text-slate-300 hover:text-white border border-[#242F49]'
              }`}
            >
              <span>
                {fmt.orderNumber}. {fmt.name}
              </span>
              <span className="text-[10px] opacity-80">({fmt.slotCount})</span>
            </button>
          );
        })}
      </div>

      {/* Section B: Direct Frontend Slot Previews for All 8 Formats (12 Slots per Format) */}
      <div className="space-y-6">
        {visibleFormatConfigs.map((fmt) => {
          const slots = buildFormatSlotsForWatchAds(fmt, refreshCycle);
          const gridColsClass =
            fmt.id === 'banner_160x300' || fmt.id === 'banner_160x600'
              ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
              : fmt.id === 'banner_300x250'
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

          return (
            <section
              key={fmt.id}
              className="rounded-2xl bg-[#0F1421] border border-[#222B42] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1D263B]">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[10px] font-bold text-[#F5C542]">
                      Format #{fmt.orderNumber} · {fmt.configSlotName}
                    </span>
                    <h3 className="text-sm sm:text-base font-display font-bold text-white">
                      {fmt.name} ({fmt.hindiLabel})
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {fmt.placementNote} · Showing {slots.length} direct frontend slots (15s auto-refresh cycle #{refreshCycle + 1})
                  </p>
                </div>

                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Key: {fmt.key.slice(0, 12)}...</span>
                </div>
              </div>

              <div className={`grid ${gridColsClass} gap-3`}>
                {slots.map((slot) => (
                  <WatchAdsSlotCard
                    key={slot.slotId}
                    slot={slot}
                    refreshCycle={refreshCycle}
                    onUserClick={handleGenuineUserClick}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
});
