"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { IconClose, IconSparkle } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

interface ImagePickerProps {
  label: string;
  hint?: string;
  required?: boolean;
  /** Max file size in MB. Default 5. */
  maxMb?: number;
  /** Notifies parent when a file is picked (or cleared). */
  onChange?: (file: File | null) => void;
  className?: string;
}

/**
 * Client-side image picker with a live preview. Until the Supabase
 * migration ships, this just stages the file locally; on publish it
 * will upload to storage and persist the URL on the draft.
 */
export function ImagePicker({
  label,
  hint,
  required,
  maxMb = 5,
  onChange,
  className,
}: ImagePickerProps) {
  const id = React.useId();
  const [preview, setPreview] = React.useState<string | null>(null);
  const [filename, setFilename] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function handle(file: File | null) {
    setError(null);
    if (!file) {
      setPreview(null);
      setFilename(null);
      onChange?.(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("That doesn't look like an image.");
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setError(`Keep it under ${maxMb} MB.`);
      return;
    }
    const url = URL.createObjectURL(file);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(url);
    setFilename(file.name);
    onChange?.(file);
  }

  function clear() {
    if (preview) URL.revokeObjectURL(preview);
    handle(null);
  }

  React.useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  return (
    <div className={cn("block", className)}>
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
        {label}
        {required ? (
          <span aria-hidden className="ml-0.5 text-maroon-800">*</span>
        ) : null}
      </span>

      <AnimatePresence mode="wait" initial={false}>
        {preview ? (
          <motion.div
            key="preview"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="relative mt-2 overflow-hidden rounded-2xl border border-cocoa-700/10 bg-bone-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt="Selected pubmat preview"
              className="block max-h-72 w-full object-cover"
            />
            <button
              type="button"
              onClick={clear}
              className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-cocoa-900/80 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-cream-50 backdrop-blur transition hover:bg-cocoa-900"
            >
              <IconClose className="h-3 w-3" />
              Remove
            </button>
            {filename ? (
              <p className="absolute bottom-3 left-3 max-w-[70%] truncate rounded-full bg-cream-50/90 px-3 py-1 text-[0.65rem] font-medium text-ink-900 backdrop-blur">
                {filename}
              </p>
            ) : null}
          </motion.div>
        ) : (
          <motion.label
            key="picker"
            htmlFor={id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-maroon-700/25 bg-bone-50/60 px-6 py-10 text-center transition hover:border-maroon-700/60 hover:bg-bone-50"
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-maroon-50 text-maroon-800">
              <IconSparkle className="h-4 w-4" />
            </span>
            <p className="font-medium text-ink-900">
              Click to upload an image
            </p>
            <p className="text-xs text-ink-400">
              {hint ?? `PNG or JPG. Up to ${maxMb} MB.`}
            </p>
          </motion.label>
        )}
      </AnimatePresence>

      <input
        id={id}
        type="file"
        accept="image/*"
        required={required && !preview}
        onChange={(e) => handle(e.target.files?.[0] ?? null)}
        className="sr-only"
      />

      {error ? (
        <p className="mt-2 text-xs text-maroon-800" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
