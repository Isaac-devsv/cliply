"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";

/** Campo de captura opcional con vista previa (JPG, PNG, WebP o GIF · máx. 5 MB). */
export function AttachmentInput({ resetKey, compact }: { resetKey?: unknown; compact?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (inputRef.current) inputRef.current.value = "";
    setPreview(null);
    setError(null);
  }, [resetKey]);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview.url)), [preview]);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setError(null);
    if (!file) return setPreview(null);
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
      e.target.value = "";
      setPreview(null);
      return setError("Solo JPG, PNG, WebP o GIF.");
    }
    if (file.size > 5 * 1024 * 1024) {
      e.target.value = "";
      setPreview(null);
      return setError("La imagen pesa más de 5 MB.");
    }
    setPreview({ url: URL.createObjectURL(file), name: file.name });
  }

  function clear() {
    if (inputRef.current) inputRef.current.value = "";
    setPreview(null);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-3">
        <label className="border-border hover:border-primary/60 hover:text-foreground text-muted-foreground focus-within:ring-ring/50 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-sm transition-colors focus-within:ring-3">
          <ImagePlus className="size-4" aria-hidden />
          {preview ? "Cambiar imagen" : "Adjuntar imagen"}
          <input
            ref={inputRef}
            type="file"
            name="attachment"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            onChange={onChange}
          />
        </label>
        {preview && (
          <span className="bg-muted inline-flex items-center gap-2 rounded-xl py-1 pr-1 pl-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.url} alt="" className="size-8 rounded-lg object-cover" />
            <span className="max-w-40 truncate text-xs">{preview.name}</span>
            <button
              type="button"
              onClick={clear}
              className="hover:bg-background rounded-md p-1"
              aria-label="Quitar imagen"
            >
              <X className="size-3.5" />
            </button>
          </span>
        )}
      </div>
      {!compact && (
        <p className="text-muted-foreground text-xs">JPG, PNG, WebP o GIF · máx. 5 MB</p>
      )}
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
