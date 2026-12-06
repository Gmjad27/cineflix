export const STUDIO_COLLECTIONS = [
  {
    key: "PRIME VIDEO",
    label: "PRIME VIDEO",
    img: "https://www.pngmart.com/files/23/Prime-Video-Logo-PNG.png",
    bg: "https://1000logos.net/wp-content/uploads/2022/10/Amazon-Prime-Video-Emblem.png",
    color: "#00A8E1",
    companyIds: [21, 41, 60, 20580, 210099],
    networkIds: [1024, 6219, 922]
  },

  {
    key: "APPLE TV PLUS",
    label: "APPLE TV PLUS",
    img: "https://crystalpng.com/wp-content/uploads/2025/11/apple-tv-logo.png",
    bg: "https://cdn.mos.cms.futurecdn.net/8d8GYMeugMGTHYYNzKPdP-2560-80.jpg",
    color: "#A2A2A2",
    companyIds: [127928, 198031],
    networkIds: [2552]
  },
  {
    key: "NETFLIX",
    label: "NETFLIX",
    img: "https://www.pngmart.com/files/21/Netflix-PNG-Photo.png",
    bg: "https://wallpapercave.com/wp/wp14818830.webp",
    color: "#E50914",
    companyIds: [178464, 171251, 193619, 145174],
    networkIds: [213]
  },

  {
    key: "HBO MAX",
    label: "HBO MAX",
    img: "https://hbobulk.com/img/sales-materials/max-white-rgb.png",
    bg: "https://1000logos.net/wp-content/uploads/2022/02/HBO-Max-Logo.png",
    color: "#8A2BE2",
    companyIds: [3268, 7429, 125306, 158691, 14914, 174, 17, 1957, 2785],
    networkIds: [49, 3186, 8304]
  },
  {
    key: "PEACOCK",
    label: "PEACOCK",
    img: "https://cdn2.steamgriddb.com/logo_thumb/3d52c23587285dfba2cd37cf57727d60.png",
    bg: "https://logos-world.net/wp-content/uploads/2023/03/Peacock-Logo.png",
    color: "#F5A623",
    companyIds: [33, 26727, 34047, 12053],
    networkIds: [3353, 6]
  },
  {
    key: "PARAMOUNT",
    label: "PARAMOUNT",
    img: "https://images-wixmp-ed30a86b8c4ca887773594c2.wixmp.com/f/8d42f70b-cd9d-4a9a-b482-9eaa07d6d581/dar2l5m-84429dfd-c9c0-468e-8fcb-ac8e22a15215.png?token=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1cm46YXBwOjdlMGQxODg5ODIyNjQzNzNhNWYwZDQxNWVhMGQyNmUwIiwiaXNzIjoidXJuOmFwcDo3ZTBkMTg4OTgyMjY0MzczYTVmMGQ0MTVlYTBkMjZlMCIsIm9iaiI6W1t7InBhdGgiOiIvZi84ZDQyZjcwYi1jZDlkLTRhOWEtYjQ4Mi05ZWFhMDdkNmQ1ODEvZGFyMmw1bS04NDQyOWRmZC1jOWMwLTQ2OGUtOGZjYi1hYzhlMjJhMTUyMTUucG5nIn1dXSwiYXVkIjpbInVybjpzZXJ2aWNlOmZpbGUuZG93bmxvYWQiXX0.uMQ1hu0YRcXQxNkfxMg16xj-XP6wTXz1xSiacdRcmZQ",
    bg: "https://static0.cbrimages.com/wordpress/wp-content/uploads/2022/09/Paramount-logo.jpg?w=1200&h=675&fit=crop",
    color: "#0064FF",
    companyIds: [4, 6329, 1081, 270146],
    networkIds: [4330, 6631, 2199]
  },
  {
    key: "DISNEY",
    label: "DISNEY",
    img: "https://www.edigitalagency.com.au/wp-content/uploads/new-Disney-logo-white-png-large-size.png",
    bg: "https://slidechef.net/wp-content/uploads/2024/03/disney-cartoons-background.jpg",
    color: "#113CCF",
    companyIds: [2, 8036],
    networkIds: [2739, 4429, 622, 8036]
  },
  {
    key: "MARVEL",
    label: "MARVEL",
    img: "https://upload.wikimedia.org/wikipedia/commons/b/b9/Marvel_Logo.svg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=original",
    bg: "https://www.pngall.com/wp-content/uploads/13/Marvel-Logo-PNG.png",
    color: "#ED1D24",
    companyIds: [420, 7505, 11106, 13252],
    networkIds: []
  },
  {
    key: "DC",
    label: "DC",
    img: "https://i.redd.it/cfvhmn3tv4af1.png",
    bg: "https://images.thedirect.com/media/article_full/dcsetback.jpg",
    color: "#0074E8",
    companyIds: [184898, 9993, 429, 125306, 230018],
    networkIds: []
  },
  // ── New additions ──
  {
    key: "HULU",
    label: "HULU",
    img: "https://cdn.freebiesupply.com/logos/large/2x/hulu-logo-black-and-white.png",
    bg: "https://wallpapers.com/images/hd/hulu-streaming-service-background-9r1x0q0z1s7v9y2g.jpg",
    color: "#1CE783",
    companyIds: [25893, 11461], // Fetches Hulu Original Movies 
    networkIds: [453]           // Fetches Hulu TV Shows
  }

];

export const getStudioConfig = (studioKey) => {
  const key = String(studioKey || "").toUpperCase().trim();
  return STUDIO_COLLECTIONS.find((studio) => studio.key === key) || null;
};

// check OTT company or network
const belongsToStudio = (item, studio) => {
  const companyMatch =
    Array.isArray(item?.production_companies) &&
    item.production_companies.some((c) => studio.companyIds.includes(c.id));

  const networkMatch =
    Array.isArray(item?.networks) &&
    item.networks.some((n) => studio.networkIds.includes(n.id));

  return companyMatch || networkMatch;
};

export const filterByStudioCollection = (items, studioKey, type = "all") => {
  const studio = getStudioConfig(studioKey);
  if (!studio) return [];

  let filtered = (Array.isArray(items) ? items : []).filter((item) =>
    belongsToStudio(item, studio)
  );

  // Separate movies and tv. discover/movie and discover/tv results never
  // carry a media_type field (only /trending and /search/multi do) — so
  // when it's missing, trust that the caller already fetched the right
  // endpoint instead of filtering everything out.
  if (type !== "all") {
    filtered = filtered.filter(
      (item) => !item.media_type || item.media_type === type
    );
  }

  // latest date first
  filtered.sort((a, b) => {
    const dateA = new Date(a.release_date || a.first_air_date || 0);
    const dateB = new Date(b.release_date || b.first_air_date || 0);
    return dateB - dateA;
  });

  return filtered;
};