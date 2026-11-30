import React, { useState, useEffect } from 'react';
import {
  formatPlaybackClock,
  formatRemainingTime,
  getProgressPercent,
} from '../../utils/continueWatching';

const optimizeCardImage = (url, targetSize) => {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('https://image.tmdb.org/t/p/')) {
    return url.replace(/\/t\/p\/(original|w1280|w780|w500)\//, `/t/p/${targetSize}/`);
  }
  return url;
};

const formatUpdatedAgo = (updatedAt) => {
  const ts = Number(updatedAt);
  if (!ts || !Number.isFinite(ts)) return '';
  const diffMs = Math.max(0, Date.now() - ts);
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

function ContinueWatchingCard({ item, onResume, onOpenDetails, onRemove }) {
  const rawBackdrop = item?.backdrop || item?.image || item?.poster || '';
  const rawPoster = item?.poster || item?.image || '';

  const primaryImage = optimizeCardImage(rawBackdrop, 'w780');
  const fallbackPoster = optimizeCardImage(rawPoster, 'w185');
  const backdropFallback = optimizeCardImage(rawPoster, 'w500');

  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    setUseFallback(false);
  }, [rawBackdrop, rawPoster]);

  const displayImage = !useFallback && primaryImage ? primaryImage : backdropFallback;

  const isTv = item?.type === 'tv';
  const duration = Number(item?.duration) || 0;
  const currentTime = Number(item?.currentTime) || 0;
  const progressPercent = getProgressPercent(item);
  const visualBarWidth =
    progressPercent > 0 ? Math.min(100, Math.max(2, progressPercent)) : 0;

  const remainingLabel = formatRemainingTime(currentTime, duration, item?.ended);
  const clockLabel =
    duration > 0
      ? `${formatPlaybackClock(currentTime)} / ${formatPlaybackClock(duration)}`
      : '';
  const updatedLabel = formatUpdatedAgo(item?.updatedAt || item?.lastWatched);

  const episodeLabel = isTv
    ? `S${item.season || 1} E${item.episode || 1}`
    : 'Movie';

  return (
    <div className="shrink-0 group">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onResume?.(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onResume?.(item);
          }
        }}
        title={`Resume ${item?.title || 'playback'}`}
        className="
          relative w-[236px] sm:w-[272px] md:w-[300px] lg:w-[320px] 
          rounded-xl overflow-hidden cursor-pointer select-none
          bg-[#0d0d15] border border-white/10 shadow-md
          active:scale-[0.98]
          md:transition-transform md:duration-200 md:ease-out
          md:hover:scale-[1.03] md:hover:z-30 md:hover:border-white/25 md:hover:shadow-[0_18px_36px_-8px_rgba(0,0,0,0.85)]
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]
        "
      >
        {/* 16:9 Widescreen Backdrop */}
        <div className="relative aspect-video w-full overflow-hidden bg-[#101018]">
          {displayImage && (
            <img
              src={displayImage}
              alt={item?.title || 'Continue watching'}
              loading="lazy"
              decoding="async"
              draggable="false"
              onError={() => {
                if (!useFallback && backdropFallback && displayImage !== backdropFallback) {
                  setUseFallback(true);
                }
              }}
              className="w-full h-full object-cover object-center md:transition-transform md:duration-300 md:group-hover:scale-105"
            />
          )}

          {/* Lightweight Gradient Scrim */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090f] via-black/20 to-black/35" />

          {/* Top-Left Season / Type + Remaining Time Tags */}
          <div className="pointer-events-none absolute top-2 left-2 sm:top-2.5 sm:left-2.5 flex items-center gap-1.5 max-w-[calc(100%-3rem)]">
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase border ${
                isTv
                  ? 'bg-black/80 text-white border-white/15'
                  : 'bg-[#E50914]/90 text-white border-[#E50914]/40'
              }`}
            >
              {episodeLabel}
            </span>
            {remainingLabel && (
              <span className="truncate px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/80 text-gray-200 border border-white/10">
                {remainingLabel}
              </span>
            )}
          </div>

          {/* Top-Right Remove Button (32px tap target on mobile, hover-revealed on desktop) */}
          <button
            type="button"
            onClick={(e) => onRemove?.(e, item)}
            aria-label={`Remove ${item?.title || 'item'} from Continue Watching`}
            title="Remove from Continue Watching"
            className="
              absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-10
              w-8 h-8 md:w-7 md:h-7 rounded-full
              bg-black/85 text-gray-200 border border-white/15
              flex items-center justify-center
              active:scale-90 active:bg-[#E50914] active:text-white
              md:opacity-0 md:group-hover:opacity-100
              md:hover:bg-[#E50914] md:hover:text-white md:hover:border-[#E50914]
              md:transition-opacity md:duration-150 cursor-pointer
            "
          >
            <i className="fa-solid fa-xmark text-xs" />
          </button>

          {/* Center Resume Play Icon */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              className="
                w-10 h-10 sm:w-11 sm:h-11 rounded-full
                bg-black/75 border border-white/25
                flex items-center justify-center shadow-lg
                md:transition-all md:duration-200
                md:group-hover:bg-[#E50914] md:group-hover:border-[#E50914] md:group-hover:scale-110
              "
            >
              <i className="fa-solid fa-play text-white text-xs sm:text-sm ml-0.5" />
            </div>
          </div>

          {/* Real Timecode Pill Bottom-Right */}
          {clockLabel && (
            <div className="pointer-events-none absolute bottom-2 right-2 sm:bottom-2.5 sm:right-2.5 px-1.5 py-0.5 rounded bg-black/85 border border-white/10 text-[10px] font-mono text-gray-200">
              {clockLabel}
            </div>
          )}

          {/* Real Playback Progress Bar */}
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 bg-white/20">
            <div
              className="h-full bg-[#E50914]"
              style={{ width: `${visualBarWidth}%` }}
            />
          </div>
        </div>

        {/* Bottom Metadata Row (Poster + Title + Subtitle + Info Trigger) */}
        <div className="px-2.5 py-2 sm:px-3 sm:py-2.5 bg-[#0b0b12] flex items-center gap-2 sm:gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-semibold text-white truncate tracking-wide">
              {item?.title || 'Untitled'}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-gray-400 truncate">
              {isTv ? (
                <span className="text-gray-300 font-medium">
                  Season {item.season || 1}, Ep {item.episode || 1}
                </span>
              ) : (
                <span>
                  {progressPercent > 0 ? `${Math.round(progressPercent)}% watched` : 'Resume'}
                </span>
              )}
              {updatedLabel && (
                <>
                  <span className="text-gray-600">•</span>
                  <span className="truncate">{updatedLabel}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetails?.(item);
            }}
            aria-label={`Details for ${item?.title || 'title'}`}
            title="Episodes & Details"
            className="
              w-8 h-8 md:w-7 md:h-7 rounded-full shrink-0
              bg-white/[0.08] border border-white/10 text-gray-300
              flex items-center justify-center
              active:scale-90 active:bg-white/20
              md:hover:bg-white/15 md:hover:text-white
              md:transition-colors cursor-pointer
            "
          >
            <i className="fa-solid fa-circle-info text-xs" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default React.memo(ContinueWatchingCard);
