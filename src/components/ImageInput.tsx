import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { Field } from "./Field";
import { alertColors } from "./Alert";
import { ImageEditor } from "./ImageEditor";
import { CloseIcon, CropIcon, UploadIcon } from "./icons";
import { cx, useVariant } from "../theme/variants";
import type { CropRect } from "../utils/crop";

export interface ImageInputProps {
  onChange?: (file: File | null) => void;
  accept?: string;
  /** Maximum size in bytes. */
  maxSize?: number;
  label?: string;
  name?: string;
  id?: string;
  disabled?: boolean;
  /** Shows a button that opens an editor to crop the image. */
  editable?: boolean;
  /** Width / height of the crop, e.g. `16 / 9`. Without it the crop is free. */
  aspectRatio?: number;
  /**
   * Corner radius of the edited image, as a percentage of its shorter side: from 0 (default)
   * to 50, a circle when `aspectRatio` is 1.
   */
  borderRadius?: number;
  /** Name of a variant defined in the theme config (variants[name].imageInput.area). */
  themeVariant?: string;
  className?: string;
}

const PREVIEW_BUTTON =
  "absolute top-2 rounded-full bg-black/60 p-1.5 text-white cursor-pointer hover:bg-black/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent";

/** File input with a drag & drop area, a preview of the chosen image and an editor to crop it. */
export function ImageInput({
  onChange,
  accept = "image/*",
  maxSize,
  label,
  name,
  id,
  disabled,
  editable = true,
  aspectRatio,
  borderRadius,
  themeVariant,
  className = "",
}: ImageInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const { currentColors } = useTheme();
  const area = useVariant("imageInput", themeVariant)("area");
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  /** The file as it was chosen: every edit starts from it, so nothing is lost by editing twice. */
  const [original, setOriginal] = useState<File | null>(null);
  const [edit, setEdit] = useState<CropRect | null>(null);
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  // Release the object URL when the preview changes or the component unmounts.
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  const sizeError = (file: File) =>
    maxSize && file.size > maxSize
      ? `The image must be smaller than ${(maxSize / 1024 / 1024).toFixed(1)} MB.`
      : "";

  /** Keeps the native input in sync so the file is submitted with the form. */
  const syncInput = (file: File) => {
    if (!inputRef.current) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    inputRef.current.files = transfer.files;
  };

  const show = (file: File) => {
    setError("");
    setPreview({ url: URL.createObjectURL(file), name: file.name });
    onChange?.(file);
  };

  const choose = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("The file must be an image.");
    const problem = sizeError(file);
    if (problem) return setError(problem);
    setOriginal(file);
    setEdit(null);
    show(file);
  };

  const applyEdit = (file: File, next: CropRect | null) => {
    // Rounded corners turn a JPEG into a PNG, which can be larger than the original.
    const problem = sizeError(file);
    if (problem) return problem;
    syncInput(file);
    setEdit(next);
    show(file);
    setEditing(false);
  };

  const clear = () => {
    if (inputRef.current) inputRef.current.value = "";
    setPreview(null);
    setOriginal(null);
    setEdit(null);
    setError("");
    onChange?.(null);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = event.dataTransfer.files[0];
    if (file) syncInput(file);
    choose(file);
  };

  return (
    <Field label={label} htmlFor={inputId} themeVariant={themeVariant} className={className}>
      <div className="mb-4 last:mb-0">
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="file"
          accept={accept}
          disabled={disabled}
          className="sr-only"
          onChange={(event) => choose(event.target.files?.[0])}
        />
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label={label ?? "Upload an image"}
          aria-disabled={disabled}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(event) => {
            // Keys pressed on the edit and remove buttons are theirs.
            if (event.target !== event.currentTarget) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cx(
            "relative flex min-h-36 flex-col items-center justify-center gap-2 overflow-hidden",
            "rounded-md border-2 border-dashed p-4 text-center text-sm transition-colors",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
            disabled ? "opacity-50 pointer-events-none" : "cursor-pointer",
            area.className,
          )}
          style={{
            color: currentColors.text,
            borderColor: dragging || preview ? currentColors.primary : currentColors.controlBorder,
            backgroundColor: dragging
              ? "color-mix(in srgb, var(--theme-primary) 10%, transparent)"
              : "transparent",
            ...area.style,
          }}
        >
          {preview ? (
            <>
              <img
                src={preview.url}
                alt={`Preview of ${preview.name}`}
                className={cx("max-h-48 max-w-full object-contain", !edit && "rounded-md")}
              />
              <span className="max-w-full truncate opacity-70">{preview.name}</span>
              {editable && (
                <button
                  type="button"
                  aria-label="Edit image"
                  aria-haspopup="dialog"
                  disabled={disabled}
                  onClick={(event) => {
                    event.stopPropagation();
                    setEditing(true);
                  }}
                  className={cx(PREVIEW_BUTTON, "right-11")}
                >
                  <CropIcon size={14} />
                </button>
              )}
              <button
                type="button"
                aria-label="Remove image"
                disabled={disabled}
                onClick={(event) => {
                  event.stopPropagation();
                  clear();
                }}
                className={cx(PREVIEW_BUTTON, "right-2")}
              >
                <CloseIcon size={14} />
              </button>
            </>
          ) : (
            <>
              <UploadIcon size={28} className="opacity-60" />
              <span>
                <strong style={{ color: currentColors.primary }}>Click to upload</strong> or drag and
                drop an image
              </span>
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-1 text-sm" style={{ color: alertColors.error.color }}>
            {error}
          </p>
        )}
        {editing && original && (
          <ImageEditor
            file={original}
            initial={edit}
            aspectRatio={aspectRatio}
            borderRadius={borderRadius}
            onApply={applyEdit}
            onClose={() => setEditing(false)}
            themeVariant={themeVariant}
          />
        )}
      </div>
    </Field>
  );
}

export default ImageInput;
