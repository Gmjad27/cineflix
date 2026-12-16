import React, { useRef, useState, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useInView from '../../hooks/useInView';
import { getRailScroll, saveRailScroll } from '../../utils/scrollMemory';

export default function RailRow({
    title,
    titleAlt,
    tag,
    showAccentBar = true,
    items = [],
    renderItem,
    eager = false,
    ranked = false,
    showViewAll = true,
    showExploreAll = true,
    view,
    headerArrows = false,
    railKey,
    setTrackRef,
    onRailScroll: externalOnRailScroll,
}) {
    const navigate = useNavigate();
    const { pathname, search } = useLocation();
    const [sectionRef, inView] = useInView('450px 0px');
    const trackRef = useRef(null);
    const rafRef = useRef(null);
    const pendingRestoreRef = useRef(null);
    const initializedStorageKeyRef = useRef('');

    const [scrollMetrics, setScrollMetrics] = useState({
        canScroll: false,
        isAtStart: true,
        isAtEnd: true,
        activePage: 0,
        totalPages: 1,
    });

    const displayTitle = title || titleAlt || '';
    const firstItemKey = useMemo(() => {
        const first = items[0];
        if (!first) return '';
        return String(first.storageKey ?? first.streamId ?? first.id ?? first.studio ?? '');
    }, [items]);

    const storageKey = useMemo(() => {
        const id = railKey || displayTitle || tag || '';
        return id ? `${pathname}${search}::${id}` : '';
    }, [pathname, search, railKey, displayTitle, tag]);

    const cachedScroll = storageKey ? getRailScroll(storageKey) : null;
    if (initializedStorageKeyRef.current !== storageKey) {
        initializedStorageKeyRef.current = storageKey;
        if (cachedScroll && cachedScroll.scrollLeft > 4) {
            const skipContinueReset =
                railKey === 'continue-watching' &&
                cachedScroll.firstId &&
                firstItemKey &&
                String(cachedScroll.firstId) !== String(firstItemKey);
            pendingRestoreRef.current = skipContinueReset ? null : cachedScroll.scrollLeft;
        } else {
            pendingRestoreRef.current = null;
        }
    }

    const shouldRender = eager || inView || Boolean(cachedScroll && cachedScroll.scrollLeft > 4);
    const canExplore =
        Boolean(title) &&
        showViewAll &&
        showExploreAll !== false &&
        view !== 'hidden' &&
        items.length > 0;

    const measureTrack = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;

        const { scrollLeft, scrollWidth, clientWidth } = el;
        const maxScroll = Math.max(0, scrollWidth - clientWidth);
        const canScroll = maxScroll > 6;
        const isAtStart = scrollLeft <= 4;
        const isAtEnd = !canScroll || Math.ceil(scrollLeft) >= maxScroll - 4;

        const stepWidth = Math.max(1, clientWidth * 0.85);
        const rawPages = canScroll ? Math.max(2, Math.ceil(maxScroll / stepWidth) + 1) : 1;
        const totalPages = Math.min(rawPages, 10);
        const activePage =
            canScroll && totalPages > 1
                ? Math.min(totalPages - 1, Math.round((scrollLeft / maxScroll) * (totalPages - 1)))
                : 0;

        setScrollMetrics((prev) => {
            if (
                prev.canScroll === canScroll &&
                prev.isAtStart === isAtStart &&
                prev.isAtEnd === isAtEnd &&
                prev.activePage === activePage &&
                prev.totalPages === totalPages
            ) {
                return prev;
            }
            return { canScroll, isAtStart, isAtEnd, activePage, totalPages };
        });
    }, []);

    const restorePendingScroll = useCallback(() => {
        const target = pendingRestoreRef.current;
        const el = trackRef.current;
        if (target === null || !el) return;

        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        if (maxScroll <= 0) return;

        el.scrollLeft = Math.min(target, maxScroll);
        if (maxScroll >= target - 4) {
            pendingRestoreRef.current = null;
        }
        measureTrack();
    }, [measureTrack]);

    const cancelPendingRestore = useCallback(() => {
        pendingRestoreRef.current = null;
    }, []);

    const assignTrackRef = useCallback(
        (node) => {
            trackRef.current = node;
            if (typeof setTrackRef === 'function' && railKey) {
                setTrackRef(railKey)(node);
            }
            if (node) {
                restorePendingScroll();
            }
        },
        [setTrackRef, railKey, restorePendingScroll]
    );

    const handleNativeScroll = useCallback(() => {
        if (typeof externalOnRailScroll === 'function' && railKey) {
            externalOnRailScroll(railKey);
        }
        if (rafRef.current) return;
        rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            const el = trackRef.current;
            if (el && storageKey && pendingRestoreRef.current === null) {
                saveRailScroll(storageKey, el.scrollLeft, firstItemKey);
            }
            measureTrack();
        });
    }, [externalOnRailScroll, railKey, storageKey, firstItemKey, measureTrack]);

    useEffect(() => {
        return () => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
        };
    }, []);

    useLayoutEffect(() => {
        if (!shouldRender) return;
        restorePendingScroll();
    }, [shouldRender, items.length, restorePendingScroll]);

    useEffect(() => {
        if (!shouldRender) return undefined;
        const el = trackRef.current;
        restorePendingScroll();
        measureTrack();

        let resizeObserver = null;
        if (el && typeof ResizeObserver !== 'undefined') {
            resizeObserver = new ResizeObserver(() => {
                restorePendingScroll();
                measureTrack();
            });
            resizeObserver.observe(el);
        }

        window.addEventListener('resize', measureTrack, { passive: true });
        return () => {
            resizeObserver?.disconnect();
            window.removeEventListener('resize', measureTrack);
        };
    }, [shouldRender, items.length, restorePendingScroll, measureTrack]);

    const scrollByDirection = useCallback((direction) => {
        const el = trackRef.current;
        if (!el) return;
        const distance = Math.max(260, el.clientWidth * 0.85) * direction;
        el.scrollBy({
            left: distance,
            behavior: 'smooth',
        });
    }, []);

    const scrollToPage = useCallback(
        (pageIndex) => {
            const el = trackRef.current;
            if (!el || scrollMetrics.totalPages <= 1) return;
            const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
            el.scrollTo({
                left: (pageIndex / (scrollMetrics.totalPages - 1)) * maxScroll,
                behavior: 'smooth',
            });
        },
        [scrollMetrics.totalPages]
    );

    const handleViewAll = useCallback(() => {
        if (!items || items.length === 0) return;
        const targetTitle = displayTitle || 'Explore All';
        const titleParam = encodeURIComponent(targetTitle);
        navigate(`/viewall?title=${titleParam}`, {
            state: { title: targetTitle, items },
        });
    }, [items, displayTitle, navigate]);

    if (shouldRender && (!items || items.length === 0)) return null;

    const { canScroll, isAtStart, isAtEnd, activePage, totalPages } = scrollMetrics;
    const hasHeader = Boolean(displayTitle || tag);

    return (
        <section
            ref={sectionRef}
            className="relative flex flex-col gap-3 sm:gap-3.5 mb-8 sm:mb-10 md:mb-12 group/rail z-10 md:hover:z-30 overflow-hidden"
        >
            {/* ── Redesigned Rail Header ── */}
            {hasHeader && (
                <div className="flex items-center justify-between gap-3 px-1 sm:px-0 select-none">
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                        {/* Optional Live / Channel Tag Pill */}
                        {tag && (
                            <>
                                <span
                                    className={`inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-black uppercase tracking-[0.14em] shrink-0 ${tag === 'LIVE' ? 'text-[#ff3b47]' : 'text-red-400'
                                        }`}
                                >
                                    {tag === 'LIVE' && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#ff3b47] animate-pulse" />
                                    )}
                                    {tag}
                                </span>
                                <span className="w-px h-3.5 sm:h-4 bg-white/15 shrink-0" aria-hidden="true" />
                            </>
                        )}

                        {/* Crimson Accent Bar */}
                        {showAccentBar && (
                            <span
                                aria-hidden="true"
                                className={`w-[3px] sm:w-1 rounded-full shrink-0 md:transition-all md:duration-200 ${ranked
                                    ? 'h-5 sm:h-6 bg-gradient-to-b from-[#E50914] to-amber-400'
                                    : 'h-4 sm:h-5 bg-[#E50914] md:group-hover/rail:h-6'
                                    }`}
                            />
                        )}

                        {/* Heading / Explore Trigger */}
                        {canExplore ? (
                            <button
                                type="button"
                                onClick={handleViewAll}
                                className="group/title flex items-center gap-2 sm:gap-2.5 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-md"
                            >
                                <h2 className="text-[16px] sm:text-xl md:text-[22px] font-extrabold tracking-tight text-white/95 md:group-hover/rail:text-white truncate font-sans">
                                    {displayTitle}
                                </h2>

                                {ranked && (
                                    <span className="shrink-0 px-2 py-0.5 rounded-md bg-[#E50914]/20 border border-[#E50914]/40 text-[10px] font-black uppercase tracking-wider text-red-400">
                                        Top 10
                                    </span>
                                )}

                                <span
                                    className="
                    shrink-0 inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full
                    bg-white/[0.06] border border-white/10 text-[11px] font-semibold text-gray-300
                    active:scale-95 active:bg-white/15
                    md:opacity-0 md:-translate-x-1.5 md:group-hover/rail:opacity-100 md:group-hover/rail:translate-x-0
                    md:hover:bg-[#E50914]/20 md:hover:border-[#E50914]/45 md:hover:text-white
                    md:transition-all md:duration-200
                  "
                                >
                                    <span className="hidden sm:inline">Explore All</span>
                                    <i className="fa-solid fa-chevron-right text-[9px] text-[#E50914]" />
                                </span>
                            </button>
                        ) : (
                            <div className="flex items-center gap-2 min-w-0">
                                <h2 className="text-[16px] sm:text-xl md:text-[22px] font-extrabold tracking-tight text-white/95 truncate font-sans">
                                    {displayTitle}
                                </h2>
                                {ranked && (
                                    <span className="shrink-0 px-2 py-0.5 rounded-md bg-[#E50914]/20 border border-[#E50914]/40 text-[10px] font-black uppercase tracking-wider text-red-400">
                                        Top 10
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Right Header Controls: Circular Arrows (Live/Compact) OR Segmented Page Indicator (VOD) */}
                    {canScroll && (
                        <div className="flex items-center gap-2 shrink-0">
                            {headerArrows ? (
                                <div className="hidden sm:flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => scrollByDirection(-1)}
                                        disabled={isAtStart}
                                        aria-label={`Scroll ${displayTitle || 'rail'} left`}
                                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center transition-colors ${isAtStart
                                            ? 'border-white/5 bg-white/[0.02] text-white/25 cursor-not-allowed'
                                            : 'border-white/15 bg-white/[0.06] text-white/85 md:hover:bg-[#E50914] md:hover:border-[#E50914] md:hover:text-white cursor-pointer'
                                            }`}
                                    >
                                        <i className="fa-solid fa-chevron-left text-[11px]" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => scrollByDirection(1)}
                                        disabled={isAtEnd}
                                        aria-label={`Scroll ${displayTitle || 'rail'} right`}
                                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center transition-colors ${isAtEnd
                                            ? 'border-white/5 bg-white/[0.02] text-white/25 cursor-not-allowed'
                                            : 'border-white/15 bg-white/[0.06] text-white/85 md:hover:bg-[#E50914] md:hover:border-[#E50914] md:hover:text-white cursor-pointer'
                                            }`}
                                    >
                                        <i className="fa-solid fa-chevron-right text-[11px]" />
                                    </button>
                                </div>
                            ) : (
                                totalPages > 1 && (
                                    <div
                                        role="tablist"
                                        aria-label={`${displayTitle || 'Rail'} pages`}
                                        className="hidden md:flex items-center gap-1 px-2 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] opacity-0 group-hover/rail:opacity-100 transition-opacity duration-200"
                                    >
                                        {Array.from({ length: totalPages }).map((_, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                aria-label={`Go to page ${idx + 1}`}
                                                onClick={() => scrollToPage(idx)}
                                                className={`h-1 rounded-full transition-all duration-200 cursor-pointer ${idx === activePage
                                                    ? 'w-4 bg-[#E50914]'
                                                    : 'w-2 bg-white/25 md:hover:bg-white/55'
                                                    }`}
                                            />
                                        ))}
                                    </div>
                                )
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* ── Scroll Track + Desktop Edge Paddles ── */}
            <div className="relative">
                {/* Desktop Left Floating Paddle (VOD rails) */}
                {!headerArrows && canScroll && !isAtStart && (
                    <button
                        type="button"
                        aria-label={`Scroll ${displayTitle || 'rail'} left`}
                        onClick={() => scrollByDirection(-1)}
                        className="
              hidden md:flex items-center justify-center
              absolute left-1 lg:left-2 top-1/2 -translate-y-1/2 z-40
              w-10 h-16 lg:w-11 lg:h-20 rounded-xl
              bg-black/80 border border-white/15 text-white shadow-2xl
              opacity-0 pointer-events-none
              md:group-hover/rail:opacity-100 md:group-hover/rail:pointer-events-auto
              md:hover:bg-[#E50914] md:hover:border-[#E50914]
              transition-all duration-200 cursor-pointer
            "
                    >
                        <i className="fa-solid fa-chevron-left text-lg" />
                    </button>
                )}

                {shouldRender ? (
                    <div
                        ref={assignTrackRef}
                        onScroll={handleNativeScroll}
                        onTouchStart={cancelPendingRestore}
                        onWheel={cancelPendingRestore}
                        onPointerDown={cancelPendingRestore}
                        style={{ WebkitOverflowScrolling: 'touch' }}
                        className={`
              flex items-center overflow-x-auto overflow-y-hidden overscroll-x-contain [touch-action:pan-x_pan-y]
              py-2 -my-2 md:py-4 md:-my-4 px-1 sm:px-0
              [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]
              [&>div:first-child>div]:!origin-left [&>div:first-child>a]:!origin-left
              [&>div:last-child>div]:!origin-right [&>div:last-child>a]:!origin-right
              ${ranked ? 'gap-3.5 sm:gap-5' : 'gap-2.5 sm:gap-3.5'}
            `}
                    >
                        {items.map((item, idx) => {
                            const itemKey =
                                item?.storageKey ??
                                item?.streamId ??
                                (item?.id !== undefined && item?.id !== null
                                    ? `${item.type || ''}:${item.id}`
                                    : item?.studio ?? idx);
                            return (
                                <div className="flex-shrink-0" key={itemKey}>
                                    {renderItem(item, idx)}
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    /* Lightweight Responsive Skeleton Placeholder */
                    <div
                        className="flex items-center gap-2.5 sm:gap-3.5 py-2 -my-2 md:py-4 md:-my-4 px-1 sm:px-0 overflow-hidden"
                        aria-hidden="true"
                    >
                        {Array.from({ length: 7 }).map((_, idx) => (
                            <div
                                key={idx}
                                className="flex-shrink-0 w-32 sm:w-36 md:w-44 lg:w-48 aspect-[2/3] rounded-xl bg-white/[0.04] border border-white/[0.08]"
                            />
                        ))}
                    </div>
                )}

                {/* Desktop Right Floating Paddle (VOD rails) */}
                {!headerArrows && canScroll && !isAtEnd && (
                    <button
                        type="button"
                        aria-label={`Scroll ${displayTitle || 'rail'} right`}
                        onClick={() => scrollByDirection(1)}
                        className="
              hidden md:flex items-center justify-center
              absolute right-1 lg:right-2 top-1/2 -translate-y-1/2 z-40
              w-10 h-16 lg:w-11 lg:h-20 rounded-xl
              bg-black/80 border border-white/15 text-white shadow-2xl
              opacity-0 pointer-events-none
              md:group-hover/rail:opacity-100 md:group-hover/rail:pointer-events-auto
              md:hover:bg-[#E50914] md:hover:border-[#E50914]
              transition-all duration-200 cursor-pointer
            "
                    >
                        <i className="fa-solid fa-chevron-right text-lg" />
                    </button>
                )}
            </div>
        </section>
    );
}
