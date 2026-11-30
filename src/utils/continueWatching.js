import { getActiveProfileId } from './profileStorage';

const BASE_STORAGE_KEY = 'continue-watching';
const BASE_WATCHED_EPISODES_KEY = 'watched-episodes';
const MAX_ITEMS = 24;

const getScopedKey = (baseKey) => {
  const pid = getActiveProfileId();
  return !pid || pid === 'main' ? baseKey : `${baseKey}:${pid}`;
};

const toPositiveNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : 0;
};

export const getHistoryKey = (type, tmdbId, season, episode) => {
  const cleanType = String(type || 'movie').toLowerCase() === 'tv' ? 'tv' : 'movie';
  const cleanId = String(tmdbId || '').trim();
  if (!cleanId) return '';
  const pid = getActiveProfileId();
  const prefix = !pid || pid === 'main' ? 'cineflix' : `cineflix:${pid}`;
  if (cleanType === 'tv') {
    const s = String(season || '1');
    const e = String(episode || '1');
    return `${prefix}:tv:${cleanId}:s${s}:e${e}`;
  }
  return `${prefix}:movie:${cleanId}`;
};

export const normalizeContinueWatchingItem = (raw) => {
  if (!raw || typeof raw !== 'object') return null;

  const type = String(raw.type || (raw.season || raw.episode ? 'tv' : 'movie')).toLowerCase() === 'tv'
    ? 'tv'
    : 'movie';
  const rawTmdbId = raw.tmdbId ?? raw.id;
  if (rawTmdbId === undefined || rawTmdbId === null || rawTmdbId === '') return null;

  // Handle legacy id formats like "movie:550" or "tv:1399"
  const cleanTmdbId = String(rawTmdbId).includes(':')
    ? String(rawTmdbId).split(':')[1]
    : String(rawTmdbId);
  if (!cleanTmdbId) return null;

  const numericId = Number(cleanTmdbId);
  const id = Number.isFinite(numericId) && /^\d+$/.test(cleanTmdbId) ? numericId : cleanTmdbId;

  const season = type === 'tv' && raw.season !== undefined && raw.season !== null
    ? String(raw.season)
    : undefined;
  const episode = type === 'tv' && raw.episode !== undefined && raw.episode !== null
    ? String(raw.episode)
    : undefined;

  const streamId = raw.streamId || (
    type === 'tv'
      ? `${cleanTmdbId}/${season || '1'}/${episode || '1'}`
      : cleanTmdbId
  );

  const currentTime = toPositiveNumber(raw.currentTime);
  const duration = toPositiveNumber(raw.duration);
  const ended = Boolean(raw.ended);
  const computedPercent = duration > 0
    ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
    : toPositiveNumber(raw.percent ?? raw.progress);

  const backdrop = raw.backdrop || raw.image || '';
  const poster = raw.poster || raw.image || '';
  const updatedAt = toPositiveNumber(raw.updatedAt ?? raw.lastWatched) || Date.now();

  return {
    id,
    tmdbId: cleanTmdbId,
    storageKey: `${type}:${cleanTmdbId}`,
    type,
    streamId,
    title: raw.title || raw.episodeName || 'Untitled',
    episodeName: raw.episodeName || '',
    backdrop,
    poster,
    image: backdrop || poster || raw.image || '',
    currentTime,
    duration,
    percent: Number.isFinite(computedPercent) ? Number(computedPercent.toFixed(2)) : 0,
    ended,
    ...(type === 'tv' ? { season: season || '1', episode: episode || '1' } : {}),
    updatedAt,
    lastWatched: updatedAt,
  };
};

const readItems = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(getScopedKey(BASE_STORAGE_KEY)) || '[]');
    const rawList = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object'
        ? Object.values(parsed)
        : [];
    return rawList.map(normalizeContinueWatchingItem).filter(Boolean);
  } catch {
    return [];
  }
};

const writeItems = (items) => {
  try {
    localStorage.setItem(getScopedKey(BASE_STORAGE_KEY), JSON.stringify(items.slice(0, MAX_ITEMS)));
  } catch (error) {
    console.warn('Unable to save continue watching item.', error);
  }
};

export const getContinueWatching = () =>
  readItems().sort((a, b) => (b.updatedAt || b.lastWatched || 0) - (a.updatedAt || a.lastWatched || 0));

export const getContinueWatchingItem = (type, tmdbId) => {
  const cleanType = String(type || 'movie').toLowerCase() === 'tv' ? 'tv' : 'movie';
  const cleanId = String(tmdbId || '').trim();
  if (!cleanId) return null;
  return readItems().find((item) => item.storageKey === `${cleanType}:${cleanId}`) || null;
};

export const saveContinueWatching = (item) => {
  const rawTmdbId = item?.tmdbId ?? item?.id;
  if (!rawTmdbId || !item?.type) return null;

  const existing = getContinueWatchingItem(item.type, rawTmdbId);
  const now = toPositiveNumber(item.updatedAt) || Date.now();

  // Preserve real playback telemetry unless newer values are explicitly provided
  const merged = normalizeContinueWatchingItem({
    ...existing,
    ...item,
    tmdbId: String(rawTmdbId),
    backdrop: item.backdrop || existing?.backdrop || item.image || existing?.image || '',
    poster: item.poster || existing?.poster || item.image || existing?.image || '',
    currentTime: item.currentTime !== undefined ? item.currentTime : (existing?.currentTime ?? 0),
    duration: item.duration !== undefined ? item.duration : (existing?.duration ?? 0),
    percent: item.percent !== undefined ? item.percent : (existing?.percent ?? 0),
    ended: item.ended !== undefined ? item.ended : (existing?.ended ?? false),
    updatedAt: now,
  });

  if (!merged) return null;

  const remaining = readItems().filter((saved) => saved.storageKey !== merged.storageKey);
  writeItems([merged, ...remaining]);
  return merged;
};

