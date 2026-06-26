import { useEffect, useState } from "react";

interface AccessibilitySettingsProps {
  open: boolean;
  onClose: () => void;
}

export function AccessibilitySettings({ open, onClose }: AccessibilitySettingsProps) {
  const [contrast, setContrast] = useState(false);
  const [motion, setMotion] = useState(false);
  const [textSize, setTextSize] = useState(false);

  // Load preferences on open
  useEffect(() => {
    if (open) {
      setContrast(localStorage.getItem("a11y-contrast") === "high");
      setMotion(localStorage.getItem("a11y-motion") === "reduce");
      setTextSize(localStorage.getItem("a11y-text-size") === "large");
    }
  }, [open]);

  if (!open) return null;

  const handleToggleContrast = () => {
    const nextValue = !contrast;
    setContrast(nextValue);
    localStorage.setItem("a11y-contrast", nextValue ? "high" : "normal");
    window.dispatchEvent(new Event("a11y-prefs-changed"));
  };

  const handleToggleMotion = () => {
    const nextValue = !motion;
    setMotion(nextValue);
    localStorage.setItem("a11y-motion", nextValue ? "reduce" : "normal");
    window.dispatchEvent(new Event("a11y-prefs-changed"));
  };

  const handleToggleTextSize = () => {
    const nextValue = !textSize;
    setTextSize(nextValue);
    localStorage.setItem("a11y-text-size", nextValue ? "large" : "normal");
    window.dispatchEvent(new Event("a11y-prefs-changed"));
  };

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center p-4 bg-black/60 backdrop-blur-sm anim-slide-in-up"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="w-full max-w-md bg-surface ring-1 ring-white/10 rounded-2xl shadow-2xl overflow-hidden outline-none p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center border-b border-white/5 pb-3">
          <h3 className="text-base font-semibold text-white">Accessibility Settings</h3>
          <button
            onClick={onClose}
            className="text-dim hover:text-white text-xs font-mono cursor-pointer"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Customize your workspace layout. Accessibility adjustments will be saved immediately.
        </p>

        <div className="space-y-4">
          {/* Contrast Toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] ring-1 ring-white/5">
            <div>
              <p className="text-sm font-medium text-foreground">High Contrast</p>
              <p className="text-[10px] text-dim">Deep black surface and sharp hairlines</p>
            </div>
            <button
              onClick={handleToggleContrast}
              className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none cursor-pointer ${
                contrast ? "bg-accent" : "bg-surface-2"
              }`}
            >
              <span
                className={`absolute top-1 left-1 size-4 rounded-full bg-foreground transition-transform ${
                  contrast ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Motion Toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] ring-1 ring-white/5">
            <div>
              <p className="text-sm font-medium text-foreground">Reduced Motion</p>
              <p className="text-[10px] text-dim">Disable streaming and slide-in animations</p>
            </div>
            <button
              onClick={handleToggleMotion}
              className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none cursor-pointer ${
                motion ? "bg-accent" : "bg-surface-2"
              }`}
            >
              <span
                className={`absolute top-1 left-1 size-4 rounded-full bg-foreground transition-transform ${
                  motion ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Text Size Toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] ring-1 ring-white/5">
            <div>
              <p className="text-sm font-medium text-foreground">Large Text</p>
              <p className="text-[10px] text-dim">Increase dashboard base font size to 18px</p>
            </div>
            <button
              onClick={handleToggleTextSize}
              className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none cursor-pointer ${
                textSize ? "bg-accent" : "bg-surface-2"
              }`}
            >
              <span
                className={`absolute top-1 left-1 size-4 rounded-full bg-foreground transition-transform ${
                  textSize ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="bg-accent hover:bg-accent/90 text-foreground text-[11px] font-semibold px-4 py-2 rounded-lg transition-all active:scale-95 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
