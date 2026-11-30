import React, { useEffect, useMemo, useState, useCallback, lazy, Suspense } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import RailRow from '../../components/RailRow/RailRow.jsx';
import { useRailScroll } from '../../hooks/useRailScroll';
import PrivacyPolicyPopup, { PRIVACY_POLICY_STORAGE_KEY } from '../../components/PrivacyPolicyPopup/PrivacyPolicyPopup.jsx';
import HeroBanner from '../../components/HeroBanner/HeroBanner.jsx';
import Skeleton from '../../components/Skeleton/Skeleton';
import { STUDIO_COLLECTIONS } from '../../content/studios.js';
import { getContinueWatching, removeContinueWatching } from '../../utils/continueWatching';
import ContinueWatchingCard from '../../components/ContinueWatching/ContinueWatchingCard.jsx';
import { useNetworkStatus } from '../../context/NetworkContext';
import OfflineScreen from '../../components/NetworkStatus/OfflineScreen';
import { getWatchPath, navigateToWatch } from '../../utils/watchNavigation';
import { useProfile } from '../../context/ProfileContext';

const Card = lazy(() => import('../../components/Card/Card'));
const Card2 = lazy(() => import('../../components/Card/Card2'));
const Footer = lazy(() => import('../../components/Footer/Footer'));
const LiveSection = lazy(() => import('../../components/Live/LiveSection'));

const HERO_ROTATE_MS = 8000;

