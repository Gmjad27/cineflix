import { getStudioConfig, resolveStudioName } from "./studios";

const TMDB_BASE_URL = import.meta.env.VITE_API;
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/";

// Watch providers available in India + major global OTTs
const OTT_PROVIDER_IDS = "2336|119|8|232|237|350|122|1899|220";

// ─── In-Memory Cache & Request Deduplication ──────────────────────────────
const DEFAULT_SECTION_TTL_MS = 10 * 60 * 1000;
const DEFAULT_DETAIL_TTL_MS = 15 * 60 * 1000;
const DEFAULT_SEARCH_TTL_MS = 3 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;

const responseCache = new Map();
const inFlightRequests = new Map();

const pruneCacheIfNeeded = () => {
  if (responseCache.size < MAX_CACHE_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of responseCache.entries()) {
    if (entry.expiresAt <= now) {
      responseCache.delete(key);
    }
  }
  while (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (!oldestKey) break;
    responseCache.delete(oldestKey);
  }
};

const withCache = async (cacheKey, fetcher, ttlMs = DEFAULT_SECTION_TTL_MS) => {
  const now = Date.now();
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const promise = (async () => {
    try {
      const value = await fetcher();
      pruneCacheIfNeeded();
      responseCache.set(cacheKey, { value, expiresAt: Date.now() + ttlMs });
      return value;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise);
  return promise;
};

export const clearTMDBCache = () => {
  responseCache.clear();
  inFlightRequests.clear();
};

// ─── Genre Map ───────────────────────────────────────────────────────────
const genreMap = {
  12: "Adventure",
  14: "Fantasy",
  16: "Animation",
  18: "Drama",
  27: "Horror",
  28: "Action",
  35: "Comedy",
  36: "History",
  53: "Thriller",
  80: "Crime",
  878: "Sci-Fi",
  9648: "Mystery",
  10402: "Music",
  10749: "Romance",
  10751: "Family",
  10752: "War",
  10759: "Action",
  10762: "Kids",
  10765: "Sci-Fi",
  10768: "War",
};

// ─── Language Map ────────────────────────────────────────────────────────
const langMap = {
  ar: "Arabic", bn: "Bengali", de: "German", en: "English",
  es: "Spanish", fr: "French", hi: "Hindi", it: "Italian",
  ja: "Japanese", kn: "Kannada", ko: "Korean", ml: "Malayalam",
  mr: "Marathi", pa: "Punjabi", ru: "Russian", ta: "Tamil",
  te: "Telugu", tr: "Turkish", zh: "Chinese", gu: "Gujarati",
};

// ─── Adult Platform Blacklist (Softcore Filter) ──────────────────────────
const ADULT_PLATFORMS_BLACKLIST = [
  "ullu", "alt balaji", "primeshots", "prime shots", "kooku", "rabbit",
  "voovi", "besharams", "hunters", "neon x", "xprime", "hotshots",
  "nuefliks", "feneo", "charmsukh", "palang tod", "namkeen", "rits",
  "fliz", "gupchup", "netprime", "cinemadosti", "feneomovies", "unrated",
  "pornhub", "xvideos", "xnxx", "redtube", "youporn", "tube8",
  "eporner", "spankbang", "xhamster", "chaturbate", "cam4", "bongacams",
  "onlyfans", "fansly", "centerfold", "manyvids", "justforfans",
  "brazzers", "bangbros", "realitykings", "mofos", "naughty america",
  "evil angel", "vivid", "wicked", "digital playground", "playboy",
  "hustler", "penthouse", "twistys", "girlsway", "babes", "blacked",
  "tushy", "vixen", "deeper", "jules jordan", "kink",
  "dmm", "fanza", "soft on demand", "sod", "tokyo hot", "caribbeancom",
  "1pondo", "muramura", "fakku", "nutaku", "hentai", "eroge", "jav",
  "xxx", "18+", "nsfw", "r18", "adult", "porn", "erotic", "softcore",
];

const isAdultPlatform = (item) => {
  if (!item) return false;
  const titleStr = `${item.title || ""} ${item.original_title || ""} ${item.name || ""} ${item.original_name || ""}`.toLowerCase();

  if (Array.isArray(item.networks)) {
    if (item.networks.some((n) => ADULT_PLATFORMS_BLACKLIST.some((p) => (n.name || "").toLowerCase().includes(p)))) {
      return true;
    }
  }
  if (Array.isArray(item.production_companies)) {
    if (item.production_companies.some((c) => ADULT_PLATFORMS_BLACKLIST.some((p) => (c.name || "").toLowerCase().includes(p)))) {
      return true;
    }
  }
  return ADULT_PLATFORMS_BLACKLIST.some((p) => titleStr.includes(p));
};

// ─── Utilities ───────────────────────────────────────────────────────────
const toImageUrl = (path, size = "w342") => (path ? `${TMDB_IMAGE_BASE}${size}${path}` : "");

const getTodayIST = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};

const isFutureDate = (dateString) => {
  if (!dateString) return false;
  return String(dateString) > getTodayIST();
};

const normalizeAgeRating = (value) => {
  const rating = String(value || "").trim().toUpperCase();
  if (!rating) return "";
  const map = {
    PG13: "UA 13+", "TV-14": "UA 13+", "TV-PG": "UA 7+",
    "TV-G": "U", G: "U", U: "U", "TV-Y7": "U 7+", "TV-Y": "U",
    "TV-MA": "A", R: "A", "NC-17": "A", A: "A", PG: "UA",
  };
  return map[rating] || rating.replace("-", " ");
};

const pickMovieAgeRating = (releaseDates) => {
  const results = Array.isArray(releaseDates?.results) ? releaseDates.results : [];
  const preferred = ["IN", "US", "GB"];

  for (const country of preferred) {
    const match = results.find((r) => r?.iso_3166_1 === country);
    const cert = match?.release_dates?.find((d) => d?.certification)?.certification;
    if (cert) return normalizeAgeRating(cert);
  }

  const fallback = results
    .flatMap((r) => r?.release_dates || [])
    .find((d) => d?.certification)?.certification;

  return normalizeAgeRating(fallback) || "UA 13+";
};

const pickTVAgeRating = (contentRatings) => {
  const results = Array.isArray(contentRatings?.results) ? contentRatings.results : [];
  const preferred = ["IN", "US", "GB"];

  for (const country of preferred) {
    const match = results.find((r) => r?.iso_3166_1 === country);
    if (match?.rating) return normalizeAgeRating(match.rating);
  }

  const fallback = results.find((r) => r?.rating)?.rating;
  return normalizeAgeRating(fallback) || "UA 13+";
};

const pickTMDBTrailer = (videos) => {
  if (!Array.isArray(videos?.results)) return "";
  const youtubeTrailers = videos.results.filter(
    (v) => v?.site === "YouTube" && v?.type === "Trailer" && v?.key
  );
  if (!youtubeTrailers.length) return "";

  const trailers = youtubeTrailers.filter((v) => {
    const name = (v.name || "").toLowerCase();
    return (
      !name.includes("red band") &&
      !name.includes("restricted") &&
      !name.includes("uncensored")
    );
  });
  if (!trailers.length) return "";

  trailers.sort((a, b) => (Date.parse(b.published_at) || 0) - (Date.parse(a.published_at) || 0));

  const hindi = trailers.find((v) => v.iso_639_1 === "hi");
  if (hindi) return hindi.key;
  const english = trailers.find((v) => v.iso_639_1 === "en");
  if (english) return english.key;
  return trailers[0]?.key || "";
};

// ─── Normalization ───────────────────────────────────────────────────────
const resolveMediaType = (item, mediaType) => {
  const resolved = item?.media_type || mediaType;
  return resolved === "movie" || resolved === "tv" ? resolved : null;
};

const normalizeItem = (item, mediaType, studioOverride = "") => {
  if (!item || typeof item !== "object") return null;

  const resolvedType = resolveMediaType(item, mediaType);
  if (!resolvedType) return null;

  const isMovie = resolvedType === "movie";
  const title = isMovie ? item.title : item.name;
  const releaseDate = isMovie ? item.release_date : item.first_air_date;
  const releaseYear = Number(String(releaseDate || "").slice(0, 4)) || 0;
  const tmdbId = Number(item.id) || 0;
  if (!tmdbId) return null;

  const backdrop = toImageUrl(item.backdrop_path, "w1280");
  const poster = toImageUrl(item.poster_path, "w500");
  const thumbPoster = toImageUrl(item.poster_path || item.backdrop_path, "w342");
  const resolvedStudio = studioOverride || resolveStudioName(item) || (isMovie ? "CineFlix Cinema" : "CineFlix Series");

  return {
    id: `${resolvedType}_${tmdbId}`,
    tmdbId,
    img: backdrop || toImageUrl(item.poster_path, "w1280"),
    backdrop: backdrop || poster,
    poster: poster || backdrop,
    nameImg: thumbPoster,
    name: thumbPoster,
    name2: title || "Untitled",
    releaseYear,
    releaseDate: releaseDate || null,
    ua: item.adult ? "A" : "UA 13+",
    season: isMovie ? "Movie" : "Series",
    language: [langMap[item.original_language] || "English"],
    originalLanguage: item.original_language || "en",
    desc: item.overview || "No description available.",
    category: item.genre_ids?.map((gid) => genreMap[gid]).filter(Boolean) || [],
    type: resolvedType,
    studio: resolvedStudio,
    episodes: isMovie ? undefined : { s1: 10 },
    rating: Number(item.vote_average) || 0,
    voteCount: Number(item.vote_count) || 0,
    popularity: Number(item.popularity) || 0,
  };
};

const dedupeMedia = (items) => {
  const seenById = new Set();
  const seenByTitle = new Set();

  return items.filter((item) => {
    if (!item) return false;
    const idKey = item.id;
    const cleanTitle = String(item.name2 || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .trim();
    const titleKey = `${item.type}:${cleanTitle}`;

    if (seenById.has(idKey) || (cleanTitle && seenByTitle.has(titleKey))) {
      return false;
    }

    seenById.add(idKey);
    if (cleanTitle) seenByTitle.add(titleKey);
    return true;
  });
};

// Alternating Movie + TV mixer for JioHotstar / Netflix style rows
const mixMoviesAndTV = (movies = [], tvShows = [], { limit = 20, excludeIds = null } = {}) => {
  const cleanMovies = dedupeMedia(movies).filter((i) => !excludeIds?.has(i.id));
  const cleanTV = dedupeMedia(tvShows).filter((i) => !excludeIds?.has(i.id));

  const mixed = [];
  let mIdx = 0;
  let tIdx = 0;

  while (mixed.length < limit && (mIdx < cleanMovies.length || tIdx < cleanTV.length)) {
    if (mIdx < cleanMovies.length) mixed.push(cleanMovies[mIdx++]);
    if (mixed.length < limit && tIdx < cleanTV.length) mixed.push(cleanTV[tIdx++]);
  }

  return dedupeMedia(mixed).slice(0, limit);
};

const selectHeroBanners = (items, limit = 6) =>
  dedupeMedia(items)
    .filter((item) => Boolean(item.backdrop) && item.desc && item.desc !== "No description available.")
    .slice(0, limit);

// ─── Resilient Transport Layer ───────────────────────────────────────────
const fetchWithRetry = async (url, { signal } = {}, retries = 1) => {
  const activeSignal = signal || AbortSignal.timeout(10_000);
  let response;

  try {
    response = await fetch(url, { signal: activeSignal });
  } catch (err) {
    if ((err.name === "TimeoutError" || err.name === "TypeError") && retries > 0) {
      response = await fetch(url, { signal: signal || AbortSignal.timeout(10_000) });
    } else {
      throw err;
    }
  }

  if ((response.status === 429 || response.status >= 502) && retries > 0) {
    await new Promise((r) => setTimeout(r, 350));
    return fetchWithRetry(url, { signal }, retries - 1);
  }

  if (!response.ok) {
    throw new Error(`TMDB ${response.status} for ${url}`);
  }

  return response.json();
};

export const requestTMDB = async (path, params = {}, options = {}) => {
  const isDiscover = path.startsWith("/discover");
  const baseParams = {
    include_adult: "false",
    ...(isDiscover ? { "vote_count.gte": "30" } : {}),
    ...params,
  };

  const query = new URLSearchParams(baseParams).toString();
  const url = `${TMDB_BASE_URL}${path}?${query}`;
  const data = await fetchWithRetry(url, { signal: options.signal });

  const isValidMedia = (item) => {
    if (!item || item.adult === true) return false;
    if (isAdultPlatform(item)) return false;
    if (options.allowUpcoming) return true;
    const dateString = item.release_date || item.first_air_date;
    return !isFutureDate(dateString);
  };

  if (Array.isArray(data?.results)) return data.results.filter(isValidMedia);
  if (Array.isArray(data?.parts)) {
    return data.parts
      .filter(isValidMedia)
      .sort((a, b) =>
        (a.release_date || a.first_air_date || "9999").localeCompare(
          b.release_date || b.first_air_date || "9999"
        )
      );
  }
  if (Array.isArray(data?.items)) return data.items.filter(isValidMedia);

  return [];
};

const requestTMDBObject = async (path, params = {}) => {
  const query = new URLSearchParams({
    include_adult: "false",
    ...params,
  }).toString();

  const url = `${TMDB_BASE_URL}${path}?${query}`;
  return fetchWithRetry(url);
};

// ─── List Normalizers ────────────────────────────────────────────────────
const normalizeList = (list, mediaType, studioOverride = "") =>
  (Array.isArray(list) ? list : [])
    .map((item) => normalizeItem(item, mediaType, studioOverride))
    .filter(Boolean);

const normalizeMixedMediaList = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((item) => item?.media_type === "movie" || item?.media_type === "tv")
    .map((item) => normalizeItem(item, item.media_type))
    .filter(Boolean);

// ─── Batched Parallel Fetch ──────────────────────────────────────────────
const batchFetch = async (requestFactories, batchSize = 8) => {
  const results = [];
  for (let i = 0; i < requestFactories.length; i += batchSize) {
    const batch = requestFactories.slice(i, i + batchSize);
    const settled = await Promise.all(
      batch.map((fn) => (typeof fn === "function" ? fn().catch(() => []) : Promise.resolve(fn).catch(() => [])))
    );
    results.push(...settled);
    if (i + batchSize < requestFactories.length) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }
  return results;
};

// ─── Public Catalog & Trending ───────────────────────────────────────────
export const fetchTMDBCatalog = async ({ moviePages = 3, tvPages = 3 } = {}) =>
  withCache(`catalog:${moviePages}:${tvPages}`, async () => {
    const factories = [
      ...Array.from({ length: moviePages }, (_, i) => () =>
        requestTMDB("/movie/popular", { page: String(i + 1), region: "IN" })
      ),
      ...Array.from({ length: tvPages }, (_, i) => () =>
        requestTMDB("/tv/popular", { page: String(i + 1) })
      ),
    ];

    const allResults = await batchFetch(factories, 6);
    const movies = normalizeList(allResults.slice(0, moviePages).flat(), "movie");
    const tv = normalizeList(allResults.slice(moviePages).flat(), "tv");
    return mixMoviesAndTV(movies, tv, { limit: 120 });
  });

export const fetchTMDBTrending = async ({ window = "week", limit = 12 } = {}) =>
  withCache(`trending:${window}:${limit}`, async () => {
    const [movieResults, tvResults] = await Promise.all([
      requestTMDB(`/trending/movie/${window}`),
      requestTMDB(`/trending/tv/${window}`),
    ]);

    return mixMoviesAndTV(
      normalizeList(movieResults, "movie"),
      normalizeList(tvResults, "tv"),
      { limit }
    );
  });

// ─── Discovery Helpers ───────────────────────────────────────────────────
const REGIONAL_LANGS = ["hi", "en", "ko", "ja", "ta", "te", "ml", "kn", "gu"];
const DISCOVERY_GENRES = [28, 35, 18, 878, 27, 10749, 53, 16, 10751, 14, 9648];

// ─── HOME PAGE (Movies + TV Mixed across All Languages) ──────────────────
export const fetchTMDBHomeSections = async () =>
  withCache("sections:home", async () => {
    const today = getTodayIST();
    const descriptors = [
      { key: "trending", type: "mixed", fn: () => requestTMDB("/trending/all/week", { watch_region: "IN" }) },
      { key: "top_movies", type: "movie", fn: () => requestTMDB("/discover/movie", { sort_by: "vote_average.desc", "vote_count.gte": "400", watch_region: "IN" }) },
      { key: "top_tv", type: "tv", fn: () => requestTMDB("/discover/tv", { sort_by: "vote_average.desc", "vote_count.gte": "250", watch_region: "IN" }) },
      { key: "fresh_ott_movies", type: "movie", fn: () => requestTMDB("/discover/movie", { with_watch_providers: OTT_PROVIDER_IDS, watch_region: "IN", sort_by: "primary_release_date.desc", "release_date.lte": today, "vote_count.gte": "40" }) },
      { key: "fresh_ott_tv", type: "tv", fn: () => requestTMDB("/discover/tv", { with_watch_providers: OTT_PROVIDER_IDS, watch_region: "IN", sort_by: "first_air_date.desc", "first_air_date.lte": today, "vote_count.gte": "25" }) },
      ...REGIONAL_LANGS.flatMap((code) => [
        {
          key: `lang_m_${code}`,
          type: "movie",
          fn: () => requestTMDB("/discover/movie", { with_watch_providers: OTT_PROVIDER_IDS, with_original_language: code, sort_by: "popularity.desc", watch_region: "IN", "vote_count.gte": "15" }),
        },
        {
          key: `lang_tv_${code}`,
          type: "tv",
          fn: () => requestTMDB("/discover/tv", { with_watch_providers: OTT_PROVIDER_IDS, with_original_language: code, sort_by: "popularity.desc", watch_region: "IN", "vote_count.gte": "15" }),
        },
      ]),
      ...DISCOVERY_GENRES.flatMap((id) => [
        {
          key: `genre_m_${id}`,
          type: "movie",
          fn: () => requestTMDB("/discover/movie", { with_genres: String(id), sort_by: "popularity.desc", watch_region: "IN" }),
        },
        {
          key: `genre_tv_${id}`,
          type: "tv",
          fn: () => requestTMDB("/discover/tv", { with_genres: String(id), sort_by: "popularity.desc", watch_region: "IN" }),
        },
      ]),
    ];

    const rawResults = await batchFetch(descriptors.map((d) => d.fn), 10);
    const usedIds = new Set();
    const track = (items) => {
      items.forEach((item) => usedIds.add(item.id));
      return items;
    };

    const trendingItems = dedupeMedia(normalizeMixedMediaList(rawResults[0]));
    const top10Items = track(trendingItems.slice(0, 10));

    const freshCombined = track(
      mixMoviesAndTV(
        normalizeList(rawResults[3], "movie").sort((a, b) => String(b.releaseDate || "").localeCompare(String(a.releaseDate || ""))),
        normalizeList(rawResults[4], "tv").sort((a, b) => String(b.releaseDate || "").localeCompare(String(a.releaseDate || ""))),
        { limit: 20, excludeIds: usedIds }
      )
    );

    const allMedia = descriptors
      .slice(1)
      .flatMap((d, idx) => normalizeList(rawResults[idx + 1], d.type));

    const indianItems = allMedia.filter((item) =>
      ["hi", "ta", "te", "ml", "kn", "bn", "mr", "pa", "gu"].includes(item.originalLanguage)
    );
    const indianSpotlight = track(
      mixMoviesAndTV(
        indianItems.filter((i) => i.type === "movie").sort((a, b) => (b.popularity || 0) - (a.popularity || 0)),
        indianItems.filter((i) => i.type === "tv").sort((a, b) => (b.popularity || 0) - (a.popularity || 0)),
        { limit: 20, excludeIds: usedIds }
      )
    );

    const topRatedCombined = track(
      mixMoviesAndTV(
        normalizeList(rawResults[1], "movie").sort((a, b) => (b.rating || 0) - (a.rating || 0)),
        normalizeList(rawResults[2], "tv").sort((a, b) => (b.rating || 0) - (a.rating || 0)),
        { limit: 20, excludeIds: usedIds }
      )
    );

    const remainingCatalog = dedupeMedia(allMedia).filter((item) => !usedIds.has(item.id));
    const genreRails = buildCreativeRails(remainingCatalog, { minItemsPerRail: 5 });

    const rails = [
      { title: "Top 10 Today", items: top10Items, ranked: true },
      ...(freshCombined.length >= 5 ? [{ title: "Fresh on CineFlix", items: freshCombined }] : []),
      ...(indianSpotlight.length >= 5 ? [{ title: "Indian Hits & Originals", items: indianSpotlight }] : []),
      ...(topRatedCombined.length >= 5 ? [{ title: "Critically Acclaimed", items: topRatedCombined }] : []),
      ...genreRails,
    ];

    return {
      heroBanner: selectHeroBanners(trendingItems, 6),
      rails,
    };
  });

// ─── MOVIE PAGE (Movies Only) ────────────────────────────────────────────
export const fetchTMDBMovieSections = async () =>
  withCache("sections:movies", async () => {
    const today = getTodayIST();
    const descriptors = [
      { type: "movie", fn: () => requestTMDB("/trending/movie/week", { watch_region: "IN" }) },
      { type: "movie", fn: () => requestTMDB("/discover/movie", { sort_by: "vote_average.desc", "vote_count.gte": "450", watch_region: "IN" }) },
      { type: "movie", fn: () => requestTMDB("/discover/movie", { with_watch_providers: OTT_PROVIDER_IDS, watch_region: "IN", sort_by: "primary_release_date.desc", "release_date.lte": today, "vote_count.gte": "40" }) },
      ...REGIONAL_LANGS.map((code) => ({
        type: "movie",
        fn: () => requestTMDB("/discover/movie", { with_watch_providers: OTT_PROVIDER_IDS, with_original_language: code, sort_by: "popularity.desc", watch_region: "IN", "vote_count.gte": "15" }),
      })),
      ...DISCOVERY_GENRES.map((id) => ({
        type: "movie",
        fn: () => requestTMDB("/discover/movie", { with_genres: String(id), sort_by: "popularity.desc", watch_region: "IN" }),
      })),
    ];

    const rawResults = await batchFetch(descriptors.map((d) => d.fn), 10);
    const usedIds = new Set();
    const track = (items) => {
      items.forEach((item) => usedIds.add(item.id));
      return items;
    };

    const trendingMovies = dedupeMedia(normalizeList(rawResults[0], "movie"));
    const trendingRow = track(trendingMovies.slice(0, 20));
    const freshMovies = track(
      dedupeMedia(normalizeList(rawResults[2], "movie"))
        .filter((i) => !usedIds.has(i.id))
        .slice(0, 20)
    );
    const topRatedMovies = track(
      dedupeMedia(normalizeList(rawResults[1], "movie"))
        .filter((i) => !usedIds.has(i.id))
        .slice(0, 20)
    );

    const allMovies = rawResults.slice(1).flatMap((res) => normalizeList(res, "movie"));
    const remainingCatalog = dedupeMedia(allMovies).filter((i) => !usedIds.has(i.id));
    const genreRails = buildCreativeRails(remainingCatalog, { minItemsPerRail: 5 });

    return {
      heroBanner: selectHeroBanners(trendingMovies, 6),
      rails: [
        { title: "Trending Movies", items: trendingRow },
        ...(freshMovies.length >= 5 ? [{ title: "Latest Movie Drops", items: freshMovies }] : []),
        ...(topRatedMovies.length >= 5 ? [{ title: "Top Rated Cinema", items: topRatedMovies }] : []),
        ...genreRails,
      ],
    };
  });

// ─── TV PAGE (TV Shows Only) ─────────────────────────────────────────────
export const fetchTMDBTVSections = async () =>
  withCache("sections:tv", async () => {
    const today = getTodayIST();
    const descriptors = [
      { type: "tv", fn: () => requestTMDB("/trending/tv/week", { watch_region: "IN" }) },
      { type: "tv", fn: () => requestTMDB("/discover/tv", { sort_by: "vote_average.desc", "vote_count.gte": "250", watch_region: "IN" }) },
      { type: "tv", fn: () => requestTMDB("/discover/tv", { with_watch_providers: OTT_PROVIDER_IDS, watch_region: "IN", sort_by: "first_air_date.desc", "first_air_date.lte": today, "vote_count.gte": "25" }) },
      ...REGIONAL_LANGS.map((code) => ({
        type: "tv",
        fn: () => requestTMDB("/discover/tv", { with_watch_providers: OTT_PROVIDER_IDS, with_original_language: code, sort_by: "popularity.desc", watch_region: "IN", "vote_count.gte": "10" }),
      })),
      ...DISCOVERY_GENRES.map((id) => ({
        type: "tv",
        fn: () => requestTMDB("/discover/tv", { with_genres: String(id), sort_by: "popularity.desc", watch_region: "IN" }),
      })),
    ];

    const rawResults = await batchFetch(descriptors.map((d) => d.fn), 10);
    const usedIds = new Set();
    const track = (items) => {
      items.forEach((item) => usedIds.add(item.id));
      return items;
    };

    const trendingTV = dedupeMedia(normalizeList(rawResults[0], "tv"));
    const trendingRow = track(trendingTV.slice(0, 20));
    const freshTV = track(
      dedupeMedia(normalizeList(rawResults[2], "tv"))
        .filter((i) => !usedIds.has(i.id))
        .slice(0, 20)
    );
    const topRatedTV = track(
      dedupeMedia(normalizeList(rawResults[1], "tv"))
        .filter((i) => !usedIds.has(i.id))
        .slice(0, 20)
    );

    const allTV = rawResults.slice(1).flatMap((res) => normalizeList(res, "tv"));
    const remainingCatalog = dedupeMedia(allTV).filter((i) => !usedIds.has(i.id));
    const genreRails = buildCreativeRails(remainingCatalog, { minItemsPerRail: 5 });

    return {
      heroBanner: selectHeroBanners(trendingTV, 6),
      rails: [
        { title: "Trending TV Shows", items: trendingRow },
        ...(freshTV.length >= 5 ? [{ title: "New Seasons & Episodes", items: freshTV }] : []),
        ...(topRatedTV.length >= 5 ? [{ title: "All-Time Binge Favorites", items: topRatedTV }] : []),
        ...genreRails,
      ],
    };
  });

export const fetchMoreLikeThis = async (type, id, { page = 1 } = {}) => {
  if (!type || !id) return [];
  return withCache(
    `related:${type}:${id}:${page}`,
    async () => {
      try {
        const results = await requestTMDB(`/${type}/${id}/recommendations`, {
          page: String(page),
          watch_region: "IN",
        });
        const normalized = normalizeList(results, type);
        if (normalized.length > 0) return normalized;

        const similar = await requestTMDB(`/${type}/${id}/similar`, {
          page: String(page),
        });
        return normalizeList(similar, type);
      } catch {
        return [];
      }
    },
    DEFAULT_DETAIL_TTL_MS
  );
};

export const searchTMDBTitles = async (query, { page = 1, signal } = {}) => {
  const q = String(query || "").trim();
  if (q.length < 2) return [];

  const cacheKey = `search:${q.toLowerCase()}:${page}`;
  if (!signal) {
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
  }

  const results = await requestTMDB(
    "/search/multi",
    { query: q, page: String(page) },
    { signal, allowUpcoming: false }
  );

  const normalized = dedupeMedia(
    results
      .filter((item) => item?.media_type === "movie" || item?.media_type === "tv")
      .map((item) => normalizeItem(item, item.media_type))
      .filter(Boolean)
  );

  pruneCacheIfNeeded();
  responseCache.set(cacheKey, {
    value: normalized,
    expiresAt: Date.now() + DEFAULT_SEARCH_TTL_MS,
  });

  return normalized;
};

// ─── Season & Episode Helpers ────────────────────────────────────────────
const isReleased = (date, today = getTodayIST()) =>
  typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;

const getReleasedEpisodes = (episodes, today) => {
  if (!Array.isArray(episodes)) return [];
  const seen = new Set();

  return episodes
    .filter((ep) => {
      const number = Number(ep?.episode_number);
      if (!Number.isInteger(number) || number <= 0 || !isReleased(ep.air_date, today) || seen.has(number)) {
        return false;
      }
      seen.add(number);
      return true;
    })
    .sort((a, b) => a.episode_number - b.episode_number);
};

const resolveReleasedSeasonsFast = async (tvId, rawSeasons = [], lastEpisode = null, nextEpisode = null, inProduction = false) => {
  const today = getTodayIST();
  const candidates = Array.isArray(rawSeasons)
    ? rawSeasons
      .filter((s) => Number(s?.season_number) > 0 && (!s.air_date || isReleased(s.air_date, today)))
      .sort((a, b) => Number(a.season_number) - Number(b.season_number))
    : [];

  if (candidates.length === 0) return [];

  const lastSeasonNum = Number(lastEpisode?.season_number) || 0;
  const activeSeasonToVerify =
    (inProduction || nextEpisode) && candidates[candidates.length - 1]
      ? Number(candidates[candidates.length - 1].season_number)
      : 0;

  let verifiedActiveSeason = null;
  if (activeSeasonToVerify > 0) {
    try {
      const detail = await requestTMDBObject(`/tv/${tvId}/season/${activeSeasonToVerify}`);
      if (Array.isArray(detail?.episodes)) {
        const aired = getReleasedEpisodes(detail.episodes, today);
        if (aired.length > 0) {
          verifiedActiveSeason = {
            seasonNumber: activeSeasonToVerify,
            episodeCount: aired.length,
            totalEpisodes: detail.episodes.length,
            episodeNumbers: aired.map((ep) => Number(ep.episode_number)),
            poster: toImageUrl(detail.poster_path, "w500"),
            name: detail.name || `Season ${activeSeasonToVerify}`,
            airDate: detail.air_date || "",
            isComplete: aired.length === detail.episodes.length,
          };
        }
      }
    } catch {
      // Fallback safely to last_episode_to_air / season.episode_count below
    }
  }

  return candidates
    .map((season) => {
      const seasonNumber = Number(season.season_number);
      if (seasonNumber === activeSeasonToVerify) {
        if (verifiedActiveSeason) {
          return { id: season.id, ...verifiedActiveSeason };
        }
        if (lastSeasonNum === seasonNumber && Number(lastEpisode?.episode_number) > 0) {
          const airedCount = Number(lastEpisode.episode_number);
          return {
            id: season.id,
            seasonNumber,
            name: season.name || `Season ${seasonNumber}`,
            airDate: season.air_date || "",
            poster: toImageUrl(season.poster_path, "w500"),
            episodeCount: airedCount,
            totalEpisodes: Number(season.episode_count) || airedCount,
            episodeNumbers: Array.from({ length: airedCount }, (_, i) => i + 1),
            isComplete: airedCount >= (Number(season.episode_count) || airedCount),
          };
        }
      }

      if (lastSeasonNum > 0 && seasonNumber > lastSeasonNum) {
        return null;
      }

      const count = Math.max(1, Number(season.episode_count) || 1);
      return {
        id: season.id,
        seasonNumber,
        name: season.name || `Season ${seasonNumber}`,
        airDate: season.air_date || "",
        poster: toImageUrl(season.poster_path, "w500"),
        episodeCount: count,
        totalEpisodes: count,
        episodeNumbers: Array.from({ length: count }, (_, i) => i + 1),
        isComplete: true,
      };
    })
    .filter(Boolean);
};

// ─── Full Title Details (Movie / TV) ─────────────────────────────────────
export const fetchTMDBDetails = async (mediaType, id) => {
  if (mediaType !== "movie" && mediaType !== "tv") return null;
  const tmdbId = Number(id);
  if (!tmdbId) return null;

  return withCache(
    `details:${mediaType}:${tmdbId}`,
    async () => {
      const appendParts =
        mediaType === "movie"
          ? "release_dates,images,videos,credits,keywords"
          : "content_ratings,images,videos,credits,keywords";

      const data = await requestTMDBObject(`/${mediaType}/${tmdbId}`, {
        append_to_response: appendParts,
      });
      if (!data || typeof data !== "object") return null;

      const trailer = pickTMDBTrailer(data.videos);
      const cast = Array.isArray(data.credits?.cast) ? data.credits.cast.slice(0, 15) : [];
      const logo = data.images?.logos?.find((l) => l.iso_639_1 === "en") || null;
      const backdropPath =
        data.images?.backdrops?.find((img) => img.iso_639_1 === "en")?.file_path ||
        data.images?.backdrops?.[0]?.file_path ||
        data.backdrop_path;

      const base = {
        title: data.title || data.name || data.original_title || data.original_name,
        rating: Number(data.vote_average) || 0,
        mbg: toImageUrl(backdropPath, "original"),
        backdrop: toImageUrl(data.backdrop_path || backdropPath, "w1280"),
        poster: toImageUrl(data.poster_path, "w500"),
        cast,
        nameImg2: toImageUrl(logo?.file_path, "w500"),
        categories: Array.isArray(data.genres) ? data.genres.map((g) => g?.name).filter(Boolean) : [],
        languages: Array.isArray(data.spoken_languages)
          ? data.spoken_languages.map((l) => l?.english_name || l?.name).filter(Boolean)
          : [],
        desc: data.overview || "",
        trailerUrl: trailer,
        studio: resolveStudioName(data),
      };

      if (mediaType === "movie") {
        return {
          ...base,
          mood: (data.keywords?.keywords || []).map((k) => k.name),
          year: Number((data.release_date || "").slice(0, 4)) || 0,
          runtime: Number(data.runtime) || 0,
          seasonLabel: data.runtime ? `${data.runtime}m` : "Movie",
          episodes: undefined,
          ageRating: pickMovieAgeRating(data.release_dates),
        };
      }

      const releasedSeasons = await resolveReleasedSeasonsFast(
        tmdbId,
        data.seasons,
        data.last_episode_to_air,
        data.next_episode_to_air,
        Boolean(data.in_production)
      );

      const releasedSeasonCount = releasedSeasons.length;
      const episodes = Object.fromEntries(
        releasedSeasons.map((season) => [`s${season.seasonNumber}`, season.episodeCount])
      );
      const episodeNumbers = Object.fromEntries(
        releasedSeasons.map((season) => [`s${season.seasonNumber}`, season.episodeNumbers])
      );
      const totalReleasedEpisodes = releasedSeasons.reduce(
        (total, season) => total + season.episodeCount,
        0
      );

      const latestSeason = releasedSeasons[releasedSeasons.length - 1] || null;
      const today = getTodayIST();
      const nextEpisode = data.next_episode_to_air;

      return {
        ...base,
        mood: (data.keywords?.results || []).map((k) => k.name),
        runtime: Number(data.episode_run_time?.[0]) || 0,
        year: Number((data.first_air_date || "").slice(0, 4)) || 0,
        status: data.status || "",
        inProduction: Boolean(data.in_production),
        numberOfSeasons: releasedSeasonCount,
        numberOfEpisodes: totalReleasedEpisodes,
        seasonLabel:
          releasedSeasonCount === 0
            ? "Coming Soon"
            : releasedSeasonCount === 1
              ? "1 Season"
              : `${releasedSeasonCount} Seasons`,
        seasons: releasedSeasons,
        episodes,
        episodeNumbers,
        latestSeason: latestSeason?.seasonNumber || null,
        nextEp: nextEpisode?.air_date >= today ? nextEpisode.air_date : undefined,
        nextEpisode: nextEpisode
          ? {
            season: nextEpisode.season_number,
            episode: nextEpisode.episode_number,
            name: nextEpisode.name,
            airDate: nextEpisode.air_date,
          }
          : null,
        lastEpisode: data.last_episode_to_air || null,
        ageRating: pickTVAgeRating(data.content_ratings),
      };
    },
    DEFAULT_DETAIL_TTL_MS
  );
};

// ─── Season Episodes Details ─────────────────────────────────────────────
export const fetchTMDBSeasonDetails = async (tvId, seasonNumber) => {
  const normalizedId = Number(tvId);
  const normalizedSeason = Number(seasonNumber);

  if (!Number.isInteger(normalizedId) || normalizedId <= 0 || !Number.isInteger(normalizedSeason) || normalizedSeason <= 0) {
    return null;
  }

  return withCache(
    `season:${normalizedId}:${normalizedSeason}`,
    async () => {
      const detail = await requestTMDBObject(`/tv/${normalizedId}/season/${normalizedSeason}`);
      if (!Array.isArray(detail?.episodes)) {
        throw new Error("Unable to load season episodes");
      }

      const today = getTodayIST();
      const released = getReleasedEpisodes(detail.episodes, today);
      const upcoming = detail.episodes
        .filter((ep) => /^\d{4}-\d{2}-\d{2}$/.test(ep?.air_date || "") && ep.air_date > today)
        .sort((a, b) => a.air_date.localeCompare(b.air_date));

      return {
        id: detail.id,
        seasonNumber: normalizedSeason,
        name: detail.name || `Season ${normalizedSeason}`,
        overview: detail.overview || "",
        airDate: detail.air_date || "",
        poster: toImageUrl(detail.poster_path, "w500"),
        totalEpisodes: detail.episodes.length,
        releasedEpisodes: released.length,
        upcomingEpisodes: upcoming.length,
        unknownReleaseEpisodes: detail.episodes.filter((ep) => !ep?.air_date).length,
        nextEpisode: upcoming[0]
          ? {
            number: upcoming[0].episode_number,
            name: upcoming[0].name,
            airDate: upcoming[0].air_date,
          }
          : null,
        episodes: released.map((ep) => ({
          id: ep.id || `${normalizedSeason}-${ep.episode_number}`,
          number: Number(ep.episode_number),
          seasonNumber: normalizedSeason,
          name: ep.name || `Episode ${ep.episode_number}`,
          overview: ep.overview || "",
          image: ep.still_path
            ? toImageUrl(ep.still_path, "w500")
            : toImageUrl(detail.poster_path, "w342"),
          runtime: Number(ep.runtime) || 0,
          airDate: ep.air_date,
          rating: Number(ep.vote_average) || 0,
        })),
      };
    },
    DEFAULT_DETAIL_TTL_MS
  );
};

// ─── Studio / OTT Platform Hub Catalog ───────────────────────────────────
const computeStudioRelevanceScore = (item) => {
  const popScore = Math.log1p(item.popularity || 0) * 18;
  const ratingScore = (item.rating || 0) * 6;
  const voteBonus = Math.min(20, Math.log1p(item.voteCount || 0) * 3);
  const recencyBonus = item.releaseYear >= 2022 ? 8 : item.releaseYear >= 2018 ? 4 : 0;
  return popScore + ratingScore + voteBonus + recencyBonus;
};

export const fetchTMDBStudioTitles = async (studioKey, { moviePages = 2, tvPages = 2 } = {}) => {
  const studio = getStudioConfig(studioKey);
  if (!studio) return [];

  return withCache(`studio:${studio.key}:${moviePages}:${tvPages}`, async () => {
    if (Array.isArray(studio.collectionIds) && studio.collectionIds.length > 0) {
      const collectionResults = await Promise.all(
        studio.collectionIds.map((id) => requestTMDB(`/collection/${id}`).catch(() => []))
      );
      const movies = normalizeList(collectionResults.flat(), "movie", studio.shortLabel || studio.label);
      return dedupeMedia(movies).sort((a, b) => (a.releaseYear || 0) - (b.releaseYear || 0));
    }

    const companyParam = studio.companyIds?.join("|") || "";
    const networkParam = studio.networkIds?.join("|") || "";
    const providerParam = studio.providerIds?.join("|") || "";
    const keywordParam = studio.keywordIds?.join("|") || "";
    const excludeCompaniesParam = studio.excludeCompanyIds?.join(",") || "";

    const factories = [];

    if (providerParam) {
      for (let i = 1; i <= moviePages; i++) {
        factories.push({
          type: "movie",
          fn: () =>
            requestTMDB("/discover/movie", {
              with_watch_providers: providerParam,
              watch_region: "IN",
              sort_by: "popularity.desc",
              page: String(i),
            }),
        });
      }
      for (let i = 1; i <= tvPages; i++) {
        factories.push({
          type: "tv",
          fn: () =>
            requestTMDB("/discover/tv", {
              with_watch_providers: providerParam,
              watch_region: "IN",
              sort_by: "popularity.desc",
              page: String(i),
            }),
        });
      }
    }

    if (keywordParam) {
      for (let i = 1; i <= moviePages; i++) {
        factories.push({
          type: "movie",
          fn: () =>
            requestTMDB("/discover/movie", {
              with_keywords: keywordParam,
              ...(excludeCompaniesParam ? { without_companies: excludeCompaniesParam } : {}),
              sort_by: "popularity.desc",
              page: String(i),
            }),
        });
      }
      for (let i = 1; i <= tvPages; i++) {
        factories.push({
          type: "tv",
          fn: () =>
            requestTMDB("/discover/tv", {
              with_keywords: keywordParam,
              ...(excludeCompaniesParam ? { without_companies: excludeCompaniesParam } : {}),
              sort_by: "popularity.desc",
              page: String(i),
            }),
        });
      }
    } else {
      if (companyParam) {
        for (let i = 1; i <= moviePages; i++) {
          factories.push({
            type: "movie",
            fn: () =>
              requestTMDB("/discover/movie", {
                with_companies: companyParam,
                sort_by: "popularity.desc",
                page: String(i),
              }),
          });
        }
      }
      if (networkParam) {
        for (let i = 1; i <= tvPages; i++) {
          factories.push({
            type: "tv",
            fn: () =>
              requestTMDB("/discover/tv", {
                with_networks: networkParam,
                sort_by: "popularity.desc",
                page: String(i),
              }),
          });
        }
      }
    }

    const rawResults = await batchFetch(factories.map((f) => f.fn), 8);
    const brandName = studio.shortLabel || studio.label;
    const normalized = rawResults.flatMap((res, idx) =>
      normalizeList(res, factories[idx].type, brandName)
    );

    return dedupeMedia(normalized).sort(
      (a, b) => computeStudioRelevanceScore(b) - computeStudioRelevanceScore(a)
    );
  });
};

export const fetchMultilingualContent = async ({ moviePages = 1, tvPages = 1 } = {}) =>
  withCache(`multilingual:${moviePages}:${tvPages}`, async () => {
    const languages = [
      { code: "hi", label: "Hindi" },
      { code: "en", label: "English" },
    ];

    const factories = [];
    for (const { code } of languages) {
      for (let p = 1; p <= moviePages; p++) {
        factories.push({
          type: "movie",
          fn: () =>
            requestTMDB("/discover/movie", {
              with_original_language: code,
              sort_by: "popularity.desc",
              watch_region: "IN",
              page: String(p),
            }),
        });
      }
      for (let p = 1; p <= tvPages; p++) {
        factories.push({
          type: "tv",
          fn: () =>
            requestTMDB("/discover/tv", {
              with_original_language: code,
              sort_by: "popularity.desc",
              watch_region: "IN",
              page: String(p),
            }),
        });
      }
    }

    const rawResults = await batchFetch(factories.map((f) => f.fn), 8);
    const combined = dedupeMedia(
      rawResults.flatMap((res, idx) => normalizeList(res, factories[idx].type))
    );

    return buildCreativeRails(combined);
  });

export const fetchTMDBDataSet = fetchTMDBCatalog;

// ─── Creative OTT Rail Curation (Zero Cross-Row Duplicates + Mixed Rows) ─
const CREATIVE_GENRE_TITLES = {
  Action: "Explosive Action",
  Adventure: "Epic Adventures",
  Animation: "Anime & Animation",
  Comedy: "Comedy Central",
  Crime: "Crime & Underworld",
  Drama: "Gripping Dramas",
  Family: "For the Whole Family",
  Fantasy: "Worlds Beyond Your Own",
  History: "Echoes of the Past",
  Horror: "After Dark Horrors",
  Kids: "Kids Corner",
  Music: "Turn It Up",
  Mystery: "Mind-Bending Mysteries",
  Romance: "Heartfelt Romance",
  "Sci-Fi": "Beyond the Stars",
  Thriller: "Edge of Your Seat",
  War: "Battles Worth Remembering",
};

const RAIL_PRIORITY = [
  "Action", "Thriller", "Sci-Fi", "Drama", "Comedy",
  "Animation", "Family", "Fantasy", "Crime", "Horror",
  "Adventure", "Mystery", "Romance", "Kids", "History", "War", "Music",
];

export const buildCreativeRails = (items, { minItemsPerRail = 5, studioLabel = "" } = {}) => {
  const list = dedupeMedia(Array.isArray(items) ? items : []);
  if (list.length === 0) return [];

  const prefix = studioLabel ? `${studioLabel} ` : "";
  const rails = [];
  const assignedItemIds = new Set();

  const popular = mixMoviesAndTV(
    list.filter((i) => i.type === "movie" && Number(i.rating) > 0).sort((a, b) => computeStudioRelevanceScore(b) - computeStudioRelevanceScore(a)),
    list.filter((i) => i.type === "tv" && Number(i.rating) > 0).sort((a, b) => computeStudioRelevanceScore(b) - computeStudioRelevanceScore(a)),
    { limit: 16 }
  );

  if (popular.length > 0) {
    popular.forEach((item) => assignedItemIds.add(item.id));
    rails.push({
      title: studioLabel ? `${prefix}Featured & Top Rated` : "Popular Movies & TV Series",
      items: popular,
      showViewAll: true,
    });
  }

  // Dedicated Movies / Series split using remaining unassigned items
  if (studioLabel) {
    const moviesOnly = list
      .filter((i) => i.type === "movie" && !assignedItemIds.has(i.id))
      .slice(0, 20);
    const tvOnly = list
      .filter((i) => i.type === "tv" && !assignedItemIds.has(i.id))
      .slice(0, 20);

    if (moviesOnly.length >= minItemsPerRail) {
      moviesOnly.forEach((item) => assignedItemIds.add(item.id));
      rails.push({ title: `${prefix}Blockbuster Movies`, items: moviesOnly, showViewAll: true });
    }
    if (tvOnly.length >= minItemsPerRail) {
      tvOnly.forEach((item) => assignedItemIds.add(item.id));
      rails.push({ title: `${prefix}Originals & Series`, items: tvOnly, showViewAll: true });
    }
  }

  const usedGenres = new Set();

  for (const genre of RAIL_PRIORITY) {
    const genreMovies = list.filter(
      (i) => i.type === "movie" && (i.category || []).includes(genre) && !assignedItemIds.has(i.id)
    );
    const genreTV = list.filter(
      (i) => i.type === "tv" && (i.category || []).includes(genre) && !assignedItemIds.has(i.id)
    );

    const mixedGenreItems = mixMoviesAndTV(genreMovies, genreTV, { limit: 25 });
    if (mixedGenreItems.length < minItemsPerRail) continue;

    const title = CREATIVE_GENRE_TITLES[genre] || genre;
    if (usedGenres.has(title)) continue;
    usedGenres.add(title);

    mixedGenreItems.forEach((item) => assignedItemIds.add(item.id));

    rails.push({
      title,
      items: mixedGenreItems,
      showViewAll: rails.length < 6,
    });
  }

  if (rails.length === 0 && list.length > 0) {
    rails.push({ title: `${prefix}Catalog`, items: list.slice(0, 25), showViewAll: false });
  }

  return rails;
};

export const buildStudioRails = (items, studioKey) => {
  const studio = getStudioConfig(studioKey);
  return buildCreativeRails(items, {
    minItemsPerRail: 4,
    studioLabel: studio?.shortLabel || studio?.label || "",
  });
};