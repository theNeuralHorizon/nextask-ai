import { useEffect, useRef } from "react";

export function useFocusTrap<T extends HTMLElement>(active: boolean, _options?: { label?: string }) {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!active) return;
    const el = ref.current;
    if (!el) return;

    // Find all focusable children
    const focusableSelector =
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const focusableElements = el.querySelectorAll(focusableSelector);
    
    if (focusableElements.length === 0) return;

    const first = focusableElements[0] as HTMLElement;
    const last = focusableElements[focusableElements.length - 1] as HTMLElement;

    // Focus the first element initially
    setTimeout(() => {
      first.focus();
    }, 50);

    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;

      if (e.shiftKey) {
        if (document.activeElement === first) {
          last.focus();
          e.preventDefault();
        }
      } else {
        if (document.activeElement === last) {
          first.focus();
          e.preventDefault();
        }
      }
    };

    el.addEventListener("keydown", handleKeydown);
    return () => el.removeEventListener("keydown", handleKeydown);
  }, [active]);

  return ref;
}
