import { useEffect } from "react";
import { useAnimate, useReducedMotion } from "framer-motion";

/** Animate tab changes without remounting forms or resetting their drafts. */
export function useDesktopPageMotion<T extends HTMLElement = HTMLDivElement>(view: string, disabled = false) {
  const [scope, animate] = useAnimate<T>();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const element = scope.current;
    if (!element || disabled || reducedMotion ||
      !matchMedia("(min-width: 951px)").matches ||
      element.closest('[data-reduced="true"]')) return;

    const animation = animate(element, {
      opacity: [0.85, 1],
      transform: ["translateY(10px)", "none"],
    }, { duration: 0.3, ease: [0.22, 1, 0.36, 1] });
    return () => {
      animation.stop();
      element.style.removeProperty("transform");
      element.style.removeProperty("opacity");
    };
  }, [view, disabled, reducedMotion, scope, animate]);

  return scope;
}