export const updateContinueWatchingProgress = ({
  tmdbId,
  type,
  title,
  episodeName,
  backdrop,
  poster,
  image,
  season,
  episode,
  playback,
  rawEvent,
}) => {
  if (!tmdbId || !type || !playback) return null;

  const currentTime = toPositiveNumber(playback.currentTime);
  const duration = toPositiveNumber(playback.duration);
  const percent = duration > 0
    ? Number(Math.min(100, Math.max(0, playback.percent ?? (currentTime / duration) * 100)).toFixed(2))
    : toPositiveNumber(playback.percent);
  const ended = Boolean(playback.ended);

  // Persist raw NxshaHistory event per title/episode key for exact iframe resume
  const historyKey = getHistoryKey(type, tmdbId, season, episode);
  if (historyKey) {
    try {
      const payload = rawEvent && typeof rawEvent === 'object'
        ? { ...rawEvent, updatedAt: Date.now() }
        : { playback: { currentTime, duration, percent, ended }, updatedAt: Date.now() };
      localStorage.setItem(historyKey, JSON.stringify(payload));
    } catch (error) {
      console.warn('Unable to save NxshaHistory playback state.', error);
    }
  }

  return saveContinueWatching({
    tmdbId,
    type,
    title,
    episodeName,
    backdrop,
    poster,
    image,
    season,
    episode,
    currentTime,
    duration,
    percent,
    ended,
    updatedAt: Date.now(),
  });
};

export const getSavedPlayback = (type, tmdbId, season, episode) => {
  const historyKey = getHistoryKey(type, tmdbId, season, episode);
  if (historyKey) {
    try {
      const raw = JSON.parse(localStorage.getItem(historyKey) || 'null');
      if (raw?.playback && typeof raw.playback.currentTime === 'number') {
        return raw.playback;
      }
    } catch {
      // Ignore malformed JSON and fall back to continue-watching list
    }
  }

  const entry = getContinueWatchingItem(type, tmdbId);
  if (!entry || !entry.duration) return null;

  // For TV shows, only reuse entry fallback when season & episode match
  if (entry.type === 'tv' && (String(entry.season) !== String(season || '1') || String(entry.episode) !== String(episode || '1'))) {
    return null;
  }

  return {
    currentTime: entry.currentTime,
    duration: entry.duration,
    percent: entry.percent,
    ended: entry.ended,
  };
};

export const removeContinueWatching = (identifier) => {
  if (!identifier) return;
  const target = String(identifier);
  const remaining = readItems().filter(
    (item) =>
      item.storageKey !== target &&
      item.streamId !== target &&
      String(item.id) !== target &&
      item.tmdbId !== target
  );
  writeItems(remaining);
};

export const getProgressPercent = (item) => {
  if (!item) return 0;
  if (item.ended) return 100;
  const duration = toPositiveNumber(item.duration);
  const currentTime = toPositiveNumber(item.currentTime);
  if (duration > 0) {
    return Math.min(100, Math.max(0, (currentTime / duration) * 100));
  }
  const explicit = toPositiveNumber(item.percent ?? item.progress);
  return Math.min(100, Math.max(0, explicit));
};

export const formatPlaybackClock = (seconds) => {
  const totalSeconds = Math.floor(toPositiveNumber(seconds));
  if (totalSeconds <= 0) return '0:00';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (val) => String(val).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${mins}:${pad(secs)}`;
};

export const formatRemainingTime = (currentTime, duration, ended = false) => {
  const dur = toPositiveNumber(duration);
  const cur = toPositiveNumber(currentTime);
  if (ended || (dur > 0 && dur - cur <= 15)) {
    return 'Watched';
  }
  if (dur <= 0) return '';
  const remainingSec = Math.max(0, Math.round(dur - cur));
  if (remainingSec < 60) {
    return `${remainingSec}s left`;
  }
  const totalMins = Math.ceil(remainingSec / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0) {
    return mins > 0 ? `${hrs}h ${mins}m left` : `${hrs}h left`;
  }
  return `${totalMins}m left`;
};

const readWatchedEpisodesMap = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(getScopedKey(BASE_WATCHED_EPISODES_KEY)) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const getWatchedEpisodes = (tmdbId) => {
  if (!tmdbId) return [];
  const map = readWatchedEpisodesMap();
  return Array.isArray(map[String(tmdbId)]) ? map[String(tmdbId)] : [];
};

export const markEpisodeWatched = (tmdbId, season, episode) => {
  if (!tmdbId || !season || !episode) return;
  const key = `${season}-${episode}`;
  const map = readWatchedEpisodesMap();
  const current = Array.isArray(map[String(tmdbId)]) ? map[String(tmdbId)] : [];

  if (!current.includes(key)) {
    map[String(tmdbId)] = [...current, key];
    try {
      localStorage.setItem(getScopedKey(BASE_WATCHED_EPISODES_KEY), JSON.stringify(map));
    } catch (error) {
      console.warn('Unable to mark episode watched.', error);
    }
  }
};
