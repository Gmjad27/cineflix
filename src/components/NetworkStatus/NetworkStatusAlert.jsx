import React from 'react';
import { useNetworkStatus } from '../../context/NetworkContext';

const STATUS_CONFIG = {
  offline: {
    title: "You're offline",
    description: 'Check your internet connection.',
    icon: 'fa-wifi-slash',
    accent: 'text-[#E50914]',
    surface: 'bg-[#180b0e]/95 border-red-500/25',
  },

  online: {
    title: 'Back online',
    description: 'Your connection has been restored.',
    icon: 'fa-circle-check',
    accent: 'text-emerald-400',
    surface: 'bg-[#0b1912]/95 border-emerald-500/25',
  },

  weak: {
    title: 'Slow connection',
    description: 'Playback may buffer.',
    icon: 'fa-gauge-simple-low',
    accent: 'text-amber-400',
    surface: 'bg-[#1a140b]/95 border-amber-500/25',
  },
};

const NetworkStatusAlert = () => {
  const {
    isOnline,
    isWeak,
    wasOffline,
    downlink,
    effectiveType,
    isChecking,
    weakDismissed,
    dismissWeakWarning,
    checkConnection,
  } = useNetworkStatus();

  // Resolve current network status
  const status = !isOnline
    ? 'offline'
    : wasOffline
      ? 'online'
      : isWeak && !weakDismissed
        ? 'weak'
        : null;

  if (!status) return null;

  const config = STATUS_CONFIG[status];

  const networkLabel =
    Number(downlink) > 0
      ? `${downlink} Mbps`
      : effectiveType && effectiveType !== 'unknown'
        ? effectiveType.toUpperCase()
        : '';

  const description =
    status === 'weak' && networkLabel
      ? `${networkLabel} · ${config.description}`
      : config.description;

  return (
    <aside
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="
        fixed top-16 md:top-20
        left-1/2 -translate-x-1/2
        z-[9990]
        w-[calc(100%-24px)] max-w-md
        motion-safe:animate-in
        motion-safe:fade-in
        motion-safe:slide-in-from-top-2
      "
    >
      <div
        className={`
          flex items-center gap-3
          px-3.5 py-3 sm:px-4
          rounded-xl border
          backdrop-blur-xl
          shadow-[0_8px_24px_rgba(0,0,0,0.35)]
          ${config.surface}
        `}
      >
        {/* Status Icon */}
        <div
          aria-hidden="true"
          className={`
            flex items-center justify-center
            w-8 h-8 shrink-0
            ${config.accent}
          `}
        >
          <i className={`fa-solid ${config.icon} text-lg`} />
        </div>

        {/* Status Information */}
        <div className="flex-1 min-w-0">
          <p className="
            text-[13px] sm:text-sm
            font-semibold text-gray-100
            leading-tight
          ">
            {config.title}
          </p>

          <p className="
            mt-1 text-[11px] sm:text-xs
            text-gray-400 leading-snug
          ">
            {description}
          </p>
        </div>

        {/* Offline Retry Button */}
        {status === 'offline' && (
          <button
            type="button"
            onClick={() => checkConnection()}
            disabled={isChecking}
            aria-label="Retry internet connection"
            className="
              flex items-center justify-center gap-1.5
              shrink-0 px-3 py-2
              rounded-lg bg-[#E50914]
              text-xs font-semibold text-white
              transition-colors cursor-pointer
              active:scale-95
              disabled:opacity-50
              disabled:cursor-not-allowed
              focus-visible:outline-none
              focus-visible:ring-2 focus-visible:ring-red-400
              [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#c90812]
            "
          >
            <i
              aria-hidden="true"
              className={`
                fa-solid fa-arrows-rotate text-[10px]
                ${isChecking ? 'motion-safe:animate-spin' : ''}
              `}
            />

            {isChecking ? 'Checking' : 'Retry'}
          </button>
        )}

        {/* Back Online Indicator */}
        {status === 'online' && (
          <i
            aria-hidden="true"
            className="fa-solid fa-wifi text-xs text-emerald-400 shrink-0"
          />
        )}

        {/* Weak Connection Actions */}
        {status === 'weak' && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => checkConnection()}
              disabled={isChecking}
              aria-label="Test connection"
              title="Test connection"
              className="
                flex items-center justify-center
                w-9 h-9 rounded-lg
                text-amber-400
                transition-colors cursor-pointer
                active:scale-95
                disabled:opacity-50
                disabled:cursor-not-allowed
                focus-visible:outline-none
                focus-visible:ring-2 focus-visible:ring-amber-400
                [@media(hover:hover)_and_(pointer:fine)]:hover:bg-amber-500/10
              "
            >
              <i
                aria-hidden="true"
                className={`
                  fa-solid fa-arrows-rotate text-xs
                  ${isChecking ? 'motion-safe:animate-spin' : ''}
                `}
              />
            </button>

            <button
              type="button"
              onClick={dismissWeakWarning}
              aria-label="Dismiss weak connection warning"
              title="Dismiss"
              className="
                flex items-center justify-center
                w-9 h-9 rounded-lg
                text-gray-400
                transition-colors cursor-pointer
                active:scale-95
                focus-visible:outline-none
                focus-visible:ring-2 focus-visible:ring-amber-400
                [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/10
              "
            >
              <i
                aria-hidden="true"
                className="fa-solid fa-xmark text-sm"
              />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export default React.memo(NetworkStatusAlert);