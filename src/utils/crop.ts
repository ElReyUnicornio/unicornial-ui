import { clamp } from "./number";

/** Area in pixels of the original image. */
export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageSize {
  width: number;
  height: number;
}

/** Which edges a handle moves: -1 left/top, 1 right/bottom, 0 none. */
export interface CropHandle {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
}

/** Largest crop with `ratio` that fits the image, as close as possible to the center of `crop`. */
export function fitRatio(crop: CropRect, ratio: number, image: ImageSize): CropRect {
  const width = Math.min(image.width, image.height * ratio);
  const height = width / ratio;
  return moveCrop(
    {
      x: crop.x + (crop.width - width) / 2,
      y: crop.y + (crop.height - height) / 2,
      width,
      height,
    },
    0,
    0,
    image,
  );
}

/** Moves the crop, keeping it inside the image. */
export function moveCrop(crop: CropRect, dx: number, dy: number, image: ImageSize): CropRect {
  return {
    ...crop,
    x: clamp(crop.x + dx, 0, image.width - crop.width),
    y: clamp(crop.y + dy, 0, image.height - crop.height),
  };
}

/**
 * Drags one handle by `dx`, `dy`; the opposite side stays in place. With a `ratio` (only
 * for corner handles) the crop keeps it.
 */
export function resizeCrop(
  crop: CropRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  ratio: number | null,
  image: ImageSize,
  minSize: number,
): CropRect {
  const right = crop.x + crop.width;
  const bottom = crop.y + crop.height;
  const maxWidth = handle.x < 0 ? right : image.width - crop.x;
  const maxHeight = handle.y < 0 ? bottom : image.height - crop.y;
  let width = crop.width + dx * handle.x;
  let height = crop.height + dy * handle.y;

  if (ratio) {
    const max = Math.min(maxWidth, maxHeight * ratio);
    const min = Math.min(max, minSize * Math.max(1, ratio));
    width = clamp(Math.max(width, height * ratio), min, max);
    height = width / ratio;
  } else {
    if (handle.x) width = clamp(width, Math.min(minSize, maxWidth), maxWidth);
    if (handle.y) height = clamp(height, Math.min(minSize, maxHeight), maxHeight);
  }

  return {
    x: handle.x < 0 ? right - width : crop.x,
    y: handle.y < 0 ? bottom - height : crop.y,
    width,
    height,
  };
}

/** Whole pixels, never empty and never outside the image. */
export function roundCrop(crop: CropRect, image: ImageSize): CropRect {
  const width = clamp(Math.round(crop.width), 1, image.width);
  const height = clamp(Math.round(crop.height), 1, image.height);
  return {
    x: clamp(Math.round(crop.x), 0, image.width - width),
    y: clamp(Math.round(crop.y), 0, image.height - height),
    width,
    height,
  };
}

/** Corner radius in pixels; `percent` is relative to the shorter side (50 = fully round). */
export const cropRadius = (crop: CropRect, percent: number) =>
  (Math.min(crop.width, crop.height) * percent) / 100;

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/**
 * Cuts `crop` out of the image at its original resolution. The result keeps the format of
 * `source`, except that rounded corners need transparency: a JPEG (or a format the browser
 * can't write) becomes a PNG.
 */
export async function cropImage(
  image: HTMLImageElement,
  source: File,
  crop: CropRect,
  radiusPercent: number,
): Promise<File> {
  const area = roundCrop(crop, { width: image.naturalWidth, height: image.naturalHeight });
  const canvas = document.createElement("canvas");
  canvas.width = area.width;
  canvas.height = area.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");

  if (radiusPercent > 0) {
    context.beginPath();
    context.roundRect(0, 0, area.width, area.height, cropRadius(area, radiusPercent));
    context.clip();
  }
  context.drawImage(image, -area.x, -area.y);

  const keepsFormat =
    source.type in EXTENSIONS && !(source.type === "image/jpeg" && radiusPercent > 0);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, keepsFormat ? source.type : "image/png", 0.92),
  );
  if (!blob) throw new Error("The image could not be encoded");

  // The browser falls back to PNG when it can't write the requested format.
  const name =
    blob.type === source.type
      ? source.name
      : `${source.name.replace(/\.[^.]+$/, "")}.${EXTENSIONS[blob.type] ?? "png"}`;
  return new File([blob], name, { type: blob.type });
}
