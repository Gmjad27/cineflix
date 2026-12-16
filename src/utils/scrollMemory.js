// Session-scoped in-memory scroll caches so mobile Back navigation
// restores both vertical page offset and horizontal rail scroll positions.

const pageScrollMap = new Map();
const railScrollMap = new Map();

export const savePageScroll = (routeKey, scrollY) => {
  if (!routeKey) return;
  pageScrollMap.set(routeKey, Math.max(0, Number(scrollY) || 0));
};

export const getPageScroll = (routeKey) => {
  if (!routeKey) return 0;
  return pageScrollMap.get(routeKey) || 0;
};

export const saveRailScroll = (storageKey, scrollLeft, firstId = '') => {
  if (!storageKey) return;
  railScrollMap.set(storageKey, {
    scrollLeft: Math.max(0, Number(scrollLeft) || 0),
    firstId: firstId ?? '',
  });
};

export const getRailScroll = (storageKey) => {
  if (!storageKey) return null;
  return railScrollMap.get(storageKey) || null;
};
