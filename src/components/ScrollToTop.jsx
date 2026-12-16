import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { getPageScroll, savePageScroll } from "../utils/scrollMemory";

export default function ScrollToTop() {
  const { pathname, search, state } = useLocation();
  const navigationType = useNavigationType();
  const prevWasModalRef = useRef(false);
  const routeKey = `${pathname}${search}`;
  const activeRouteRef = useRef(routeKey);
  const restoringRef = useRef(false);

  // Record scroll position continuously for the active route
  useEffect(() => {
    activeRouteRef.current = routeKey;
    const handleScroll = () => {
      if (restoringRef.current) return;
      savePageScroll(activeRouteRef.current, window.scrollY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [routeKey]);

  useEffect(() => {
    const isModalPopup = Boolean(state?.backgroundLocation);
    const wasModalPopup = prevWasModalRef.current;
    prevWasModalRef.current = isModalPopup;

    // Preserve background page scroll position when opening or closing a desktop popup modal
    if (isModalPopup || wasModalPopup) return undefined;

    if (navigationType === "POP") {
      const savedY = getPageScroll(routeKey);
      if (savedY <= 0) return undefined;

      restoringRef.current = true;
      let frameId = null;
      let attempts = 0;

      const cancelRestore = () => {
        restoringRef.current = false;
        if (frameId !== null) cancelAnimationFrame(frameId);
      };

      const applyRestore = () => {
        if (!restoringRef.current) return;
        window.scrollTo(0, savedY);
        attempts += 1;

        const closeEnough = Math.abs(window.scrollY - savedY) <= 4;
        if (closeEnough || attempts >= 15) {
          restoringRef.current = false;
          return;
        }
        frameId = requestAnimationFrame(applyRestore);
      };

      window.addEventListener("touchstart", cancelRestore, { once: true, passive: true });
      window.addEventListener("wheel", cancelRestore, { once: true, passive: true });
      frameId = requestAnimationFrame(applyRestore);

      return () => {
        cancelRestore();
        window.removeEventListener("touchstart", cancelRestore);
        window.removeEventListener("wheel", cancelRestore);
      };
    }

    window.scrollTo(0, 0);
    return undefined;
  }, [routeKey, state, navigationType]);

  return null;
}
