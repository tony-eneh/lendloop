"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/convex/lib/constants";
import { Button } from "./ui/button";
import { Label } from "./ui/label";

/** What the form should do with the photo on save. */
export type PhotoChange = { kind: "keep" } | { kind: "remove" } | { kind: "replace"; file: File };

/**
 * Photo picker with preview. Checks type and size in the browser for quick
 * feedback; the server re-checks both before attaching (convex/lib/images.ts).
 */
export function PhotoPicker({
  currentUrl,
  change,
  onChange,
  onError,
}: {
  currentUrl: string | null;
  change: PhotoChange;
  onChange: (change: PhotoChange) => void;
  onError: (message: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (change.kind !== "replace") return setPreview(null);
    const url = URL.createObjectURL(change.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [change]);

  const shown = change.kind === "replace" ? preview : change.kind === "remove" ? null : currentUrl;

  function pick(file: File | undefined) {
    if (!file) return;
    if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
      onError("Photos must be JPEG, PNG or WebP images.");
    } else if (file.size > MAX_IMAGE_BYTES) {
      onError("Photos must be 5 MB or smaller.");
    } else {
      onError(null);
      onChange({ kind: "replace", file });
    }
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor="tool-photo">
        Photo <span className="font-normal text-muted-foreground">(optional)</span>
      </Label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-input bg-muted/50 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          aria-label={shown ? "Change photo" : "Add a photo"}
        >
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="Selected photo" className="size-full object-cover" />
          ) : (
            <ImagePlus aria-hidden className="size-6" />
          )}
        </button>
        <div className="space-y-1.5 text-xs text-muted-foreground">
          <p>JPEG, PNG or WebP, up to 5 MB.</p>
          {shown && (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => onChange(currentUrl ? { kind: "remove" } : { kind: "keep" })}
            >
              <Trash2 aria-hidden />
              Remove photo
            </Button>
          )}
        </div>
      </div>
      <input
        id="tool-photo"
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  );
}

/** Uploads a file to Convex storage and returns its storage id. */
export async function uploadPhoto(uploadUrl: string, file: File): Promise<string> {
  const res = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": file.type }, body: file });
  if (!res.ok) throw new Error("Photo upload failed. Please try again.");
  const { storageId } = (await res.json()) as { storageId: string };
  return storageId;
}
