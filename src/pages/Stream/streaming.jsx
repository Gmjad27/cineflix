import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import {
  saveContinueWatching,
  markEpisodeWatched,
  getWatchedEpisodes,
  updateContinueWatchingProgress,
  getSavedPlayback,
  getContinueWatchingItem,
  getHistoryKey,
  formatPlaybackClock,
} from '../../utils/continueWatching';
import { fetchTMDBDetails, fetchTMDBSeasonDetails } from '../../content/tmdb';
import { PlayerSkeleton } from '../../components/Skeleton/Skeleton';
import { useNetworkStatus } from '../../context/NetworkContext';
import { getWatchPath } from '../../utils/watchNavigation';

const Streaming = () => {
  const { tmdbId, season: urlSeason, episode: urlEpisode } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isOnline, isWeak, isChecking, checkConnection, downlink } = useNetworkStatus();

  const state = location.state || {};
  const isTvShow = Boolean(urlSeason && urlEpisode);
  const mediaType = isTvShow ? 'tv' : (state.type || 'movie');

  const currentSeason = isTvShow ? Math.max(1, Number(urlSeason) || 1) : undefined;
  const currentEpisode = isTvShow ? Math.max(1, Number(urlEpisode) || 1) : undefined;

  const [streamLoaded, setStreamLoaded] = useState(false);
  const [playerKey, setPlayerKey] = useState(0);
  const [browseSeason, setBrowseSeason] = useState(() => currentSeason || 1);
  const [seasonLoading, setSeasonLoading] = useState(false);
  const [episodeFilter, setEpisodeFilter] = useState('');

  // Reuse Watch.jsx episodes/season data passed via router state to avoid duplicate TMDB calls
  const [episodesMap, setEpisodesMap] = useState(() => state.episodes || null);
  const [seasonCache, setSeasonCache] = useState(() => state.seasonEpisodes || {});

  const [watchedEpisodes, setWatchedEpisodes] = useState(() => getWatchedEpisodes(tmdbId));
  const [resumeLabel, setResumeLabel] = useState('');
  const [playbackStats, setPlaybackStats] = useState({ currentTime: 0, duration: 0, ended: false });
  const [upNextDismissed, setUpNextDismissed] = useState(false);
  const [upNextCountdown, setUpNextCountdown] = useState(null);

  const iframeRef = useRef(null);

  const existingEntry = useMemo(
    () => getContinueWatchingItem(mediaType, tmdbId),
    [mediaType, tmdbId]
  );

  const [mediaMeta, setMediaMeta] = useState(() => ({
    title: state.title || existingEntry?.title || 'Untitled',
    episodeName: state.episodeName || existingEntry?.episodeName || '',
    backdrop: state.backdrop || state.image || existingEntry?.backdrop || '',
    poster: state.poster || state.image || existingEntry?.poster || '',
    image: state.backdrop || state.image || state.poster || existingEntry?.image || '',
  }));
  const mediaMetaRef = useRef(mediaMeta);
  mediaMetaRef.current = mediaMeta;

  // Reset per-episode transient UI and merge newly passed Watch state
  useEffect(() => {
    if (state.episodes) {
      setEpisodesMap(state.episodes);
    }
    if (state.seasonEpisodes) {
      setSeasonCache((prev) => ({ ...prev, ...state.seasonEpisodes }));
    }
    setStreamLoaded(false);
    setResumeLabel('');
    setPlaybackStats({ currentTime: 0, duration: 0, ended: false });
    setUpNextDismissed(false);
    setUpNextCountdown(null);
    if (isTvShow && currentSeason) {
      setBrowseSeason(currentSeason);
    }
    setWatchedEpisodes(getWatchedEpisodes(tmdbId));
  }, [tmdbId, currentSeason, currentEpisode, isTvShow]);

  // Only fetch TMDB details if NOT already provided via Watch.jsx state
  useEffect(() => {
    if (!tmdbId) return undefined;

    const hasMeta = Boolean(
      (state.title || existingEntry?.title) &&
      (state.backdrop || existingEntry?.backdrop || state.image) &&
      (state.poster || existingEntry?.poster || state.image)
    );
    const needsEpisodesMap = isTvShow && !episodesMap;

    if (hasMeta && !needsEpisodesMap) {
      setMediaMeta((prev) => ({
        title: state.title || existingEntry?.title || prev.title,
        episodeName: state.episodeName || existingEntry?.episodeName || prev.episodeName,
        backdrop: state.backdrop || existingEntry?.backdrop || state.image || prev.backdrop,
        poster: state.poster || existingEntry?.poster || state.image || prev.poster,
        image: state.backdrop || existingEntry?.backdrop || state.image || prev.image,
      }));
      return undefined;
    }

    let active = true;
    fetchTMDBDetails(mediaType, tmdbId)
      .then((details) => {
        if (!active || !details) return;
        if (isTvShow && details.episodes) {
          setEpisodesMap((prev) => prev || details.episodes);
        }
        setMediaMeta((prev) => ({
          title: details.title || prev.title || 'Untitled',
          episodeName: state.episodeName || prev.episodeName || '',
          backdrop: state.backdrop || existingEntry?.backdrop || details.backdrop || details.mbg || prev.backdrop || '',
          poster: state.poster || existingEntry?.poster || details.poster || details.mbg || prev.poster || '',
          image: state.backdrop || details.backdrop || details.mbg || details.poster || prev.image || '',
        }));
      })
      .catch(() => { });

    return () => {
      active = false;
    };
  }, [tmdbId, mediaType, isTvShow, episodesMap, existingEntry, state.title, state.episodeName, state.backdrop, state.poster, state.image]);

  // Fetch season episodes only when browsing a season not already cached from Watch.jsx
  useEffect(() => {
    if (!isTvShow || !tmdbId || !browseSeason) return undefined;
    if (Array.isArray(seasonCache[browseSeason]) && seasonCache[browseSeason].length > 0) {
      return undefined;
    }

    let active = true;
    setSeasonLoading(true);
    fetchTMDBSeasonDetails(tmdbId, browseSeason)
      .then((payload) => {
        if (active && Array.isArray(payload?.episodes)) {
          setSeasonCache((prev) => ({ ...prev, [browseSeason]: payload.episodes }));
        }
      })
      .catch(() => { })
      .finally(() => {
        if (active) setSeasonLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isTvShow, tmdbId, browseSeason, seasonCache]);

  // Save Continue Watching & Watched Episode on episode open / metadata update
  useEffect(() => {
    if (!tmdbId) return;

    saveContinueWatching({
      tmdbId,
      type: mediaType,
      streamId: isTvShow ? `${tmdbId}/${currentSeason}/${currentEpisode}` : String(tmdbId),
      title: mediaMetaRef.current.title || 'Untitled',
      episodeName: mediaMetaRef.current.episodeName || '',
      backdrop: mediaMetaRef.current.backdrop || '',
      poster: mediaMetaRef.current.poster || '',
      image: mediaMetaRef.current.image || '',
      season: isTvShow ? currentSeason : undefined,
      episode: isTvShow ? currentEpisode : undefined,
    });

    if (isTvShow && currentSeason && currentEpisode) {
      markEpisodeWatched(tmdbId, currentSeason, currentEpisode);
      setWatchedEpisodes(getWatchedEpisodes(tmdbId));
    }
  }, [tmdbId, mediaType, currentSeason, currentEpisode, isTvShow, mediaMeta.title, mediaMeta.backdrop, mediaMeta.poster]);

  // Resolve seasons list & Next / Prev episode targets
  const seasonList = useMemo(() => {
    if (!isTvShow) return [];
    const keys = Object.keys(episodesMap || {})
      .map((k) => Number(String(k).replace('s', '')))
      .filter((n) => Number.isFinite(n) && n > 0)
      .sort((a, b) => a - b);
    return keys.length > 0 ? keys : [currentSeason || 1];
  }, [isTvShow, episodesMap, currentSeason]);

  const currentSeasonMaxEp = useMemo(() => {
    if (!isTvShow) return 0;
    const cachedCount = Array.isArray(seasonCache[currentSeason])
      ? seasonCache[currentSeason].length
      : 0;
    const mapCount = Number(episodesMap?.[`s${currentSeason}`]) || 0;
    return Math.max(cachedCount, mapCount, currentEpisode || 1);
  }, [isTvShow, seasonCache, episodesMap, currentSeason, currentEpisode]);

  const nextTarget = useMemo(() => {
    if (!isTvShow || !currentSeason || !currentEpisode) return null;
    if (currentEpisode < currentSeasonMaxEp) {
      const nextNum = currentEpisode + 1;
      const nextEpInfo = Array.isArray(seasonCache[currentSeason])
        ? seasonCache[currentSeason].find((ep) => Number(ep.number) === nextNum)
        : null;
      return {
        season: currentSeason,
        episode: nextNum,
        name: nextEpInfo?.name || `Episode ${nextNum}`,
        image: nextEpInfo?.image || '',
      };
    }
    const idx = seasonList.indexOf(currentSeason);
    if (idx !== -1 && idx + 1 < seasonList.length) {
      const nextSeason = seasonList[idx + 1];
      return {
        season: nextSeason,
        episode: 1,
        name: `Season ${nextSeason} · Episode 1`,
        image: '',
      };
    }
    return null;
  }, [isTvShow, currentSeason, currentEpisode, currentSeasonMaxEp, seasonCache, seasonList]);

  const prevTarget = useMemo(() => {
    if (!isTvShow || !currentSeason || !currentEpisode) return null;
    if (currentEpisode > 1) {
      return { season: currentSeason, episode: currentEpisode - 1 };
    }
    const idx = seasonList.indexOf(currentSeason);
    if (idx > 0) {
      const prevSeason = seasonList[idx - 1];
      const prevMax = Number(episodesMap?.[`s${prevSeason}`]) || 1;
      return { season: prevSeason, episode: prevMax };
    }
    return null;
  }, [isTvShow, currentSeason, currentEpisode, seasonList, episodesMap]);

  const goToEpisode = useCallback(
    (seasonNum, episodeNum, epObj = null) => {
      if (!tmdbId) return;
      markEpisodeWatched(tmdbId, seasonNum, episodeNum);
      setWatchedEpisodes(getWatchedEpisodes(tmdbId));
      navigate(`/streaming/${tmdbId}/${seasonNum}/${episodeNum}`, {
        replace: true,
        state: {
          title: mediaMetaRef.current.title,
          episodeName: epObj?.name || '',
          type: 'tv',
          tmdbId,
          backdrop: mediaMetaRef.current.backdrop,
          poster: mediaMetaRef.current.poster,
          image: epObj?.image || mediaMetaRef.current.backdrop || mediaMetaRef.current.poster,
          season: seasonNum,
          episode: episodeNum,
          episodes: episodesMap,
          seasonEpisodes: seasonCache,
        },
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [tmdbId, navigate, episodesMap, seasonCache]
  );

  // Episode cards for selected season + quick filter
  const browseEpisodes = useMemo(() => {
    if (!isTvShow) return [];
    const cached = seasonCache[browseSeason];
    const baseList =
      Array.isArray(cached) && cached.length > 0
        ? cached
        : Array.from({ length: Number(episodesMap?.[`s${browseSeason}`]) || 10 }).map((_, idx) => ({
          id: `${browseSeason}-${idx + 1}`,
          number: idx + 1,
          name: `Episode ${idx + 1}`,
          overview: '',
          image: mediaMeta.backdrop || mediaMeta.poster,
          runtime: 0,
        }));

    const q = episodeFilter.trim().toLowerCase();
    if (!q) return baseList;
    return baseList.filter(
      (ep) =>
        String(ep.number).includes(q) ||
        (ep.name || '').toLowerCase().includes(q) ||
        (ep.overview || '').toLowerCase().includes(q)
    );
  }, [isTvShow, seasonCache, browseSeason, episodesMap, mediaMeta.backdrop, mediaMeta.poster, episodeFilter]);

  const embedUrl = isTvShow
    ? `https://nxsha.space/embed/tv/${tmdbId}/${currentSeason}/${currentEpisode}?color=netflix&server=CastVid&disable_app_ad=true&lang=hi&autoplay=true&autoplayNext=false`
    : `https://nxsha.space/embed/movie/${tmdbId}?color=netflix&server=CastVid&disable_app_ad=true&lang=hi&autoplay=true&autoplayNext=false`;

  // Attach NxshaHistory iframe progress & auto-resume listener
  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame || !tmdbId) return undefined;

    const historyKey = getHistoryKey(mediaType, tmdbId, currentSeason, currentEpisode);
    const saved = getSavedPlayback(mediaType, tmdbId, currentSeason, currentEpisode);
    let resumed = false;
    let historyInstance = null;
    let noticeTimer = null;

    const attachHistory = () => {
      if (historyInstance || !window.NxshaHistory?.attach || !iframeRef.current) return;
      historyInstance = window.NxshaHistory.attach(iframeRef.current, {
        historyId: historyKey,
        onReady() {
          if (!resumed && saved && !saved.ended && saved.duration - saved.currentTime > 15) {
            resumed = Boolean(historyInstance?.seek?.(saved.currentTime));
            if (resumed) {
              setResumeLabel(formatPlaybackClock(saved.currentTime));
              clearTimeout(noticeTimer);
              noticeTimer = setTimeout(() => setResumeLabel(''), 4000);
            }
          }
        },
        onProgress(event) {
          if (!event?.playback) return;
          setPlaybackStats({
            currentTime: Number(event.playback.currentTime) || 0,
            duration: Number(event.playback.duration) || 0,
            ended: Boolean(event.playback.ended),
          });
          // Real seconds from the video; never estimate iframe watch time.
          updateContinueWatchingProgress({
            tmdbId,
            type: mediaType,
            title: mediaMetaRef.current.title,
            episodeName: mediaMetaRef.current.episodeName,
            backdrop: mediaMetaRef.current.backdrop,
            poster: mediaMetaRef.current.poster,
            image: mediaMetaRef.current.image,
            season: isTvShow ? currentSeason : undefined,
            episode: isTvShow ? currentEpisode : undefined,
            playback: event.playback,
            rawEvent: event,
          });
        },
        onUnsupported() {
          console.info('This external iframe source cannot report progress.');
        },
      });
    };

    let scriptEl = null;
    if (window.NxshaHistory?.attach) {
      attachHistory();
    } else {
      scriptEl = document.querySelector('script[src*="embed-history.js"]');
      scriptEl?.addEventListener('load', attachHistory, { once: true });
    }

    return () => {
      clearTimeout(noticeTimer);
      scriptEl?.removeEventListener('load', attachHistory);
      historyInstance?.destroy?.();
      historyInstance = null;
    };
  }, [embedUrl, tmdbId, mediaType, isTvShow, currentSeason, currentEpisode, playerKey]);

  // Trigger Up Next countdown near end of TV episode
  const nearEpisodeEnd =
    isTvShow &&
    Boolean(nextTarget) &&
    !upNextDismissed &&
    (playbackStats.ended ||
      (playbackStats.duration > 60 && playbackStats.duration - playbackStats.currentTime <= 15));

  useEffect(() => {
    if (!nearEpisodeEnd) {
      setUpNextCountdown(null);
      return undefined;
    }

    setUpNextCountdown((prev) => (prev === null ? 8 : prev));
    const timer = window.setInterval(() => {
      setUpNextCountdown((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(timer);
          if (nextTarget) {
            goToEpisode(nextTarget.season, nextTarget.episode, nextTarget);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [nearEpisodeEnd, nextTarget, goToEpisode]);

  const handleClose = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(getWatchPath(`${mediaType}_${tmdbId}`));
    }
  };

  return (
    <div
      className={
        isTvShow
          ? 'min-h-dvh w-full bg-[#06060a] text-white flex flex-col select-none pb-14'
          : 'fixed inset-0 h-dvh w-screen overflow-hidden bg-black text-white flex flex-col select-none'
      }
    >
      {/* Ambient Stage Glow (TV Show Layout) */}
      {isTvShow && (
        <div className="fixed inset-0 pointer-events-none -z-10">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full sm:w-3/4 h-[320px] bg-[#E50914]/15 blur-[120px] rounded-full" />
        </div>
      )}

      {/* ── Responsive Player Stage (Fullscreen for Movie, 16:9 Theater for TV) ── */}
      <section
        className={
          isTvShow
            ? 'w-full max-w-[1440px] mx-auto sm:px-4 md:px-6 pt-0 sm:pt-4'
            : 'w-full h-full'
        }
      >
        <div
          className={
            isTvShow
              ? 'relative w-full aspect-video max-h-[82vh] overflow-hidden bg-black sm:rounded-2xl sm:border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.85)]'
              : 'relative w-full h-full overflow-hidden bg-black'
          }
        >
          {/* Resume Playback Toast */}
          {resumeLabel && (
            <div className="pointer-events-none absolute top-3.5 left-3.5 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/85 border border-white/15 text-white text-xs font-semibold shadow-lg">
              <i className="fa-solid fa-rotate-right text-[#E50914] text-[11px]" />
              <span>Resuming from {resumeLabel}</span>
            </div>
          )}

          {/* Weak Connection Indicator */}
          {isOnline && isWeak && (
            <div
              className={`pointer-events-none absolute ${resumeLabel ? 'top-14' : 'top-3.5'} left-3.5 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-950/90 border border-amber-500/40 text-amber-200 text-xs font-semibold shadow-lg`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              <span>Slow Connection {downlink ? `(~${downlink} Mbps)` : ''}</span>
            </div>
          )}

          {/* Minimal Floating Player Controls (Reload & Close) */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setStreamLoaded(false);
                setPlayerKey((k) => k + 1);
              }}
              title="Reload Player"
              aria-label="Reload Player"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full glass-mirror text-white/85 flex items-center justify-center transition active:scale-95 md:hover:text-white shadow-glass-md cursor-pointer"
            >
              <i className="fa-solid fa-rotate-right text-xs sm:text-sm" />
            </button>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Player"
              title="Close"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full glass-mirror text-white/85 flex items-center justify-center transition active:scale-95 md:hover:text-white md:hover:scale-105 shadow-glass-md cursor-pointer"
            >
              <i className="fa-solid fa-xmark text-sm sm:text-base" />
            </button>
          </div>

          {/* Offline Interruption Overlay */}
          {!isOnline && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 bg-black/90 text-white text-center">
              <div className="w-14 h-14 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center mb-3 text-[#E50914]">
                <i className="fa-solid fa-wifi-slash text-xl animate-pulse" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold mb-1">Playback Paused · Offline</h3>
              <p className="text-xs sm:text-sm text-gray-300 max-w-sm mb-4">
                Reconnect your internet connection to resume streaming.
              </p>
              <button
                type="button"
                onClick={() => checkConnection()}
                disabled={isChecking}
                className="px-5 py-2.5 rounded-xl bg-[#E50914] text-white font-bold text-xs tracking-wider cursor-pointer active:scale-95 disabled:opacity-60"
              >
                {isChecking ? 'Checking...' : 'Retry Connection'}
              </button>
            </div>
          )}

          {/* Smart Up Next Floating Card (TV Shows near ending) */}
          {nearEpisodeEnd && nextTarget && (
            <div className="absolute bottom-4 right-4 z-30 w-[calc(100%-2rem)] max-w-xs sm:max-w-sm rounded-2xl bg-[#0b0b12]/95 border border-white/20 p-3.5 shadow-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff4d57]">
                  Up Next {upNextCountdown !== null ? `in ${upNextCountdown}s` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setUpNextDismissed(true)}
                  aria-label="Dismiss Up Next"
                  className="text-gray-400 md:hover:text-white text-xs cursor-pointer"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
              <div className="flex items-center gap-3 mb-3">
                {nextTarget.image && (
                  <img
                    src={nextTarget.image}
                    alt={nextTarget.name}
                    className="w-20 aspect-video rounded-lg object-cover border border-white/10 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-gray-300">
                    S{nextTarget.season} · E{nextTarget.episode}
                  </p>
                  <p className="text-sm font-bold text-white truncate">{nextTarget.name}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goToEpisode(nextTarget.season, nextTarget.episode, nextTarget)}
                  className="flex-1 py-2 rounded-xl bg-[#E50914] text-white text-xs font-bold active:scale-95 md:hover:bg-[#f40612] cursor-pointer"
                >
                  Play Next Episode
                </button>
                <button
                  type="button"
                  onClick={() => setUpNextDismissed(true)}
                  className="px-3 py-2 rounded-xl bg-white/10 text-gray-200 text-xs font-semibold active:scale-95 cursor-pointer"
                >
                  Stay
                </button>
              </div>
            </div>
          )}

          {tmdbId ? (
            <>
              {!streamLoaded && (
                <div className="absolute inset-0 z-10 flex items-center justify-center">
                  <PlayerSkeleton />
                </div>
              )}

              <iframe
                key={`${playerKey}-${embedUrl}`}
                ref={iframeRef}
                id="nxsha-player"
                src={embedUrl}
                className={`w-full h-full border-none transition-opacity duration-500 ${streamLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                width="100%"
                height="100%"
                allowFullScreen
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media; gyroscope;"
                title={mediaMeta.title || 'Cineflix Player'}
                sandbox="allow-scripts allow-same-origin"
                onLoad={() => setStreamLoaded(true)}
              />
            </>
          ) : (
            <div className="flex items-center justify-center w-full h-full text-gray-500">
              Invalid TMDB ID
            </div>
          )}
        </div>
      </section>

      {/* ── TV Controls: Up Next Banner + Season & Episode Selector Grid ── */}
      {isTvShow && (
        <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 mt-5 space-y-6">
          {/* Up Next / Prev-Next Episode Strip */}
          {nextTarget && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-[#E50914]/15 via-[#11111a] to-[#11111a] border border-[#E50914]/30">
              <div className="flex items-center gap-3 min-w-0">
                {nextTarget.image ? (
                  <img
                    src={nextTarget.image}
                    alt={nextTarget.name}
                    className="w-20 sm:w-24 aspect-video rounded-lg object-cover border border-white/15 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#E50914]/20 border border-[#E50914]/40 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-forward-step text-[#ff4d57]" />
                  </div>
                )}
                <div className="min-w-0">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff4d57]">
                    Up Next · S{nextTarget.season} E{nextTarget.episode}
                  </span>
                  <p className="text-sm sm:text-base font-bold text-white truncate">
                    {nextTarget.name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {prevTarget && (
                  <button
                    type="button"
                    onClick={() => goToEpisode(prevTarget.season, prevTarget.episode)}
                    className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-gray-200 text-xs sm:text-sm font-semibold active:scale-95 md:hover:bg-white/15 cursor-pointer transition flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-backward-step text-xs" />
                    <span>Prev Ep</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => goToEpisode(nextTarget.season, nextTarget.episode, nextTarget)}
                  className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-[#E50914] text-white text-xs sm:text-sm font-bold active:scale-95 md:hover:bg-[#f40612] cursor-pointer transition flex items-center justify-center gap-2"
                >
                  <i className="fa-solid fa-play text-xs" />
                  <span>Play Next Episode</span>
                </button>
              </div>
            </div>
          )}

          {/* Season & Episode Selector Grid */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-1 h-5 sm:h-6 rounded-full bg-[#E50914] shrink-0" />
                <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white truncate">
                  {mediaMeta.title ? `${mediaMeta.title} · Episodes` : 'Episodes'}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[11px] font-semibold text-gray-300 shrink-0">
                  S{currentSeason} E{currentEpisode}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-initial">
                  <i className="fa-solid fa-magnifying-glass text-[11px] text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={episodeFilter}
                    onChange={(e) => setEpisodeFilter(e.target.value)}
                    placeholder="Find episode..."
                    className="w-full sm:w-44 pl-8 pr-3 py-2 rounded-xl bg-[#0d0d16] border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#E50914]"
                  />
                </div>

                <select
                  aria-label="Select Season"
                  value={browseSeason}
                  onChange={(e) => setBrowseSeason(Number(e.target.value))}
                  className="px-3.5 py-2 rounded-xl bg-[#0d0d16] border border-white/15 text-xs sm:text-sm font-bold text-white focus:outline-none focus:border-[#E50914] cursor-pointer"
                >
                  {seasonList.map((sNum) => (
                    <option key={sNum} value={sNum} className="bg-[#0d0d16] text-white">
                      Season {sNum}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {seasonList.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {seasonList.map((sNum) => {
                  const isActiveTab = sNum === browseSeason;
                  return (
                    <button
                      key={sNum}
                      type="button"
                      onClick={() => setBrowseSeason(sNum)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border transition cursor-pointer active:scale-95 ${isActiveTab
                          ? 'bg-[#E50914] border-[#E50914] text-white'
                          : 'bg-white/[0.04] border-white/10 text-gray-300 md:hover:bg-white/10 md:hover:text-white'
                        }`}
                    >
                      Season {sNum}
                    </button>
                  );
                })}
              </div>
            )}

            {seasonLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 rounded-2xl bg-white/[0.04] border border-white/[0.06] animate-pulse"
                  />
                ))}
              </div>
            ) : browseEpisodes.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#0c0c14] border border-white/[0.08] text-center text-sm text-gray-400">
                No episodes match &ldquo;{episodeFilter}&rdquo;.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {browseEpisodes.map((ep, idx) => {
                  const epNum = Number(ep.number) || idx + 1;
                  const isPlayingNow =
                    Number(browseSeason) === Number(currentSeason) &&
                    epNum === Number(currentEpisode);
                  const isWatched = watchedEpisodes.includes(`${browseSeason}-${epNum}`);

                  return (
                    <button
                      key={ep.id || `${browseSeason}-${epNum}`}
                      type="button"
                      onClick={() => goToEpisode(browseSeason, epNum, ep)}
                      className={`group text-left flex items-center gap-3.5 p-3 rounded-2xl border transition cursor-pointer active:scale-[0.99] ${isPlayingNow
                          ? 'bg-[#E50914]/15 border-[#E50914]/60 shadow-[0_0_24px_rgba(229,9,20,0.18)]'
                          : 'bg-[#0c0c14] border-white/[0.08] md:hover:bg-white/[0.06] md:hover:border-white/20'
                        }`}
                    >
                      <div className="relative w-28 sm:w-32 aspect-video rounded-xl overflow-hidden bg-[#141420] shrink-0">
                        <img
                          src={ep.image || mediaMeta.backdrop || mediaMeta.poster}
                          alt={ep.name || `Episode ${epNum}`}
                          loading="lazy"
                          decoding="async"
                          className={`w-full h-full object-cover ${isWatched && !isPlayingNow ? 'opacity-70' : ''}`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white">
                          E{epNum}
                        </span>

                        {isPlayingNow ? (
                          <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#E50914] text-[9px] font-black uppercase tracking-wider text-white">
                            Playing
                          </span>
                        ) : isWatched ? (
                          <span
                            title="Watched"
                            className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-500/90 text-black flex items-center justify-center text-[9px]"
                          >
                            <i className="fa-solid fa-check" />
                          </span>
                        ) : null}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3
                            className={`text-xs sm:text-sm font-bold truncate ${isPlayingNow ? 'text-[#ff5964]' : 'text-white'
                              }`}
                          >
                            {epNum}. {ep.name || `Episode ${epNum}`}
                          </h3>
                          {ep.runtime > 0 && (
                            <span className="text-[10px] font-semibold text-gray-400 shrink-0">
                              {ep.runtime}m
                            </span>
                          )}
                        </div>
                        {ep.overview && (
                          <p className="mt-1 text-[11px] sm:text-xs text-gray-400 line-clamp-2 leading-relaxed">
                            {ep.overview}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default Streaming;
