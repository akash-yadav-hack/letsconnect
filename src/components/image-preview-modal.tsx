"use client";

import { useEffect, useState } from "react";
import { Crop, Loader2, RotateCw, Send, X } from "lucide-react";

type AspectPreset = "original" | "1:1" | "4:3" | "16:9";

export function ImagePreviewModal({
  file,
  sending,
  onCancel,
  onSend,
}: {
  file: File | null;
  sending: boolean;
  onCancel: () => void;
  onSend: (finalFile: File, caption: string) => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [rotation, setRotation] = useState(0);
  const [aspect, setAspect] = useState<AspectPreset>("original");
  const [caption, setCaption] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      setRotation(0);
      setAspect("original");
      setCaption("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!file || !previewUrl) return null;

  async function handleConfirmSend(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    if (rotation % 360 === 0 && aspect === "original") {
      onSend(file, caption.trim());
      return;
    }

    // Apply rotation + center-crop via canvas
    const img = new window.Image();
    img.src = previewUrl;
    await new Promise((resolve) => {
      img.onload = resolve;
    });

    const rotCanvas = document.createElement("canvas");
    const rad = (rotation * Math.PI) / 180;
    const swap = rotation % 180 !== 0;
    rotCanvas.width = swap ? img.height : img.width;
    rotCanvas.height = swap ? img.width : img.height;

    const rotCtx = rotCanvas.getContext("2d");
    if (!rotCtx) {
      onSend(file, caption.trim());
      return;
    }

    rotCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
    rotCtx.rotate(rad);
    rotCtx.drawImage(img, -img.width / 2, -img.height / 2);

    let sx = 0;
    let sy = 0;
    let sw = rotCanvas.width;
    let sh = rotCanvas.height;

    if (aspect !== "original") {
      const targetRatio =
        aspect === "1:1" ? 1 : aspect === "4:3" ? 4 / 3 : 16 / 9;
      const currentRatio = sw / sh;
      if (currentRatio > targetRatio) {
        sw = Math.round(sh * targetRatio);
        sx = Math.round((rotCanvas.width - sw) / 2);
      } else {
        sh = Math.round(sw / targetRatio);
        sy = Math.round((rotCanvas.height - sh) / 2);
      }
    }

    const outCanvas = document.createElement("canvas");
    outCanvas.width = sw;
    outCanvas.height = sh;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) {
      onSend(file, caption.trim());
      return;
    }
    outCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    outCanvas.toBlob(
      (blob) => {
        if (blob) {
          const rotatedFile = new File([blob], file.name, { type: file.type });
          onSend(rotatedFile, caption.trim());
        } else {
          onSend(file, caption.trim());
        }
      },
      file.type,
      0.92
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleConfirmSend}
        className="w-full max-w-lg rounded-2xl bg-[#121215] border border-white/[0.08] overflow-hidden shadow-2xl flex flex-col"
      >
        {/* Top Bar */}
        <div className="h-12 px-4 border-b border-white/[0.06] flex items-center justify-between">
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
            aria-label="Cancel"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-white">Preview Photo</span>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
            title="Rotate 90°"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>

        {/* Image Preview */}
        <div className="p-6 bg-[#0B0B0E] flex items-center justify-center min-h-[280px] max-h-[55vh] overflow-hidden">
          <img
            src={previewUrl}
            alt="Preview"
            style={{
              transform: `rotate(${rotation}deg)`,
              aspectRatio:
                aspect === "original"
                  ? undefined
                  : aspect === "1:1"
                  ? "1 / 1"
                  : aspect === "4:3"
                  ? "4 / 3"
                  : "16 / 9",
            }}
            className={`max-h-[45vh] max-w-full rounded-xl transition-all duration-200 ${
              aspect === "original" ? "object-contain" : "object-cover"
            }`}
          />
        </div>

        {/* Crop Presets */}
        <div className="px-4 py-2 border-t border-white/[0.06] bg-[#121215] flex items-center justify-center gap-2">
          <Crop className="h-3.5 w-3.5 text-zinc-400 mr-1" />
          {(["original", "1:1", "4:3", "16:9"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setAspect(p)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                aspect === p
                  ? "bg-white/15 text-white"
                  : "text-zinc-400 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              {p === "original" ? "Original" : p}
            </button>
          ))}
        </div>

        {/* Caption & Send */}
        <div className="p-3 border-t border-white/[0.06] flex items-center gap-2 bg-[#121215]">
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Add a caption..."
            className="flex-1 rounded-xl bg-[#18181D] border border-white/[0.08] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/20"
          />
          <button
            type="submit"
            disabled={sending}
            className="px-4 py-2 rounded-xl bg-[#FF5A5F] hover:opacity-90 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-1.5 transition"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