function Home(props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isOnline } = useNetworkStatus();
  const { activeProfileId } = useProfile();

  const data = Array.isArray(props.data) ? props.data : [];
  const homeSections = props.homeSections || { heroBanner: [], rails: [] };
  const heroData = Array.isArray(homeSections.heroBanner) ? homeSections.heroBanner : [];

  const [heroIndex, setHeroIndex] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const [continueWatching, setContinueWatching] = useState(() => getContinueWatching());
  const [privacyPopupOpen, setPrivacyPopupOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(PRIVACY_POLICY_STORAGE_KEY) !== 'true';
  });

  // Track viewport breakpoint for lightweight mobile particle count
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync Continue Watching on window focus or profile switch
  useEffect(() => {
    const refreshContinueWatching = () => setContinueWatching(getContinueWatching());
    refreshContinueWatching();
    window.addEventListener('focus', refreshContinueWatching);
    return () => window.removeEventListener('focus', refreshContinueWatching);
  }, [activeProfileId]);

  const mediaData = useMemo(
    () => (heroData.length > 0 ? heroData.slice(0, 6) : data.slice(0, 6)),
    [data, heroData]
  );

  const currentHero = mediaData[heroIndex % Math.max(mediaData.length, 1)] || null;

  // Redirect legacy ?watch= deep-links to the dedicated Watch page
  const watchId = searchParams.get('watch');
  useEffect(() => {
    if (watchId) {
      navigate(getWatchPath(watchId), { replace: true });
    }
  }, [watchId, navigate]);

  // Auto-rotate Hero Banner (Desktop hover pause only; never sticks on mobile touch)
  useEffect(() => {
    if (mediaData.length < 2 || isHeroPaused) return undefined;
    const interval = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % mediaData.length);
    }, HERO_ROTATE_MS);
    return () => clearInterval(interval);
  }, [mediaData.length, isHeroPaused]);

  // Preload next hero backdrop image
  useEffect(() => {
    if (mediaData.length < 2) return;
    const next = mediaData[(heroIndex + 1) % mediaData.length];
    if (!next) return;
    [next.img, next.name, next.nameImg2].filter(Boolean).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [heroIndex, mediaData]);

  const openWatch = useCallback(
    (id, fallbackType) => {
      if (!id) return;
      const selected = [...mediaData, ...data].find(
        (item) => String(item.id) === String(id)
      );
      navigateToWatch(navigate, {
        itemOrId: id,
        fallbackType,
        item: selected,
        currentLocation: location,
      });
    },
    [mediaData, data, navigate, location]
  );

  // ==========================================
  // Continue Watching Handlers
  // ==========================================
  const handleRemoveContinueWatching = useCallback((e, itemOrStreamId) => {
    e.stopPropagation();
    const identifier =
      typeof itemOrStreamId === 'object'
        ? itemOrStreamId?.storageKey || itemOrStreamId?.streamId || itemOrStreamId?.id || itemOrStreamId?.tmdbId
        : itemOrStreamId;
    if (identifier && typeof removeContinueWatching === 'function') {
      removeContinueWatching(identifier);
      setContinueWatching(getContinueWatching());
    }
  }, []);

  const handleResumeContinueWatching = useCallback(
    (item) => {
      if (!item?.tmdbId) return;
      const isTv = item.type === 'tv';
      const streamId = isTv
        ? `${item.tmdbId}/${item.season || 1}/${item.episode || 1}`
        : String(item.tmdbId);

      navigate(`/streaming/${streamId}`, {
        state: {
          title: item.title,
          episodeName: item.episodeName,
          type: item.type,
          tmdbId: String(item.tmdbId),
          backdrop: item.backdrop,
          poster: item.poster,
          image: item.backdrop || item.poster || item.image,
          season: isTv ? Number(item.season || 1) : undefined,
          episode: isTv ? Number(item.episode || 1) : undefined,
        },
      });
    },
    [navigate]
  );

  const handleOpenContinueDetails = useCallback(
    (cwItem) => {
      if (!cwItem?.tmdbId) return;
      openWatch(`${cwItem.type}_${cwItem.tmdbId}`, cwItem.type);
    },
    [openWatch]
  );

  const renderContinueWatchingItem = useCallback(
    (item) => (
      <ContinueWatchingCard
        item={item}
        onResume={handleResumeContinueWatching}
        onOpenDetails={handleOpenContinueDetails}
        onRemove={handleRemoveContinueWatching}
      />
    ),
    [handleResumeContinueWatching, handleOpenContinueDetails, handleRemoveContinueWatching]
  );

  // ==========================================
  // Rails & Studios Data
  // ==========================================
  const rails = useMemo(
    () =>
      Array.isArray(homeSections.rails) && homeSections.rails.length > 0
        ? homeSections.rails
        : [
          { title: 'TOP 10', items: data.slice(0, 10) },
          { title: 'Popular Movies', items: data.filter((item) => item.type === 'movie').slice(0, 20) },
          { title: 'Popular Shows', items: data.filter((item) => item.type === 'tv').slice(0, 20) },
          { title: 'Top Rated', items: data.filter((item) => item.type === 'movie').slice(20, 40) },
          { title: 'Action Thrillers', items: data.filter((item) => item.category?.includes('Action')).slice(0, 20) },
          { title: 'Comedies', items: data.filter((item) => item.category?.includes('Comedy')).slice(0, 20) },
          { title: 'New Releases', items: data.filter((item) => item.type === 'tv').slice(20, 40) },
        ],
    [data, homeSections.rails]
  );

  const railKeys = useMemo(
    () => [
      ...(continueWatching.length ? ['continue-watching'] : []),
      'Studio',
      ...rails.map((rail, index) => `${rail.title}-${index}`),
    ],
    [rails, continueWatching.length]
  );

  const { scrollState, setTrackRef, onRailScroll, handleRailScroll } = useRailScroll(railKeys);

  const studios = useMemo(
    () =>
      STUDIO_COLLECTIONS.map((studio) => ({
        color: studio.color,
        studio: studio.label,
        img: studio.img,
        bg: studio.bg,
        himg: studio.img,
      })),
    []
  );

  if (props.loading) {
    return (
      <div className="min-h-screen bg-[#07070a] text-white" id="homepage">
        <Skeleton type="banner" />
        <div className="px-3 sm:px-6 md:px-10 lg:px-16 -mt-6 sm:-mt-12 relative z-20 space-y-6 sm:space-y-8">
          {[1, 2, 3, 4, 5].map((section) => (
            <Skeleton key={section} type="section" count={10} />
          ))}
        </div>
      </div>
    );
  }

  // Offline empty catalog state
  if (!props.loading && !isOnline && data.length === 0) {
    return (
      <main className="min-h-screen bg-[#07070a] pt-16 sm:pt-20" id="homepage">
        <OfflineScreen onRetry={props.onRetryCatalog} />
      </main>
    );
  }

  return (
    <main
      className="relative min-h-screen bg-[#07070a] text-white overflow-x-hidden selection:bg-[#E50914] selection:text-white"
      id="homepage"
    >


      <PrivacyPolicyPopup open={privacyPopupOpen} onClose={() => setPrivacyPopupOpen(false)} />

      {/* ===== HERO BILLBOARD (Full-Bleed Top) ===== */}
      <div
        onMouseEnter={() => !isMobile && setIsHeroPaused(true)}
        onMouseLeave={() => !isMobile && setIsHeroPaused(false)}
      >
        <HeroBanner
          mediaData={mediaData}
          currentHero={currentHero}
          heroIndex={heroIndex}
          setHeroIndex={setHeroIndex}
          openWatch={openWatch}
        />
      </div>

      {/* ===== RESPONSIVE OVERLAPPING RAIL STACK ===== */}
      <div className="relative z-20 -mt-6 sm:-mt-16 md:-mt-28 lg:-mt-36 px-3 sm:px-6 md:px-10 lg:px-16 space-y-6 sm:space-y-8 md:space-y-11 pb-14 sm:pb-16">
        <Suspense fallback={<Skeleton type="section" count={10} />}>
          {/* 1. Continue Watching Rail */}
          {continueWatching.length > 0 && (
            <RailRow
              titleAlt="Continue Watching for You"
              railKey="continue-watching"
              items={continueWatching}
              scrollState={scrollState}
              setTrackRef={setTrackRef}
              onRailScroll={onRailScroll}
              handleRailScroll={handleRailScroll}
              view="hidden"
              eager
              renderItem={renderContinueWatchingItem}
            />
          )}

          {/* 2. Studios Collection Rail */}
          <RailRow
            railKey="Studio"
            items={studios}
            scrollState={scrollState}
            setTrackRef={setTrackRef}
            onRailScroll={onRailScroll}
            handleRailScroll={handleRailScroll}
            renderItem={(item) => (
              <Card2
                color={item.color}
                bg={item.img}
                himg={item.himg}
                img={item.img}
                studio={item.studio}
                stu={() => props.stu(item.studio, item.bg)}
              />
            )}
          />
        </Suspense>

        {/* Live Sports & Channels Section (Isolated Suspense so rails never wait on it) */}
        <Suspense fallback={<Skeleton type="live-section" count={6} />}>
          <LiveSection
            title="Live Sports & Matches"
            subtitle="Stream live sporting events & 24/7 sports channels in HD"
          />
        </Suspense>

        {/* 3. Dynamic Content Rails */}
        <Suspense fallback={<Skeleton type="section" count={10} />}>
          {rails.map((rail, index) => {
            const railKey = `${rail.title}-${index}`;
            const isTop10 = rail.title.toUpperCase().includes('TOP 10');
            const visibleItems = rail.items.filter(
              (item) => Number(item.rating?.toFixed(0) || 0) !== 0
            );

            if (!visibleItems.length) return null;

            return (
              <RailRow
                key={railKey}
                title={rail.title}
                railKey={railKey}
                items={visibleItems}
                scrollState={scrollState}
                setTrackRef={setTrackRef}
                onRailScroll={onRailScroll}
                handleRailScroll={handleRailScroll}
                eager={index === 0}
                renderItem={(item, idx) => (
                  <Card
                    sow={openWatch}
                    id={item.id}
                    img={item.name}
                    name={item.name2}
                    type={item.type}
                    rating={item.rating}
                    rank={isTop10 ? idx + 1 : undefined}
                  />
                )}
              />
            );
          })}
        </Suspense>

        <Suspense fallback={null}>
          <Footer />
        </Suspense>
      </div>
    </main>
  );
}

export default React.memo(Home);