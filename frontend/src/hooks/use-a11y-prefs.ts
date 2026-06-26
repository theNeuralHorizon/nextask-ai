import { useEffect } from "react";

export function useA11yPrefs() {
  useEffect(() => {
    const updateA11yClasses = () => {
      const contrast = localStorage.getItem("a11y-contrast") === "high";
      const motion = localStorage.getItem("a11y-motion") === "reduce";
      const textSize = localStorage.getItem("a11y-text-size") === "large";

      const html = document.documentElement;
      
      if (contrast) {
        html.classList.add("a11y-high-contrast");
      } else {
        html.classList.remove("a11y-high-contrast");
      }

      if (motion) {
        html.classList.add("a11y-reduce-motion");
      } else {
        html.classList.remove("a11y-reduce-motion");
      }

      if (textSize) {
        html.classList.add("a11y-large-text");
      } else {
        html.classList.remove("a11y-large-text");
      }
    };

    updateA11yClasses();

    // Listen for custom change events
    window.addEventListener("a11y-prefs-changed", updateA11yClasses);
    return () => window.removeEventListener("a11y-prefs-changed", updateA11yClasses);
  }, []);
}
