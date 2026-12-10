import React, { useState } from 'react';
import { Megaphone } from 'lucide-react';
import { getAutoCropContainerStyle } from '../../services/AdRegistryService';
import type { AdFormatType } from '../../types/scene';

interface AutoCroppedAdMediaProps {
  format?: AdFormatType;
  photoUrl?: string;
  videoUrl?: string;
  title?: string;
  className?: string;
  compact?: boolean;
  controls?: boolean;
}

export const AutoCroppedAdMedia: React.FC<AutoCroppedAdMediaProps> = ({
  format = 'banner',
  photoUrl,
  videoUrl,
  title = 'Sponsored Ad',
  className = '',
  compact = false,
  controls = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const spec = getAutoCropContainerStyle(format);
  const hasVideo = Boolean(videoUrl && !videoFailed);
  const hasPhoto = Boolean(photoUrl && !imgFailed);

  return (
    <div
      style={compact ? undefined : { aspectRatio: spec.aspectRatioCss }}
      className={`relative w-full overflow-hidden rounded-lg bg-[#090C14] border border-[#242D42] flex items-center justify-center ${
        compact ? 'h-12 w-16' : `${spec.maxHeightClass}`
      } ${className}`}
    >
      {hasVideo ? (
        <video
          key={videoUrl}
          src={videoUrl}
          autoPlay
          muted
          loop
          playsInline
          controls={controls}
          onError={() => setVideoFailed(true)}
          className="w-full h-full object-cover object-center"
        />
      ) : hasPhoto ? (
        <img
          src={photoUrl}
          alt={title}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-1 p-3 text-center">
          <Megaphone className="w-5 h-5 text-[#F5C542]" />
          {!compact && (
            <span className="text-[10px] font-medium text-slate-400">
              {spec.formatHint}
            </span>
          )}
        </div>
      )}

      {!compact && hasVideo && hasPhoto && photoUrl && (
        <img
          src={photoUrl}
          alt=""
          className="absolute bottom-2 right-2 w-12 h-8 rounded object-cover border border-white/25 shadow-lg pointer-events-none"
        />
      )}
    </div>
  );
};
