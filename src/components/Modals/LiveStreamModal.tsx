import React, { useRef, useState } from 'react';
import { CheckCircle2, ImagePlus, KeyRound, Radio, UserCheck, X, Youtube } from 'lucide-react';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { StreamingApiConfig } from '../../types/object';

const PLATFORMS: Array<{ id: StreamingApiConfig['platform']; label: string }> = [
  { id: 'youtube', label: 'YouTube' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' },
];

const API_MODES: Array<{ id: StreamingApiConfig['apiMode']; label: string; hint: string }> = [
  { id: 'none', label: 'No API', hint: 'Local broadcast preview' },
  { id: 'quick', label: 'Quick API', hint: 'Built-in stream relay' },
  { id: 'custom', label: 'Enter API', hint: 'Custom Key & RTMP URL' },
];

export const LiveStreamModal: React.FC = () => {
  const thumbFileRef = useRef<HTMLInputElement | null>(null);

  const objId = useRuntimeStore((s) => s.liveStreamModalObjId);
  const setObjId = useRuntimeStore((s) => s.setLiveStreamModalObjId);
  const isStreaming = useRuntimeStore((s) => s.isStreaming);
  const setStreamingState = useRuntimeStore((s) => s.setStreamingState);
  const showToast = useRuntimeStore((s) => s.showToast);

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const projectScenes = useSceneStore((s) => s.project.scenes);
  const updateObject = useSceneStore((s) => s.updateObject);

  const youtubeAccount = usePlatformStore((s) => s.youtubeAccount);
  const updateYouTubeAccount = usePlatformStore((s) => s.updateYouTubeAccount);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);

  const obj = objId
    ? activeScene.objects.find((o) => o.id === objId) ??
      projectScenes.flatMap((s) => s.objects).find((o) => o.id === objId)
    : undefined;

  const initialCfg: StreamingApiConfig = obj?.streamingConfig ?? {
    apiMode: 'quick',
    platform: 'youtube',
    apiKey: '',
    endpointUrl: '',
  };

  const [platform, setPlatform] = useState<StreamingApiConfig['platform']>(initialCfg.platform);
  const [apiMode, setApiMode] = useState<StreamingApiConfig['apiMode']>(initialCfg.apiMode);
  const [apiKey, setApiKey] = useState(initialCfg.apiKey ?? '');
  const [endpointUrl, setEndpointUrl] = useState(initialCfg.endpointUrl ?? '');

  const [title, setTitle] = useState(
    youtubeAccount.lastStreamTitle || 'Playing Dark Create Live!'
  );
  const [description, setDescription] = useState(
    youtubeAccount.lastStreamDescription || 'Live gameplay built in Dark Create 2D + 3D Studio.'
  );
  const [thumbnail, setThumbnail] = useState(youtubeAccount.lastStreamThumbnail || '');
  const [hashtags, setHashtags] = useState(
    youtubeAccount.lastStreamHashtags || '#DarkCreate #IndieGame #LivePlay'
  );
  const [streamLink, setStreamLink] = useState(
    youtubeAccount.lastStreamLink || 'https://darkcreate.netlify.app/play'
  );

  const [connectPopupOpen, setConnectPopupOpen] = useState(false);
  const [channelInput, setChannelInput] = useState(youtubeAccount.channelName);
  const [emailInput, setEmailInput] = useState(
    youtubeAccount.email || creatorProfile.email || 'loversfreefire12244@gmail.com'
  );

  if (!objId) return null;

  const persistStreamingConfig = (nextCfg: StreamingApiConfig) => {
    if (obj) {
      updateObject(obj.id, { streamingConfig: nextCfg });
    }
  };

  const handleThumbnailPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setThumbnail(String(reader.result));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleConnectAccountSave = () => {
    const cleanChannel = channelInput.trim() || 'Dark Create Gaming';
    const cleanEmail = emailInput.trim() || creatorProfile.email;
    updateYouTubeAccount({
      connected: true,
      channelName: cleanChannel,
      channelHandle: `@${cleanChannel.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      email: cleanEmail,
    });
    setConnectPopupOpen(false);
    showToast(`Connected YouTube channel "${cleanChannel}" (${cleanEmail}).`);
  };

  const handleStartLiveStream = () => {
    if (apiMode === 'custom' && !apiKey.trim()) {
      showToast('Enter your API / Stream Key or select Quick API / No API.');
      return;
    }

    const finalCfg: StreamingApiConfig = {
      platform,
      apiMode,
      apiKey: apiKey.trim(),
      endpointUrl: endpointUrl.trim(),
    };
    persistStreamingConfig(finalCfg);

    updateYouTubeAccount({
      lastStreamTitle: title.trim(),
      lastStreamDescription: description.trim(),
      lastStreamThumbnail: thumbnail,
      lastStreamHashtags: hashtags.trim(),
      lastStreamLink: streamLink.trim(),
    });

    setStreamingState(true, platform, title.trim() || 'Dark Create Live');
    useRuntimeStore
      .getState()
      .addLog(
        'event',
        'Live Stream',
        `Started ${platform.toUpperCase()} live broadcast (${apiMode.toUpperCase()}): "${title.trim()}"`
      );
    showToast(`LIVE on ${platform.toUpperCase()} · ${title.trim()}`);
    setObjId(null);
  };

  const handleStopStream = () => {
    setStreamingState(false, null, '');
    showToast('Live stream ended.');
    setObjId(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <input
        ref={thumbFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleThumbnailPick}
      />

      <div className="w-full max-w-lg max-h-[92vh] rounded-2xl bg-[#121620] border border-[#2A334A] shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-[#21283A] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-rose-400" />
              <span>Live Play &amp; Streaming Setup</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Stream gameplay live to YouTube, Instagram, or Facebook
            </p>
          </div>
          <button
            type="button"
            onClick={() => setObjId(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Platform Selector */}
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
              Target Platform
            </div>
            <div className="grid grid-cols-3 gap-2">
              {PLATFORMS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlatform(p.id)}
                  className={`py-2 rounded-lg border font-semibold transition-colors ${
                    platform === p.id
                      ? 'bg-rose-600/20 border-rose-500 text-white'
                      : 'bg-[#171C2A] border-[#262F44] text-slate-400 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* API Connection Mode */}
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
              API Mode
            </div>
            <div className="grid grid-cols-3 gap-2">
              {API_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setApiMode(m.id)}
                  className={`p-2 rounded-lg border text-left transition-colors ${
                    apiMode === m.id
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#171C2A] border-[#262F44] text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-semibold">{m.label}</div>
                  <div className="text-[10px] text-slate-400 truncate">{m.hint}</div>
                </button>
              ))}
            </div>

            {apiMode === 'custom' && (
              <div className="mt-2.5 p-3 rounded-xl bg-[#0D1017] border border-[#22293A] space-y-2">
                <label className="block">
                  <span className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                    <KeyRound className="w-3 h-3 text-amber-400" />
                    <span>{platform.toUpperCase()} Stream / API Key</span>
                  </span>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Paste stream key or API token..."
                    className="w-full bg-[#151B28] border border-[#283249] rounded-lg px-2.5 py-1.5 text-slate-100 outline-none focus:border-blue-500"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-400 block mb-1">
                    RTMP / API Endpoint URL (Optional)
                  </span>
                  <input
                    type="text"
                    value={endpointUrl}
                    onChange={(e) => setEndpointUrl(e.target.value)}
                    placeholder={`rtmps://a.rtmp.${platform}.com/live2`}
                    className="w-full bg-[#151B28] border border-[#283249] rounded-lg px-2.5 py-1.5 text-slate-100 outline-none focus:border-blue-500"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Account Connection Hook */}
          <div className="p-3 rounded-xl bg-[#161B27] border border-[#252E44] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Youtube className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="truncate">
                  {youtubeAccount.connected
                    ? youtubeAccount.channelName
                    : 'Connect Creator Account'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {youtubeAccount.connected
                  ? `${youtubeAccount.channelHandle} · ${youtubeAccount.email}`
                  : 'Link Gmail / Channel once to reuse on future streams'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConnectPopupOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 flex items-center gap-1 ${
                youtubeAccount.connected
                  ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-200'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              {youtubeAccount.connected ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Switch</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Connect Account</span>
                </>
              )}
            </button>
          </div>

          {connectPopupOpen && (
            <div className="p-3.5 rounded-xl bg-[#0D111A] border border-blue-500/40 space-y-2.5">
              <div className="font-semibold text-blue-200">
                Select / Link Channel Account
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] text-slate-400 block mb-1">Channel Name</span>
                  <input
                    type="text"
                    value={channelInput}
                    onChange={(e) => setChannelInput(e.target.value)}
                    className="w-full bg-[#161C29] border border-[#2A344D] rounded-lg px-2.5 py-1.5 text-white outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-400 block mb-1">Gmail / Account</span>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full bg-[#161C29] border border-[#2A344D] rounded-lg px-2.5 py-1.5 text-white outline-none"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConnectPopupOpen(false)}
                  className="px-3 py-1 rounded-lg bg-[#1A202F] text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConnectAccountSave}
                  className="px-3 py-1 rounded-lg bg-blue-600 text-white font-semibold"
                >
                  Save &amp; Connect
                </button>
              </div>
            </div>
          )}

          {/* Go Live Details (Title, Description, Thumbnail, Hashtags, Link) */}
          <div className="space-y-2.5">
            <label className="block">
              <span className="text-[11px] text-slate-400 block mb-1">Stream Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter broadcast title..."
                className="w-full bg-[#0D1017] border border-[#22293A] rounded-lg px-2.5 py-2 text-slate-100 outline-none focus:border-rose-500"
              />
            </label>

            <label className="block">
              <span className="text-[11px] text-slate-400 block mb-1">Description</span>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-[#0D1017] border border-[#22293A] rounded-lg px-2.5 py-1.5 text-slate-100 outline-none focus:border-rose-500 resize-none"
              />
            </label>

            <div className="flex items-center gap-3">
              <div className="w-24 h-14 rounded-lg bg-[#0D1017] border border-[#22293A] overflow-hidden flex items-center justify-center shrink-0">
                {thumbnail ? (
                  <img
                    src={thumbnail}
                    alt="Stream thumbnail"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] text-slate-500">No Thumb</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => thumbFileRef.current?.click()}
                className="flex-1 py-2 px-3 rounded-lg bg-[#1A202F] hover:bg-[#232B3E] border border-[#2C364D] text-slate-200 font-medium flex items-center justify-center gap-1.5"
              >
                <ImagePlus className="w-3.5 h-3.5 text-purple-400" />
                <span>Open File → Select Thumbnail</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-[11px] text-slate-400 block mb-1">Hashtags</span>
                <input
                  type="text"
                  value={hashtags}
                  onChange={(e) => setHashtags(e.target.value)}
                  className="w-full bg-[#0D1017] border border-[#22293A] rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400 block mb-1">Stream / Game Link</span>
                <input
                  type="text"
                  value={streamLink}
                  onChange={(e) => setStreamLink(e.target.value)}
                  className="w-full bg-[#0D1017] border border-[#22293A] rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#21283A] bg-[#0E121A] flex items-center justify-between gap-2">
          {isStreaming ? (
            <button
              type="button"
              onClick={handleStopStream}
              className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-semibold"
            >
              Stop Broadcast
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setObjId(null)}
              className="px-4 py-2 rounded-lg bg-[#1A202F] text-slate-300 hover:text-white"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleStartLiveStream}
            className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold flex items-center gap-1.5"
          >
            <Radio className="w-4 h-4" />
            <span>{isStreaming ? 'Update Live Stream' : 'Start Streaming'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
