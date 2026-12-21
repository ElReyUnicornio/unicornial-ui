import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { useTheme } from "../theme/ThemeProvider";
import { alertColors } from "./Alert";
import { Button } from "./Button";
import { Modal } from "./Modal";
import {
  cropImage,
  cropRadius,
  fitRatio,
  moveCrop,
  resizeCrop,
  roundCrop,
  type CropHandle,
  type CropRect,
} from "../utils/crop";
import { clamp } from "../utils/number";

interface ImageEditorProps {
  /** The original image, before any edit. */
  file: File;
  /** Crop applied before, so the image can be edited again from where it was left. */
  initial: CropRect | null;
  /** Width / height the crop must keep; free without it. */
  aspectRatio?: number;
  /** Corner radius, as a percentage of the shorter side (0-50). */
  borderRadius?: number;
  /** Returns an error message to keep the editor open. */
  onApply: (file: File, crop: CropRect | null) => string | void;
  onClose: () => void;
  themeVariant?: string;
}

const CORNERS: CropHandle[] = [
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: 1, y: 1 },
];
const EDGES: CropHandle[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

/** Space around the image, so the handles on its edges are fully visible. */
const PADDING = 10;
const HANDLE_SIZE = 10;
/** How close to a handle the pointer grabs it; touch needs more room. */
const HIT_MOUSE = 12;
const HIT_TOUCH = 24;
const MAX_HEIGHT = 380;

const handlePoint = (crop: CropRect, handle: CropHandle) => ({
  x: crop.x + (crop.width * (handle.x + 1)) / 2,
  y: crop.y + (crop.height * (handle.y + 1)) / 2,
});

const handleCursor = ({ x, y }: CropHandle) => {
  if (x === 0) return "ns-resize";
  if (y === 0) return "ew-resize";
  return x === y ? "nwse-resize" : "nesw-resize";
};

interface Drag {
  handle: CropHandle | null;
  crop: CropRect;
  x: number;
  y: number;
}

/** Modal with a canvas to crop an image, with an optional aspect ratio and rounded corners. */
export function ImageEditor({
  file,
  initial,
  aspectRatio,
  borderRadius = 0,
  onApply,
  onClose,
  themeVariant,
}: ImageEditorProps) {
  const { currentColors } = useTheme();
  const helpId = useId();
  const ratio = aspectRatio && aspectRatio > 0 && Number.isFinite(aspectRatio) ? aspectRatio : null;
  const radius = clamp(borderRadius, 0, 50);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [areaWidth, setAreaWidth] = useState(0);
  const [crop, setCrop] = useState<CropRect | null>(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const element = new Image();
    element.onload = () => {
      const { naturalWidth: width, naturalHeight: height } = element;
      // An SVG without its own size has nothing to crop in some browsers.
      if (!width || !height) return setError("This image can't be edited.");
      setImage(element);
      setCrop((current) => {
        const start = current ?? { x: 0, y: 0, width, height };
        // A previous crop is kept unless the ratio changed since then.
        const fits = !ratio || Math.abs(start.width / start.height / ratio - 1) < 0.001;
        return fits ? start : fitRatio(start, ratio, { width, height });
      });
    };
    element.onerror = () => setError("This image can't be edited.");
    element.src = url;
    return () => {
      element.onload = null;
      element.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file, ratio]);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const observer = new ResizeObserver(([entry]) => setAreaWidth(entry.contentRect.width));
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  const size = { width: image?.naturalWidth ?? 1, height: image?.naturalHeight ?? 1 };
  // Screen pixels per image pixel.
  const scale = Math.max(
    0,
    Math.min((areaWidth - PADDING * 2) / size.width, (MAX_HEIGHT - PADDING * 2) / size.height),
  );
  const minSize = scale > 0 ? Math.max(1, 24 / scale) : 1;

  const { primary } = currentColors;
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !image || !crop || scale <= 0) return;

    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const density = window.devicePixelRatio || 1;
    canvas.width = Math.round((width + PADDING * 2) * density);
    canvas.height = Math.round((height + PADDING * 2) * density);
    context.setTransform(density, 0, 0, density, PADDING * density, PADDING * density);
    context.drawImage(image, 0, 0, width, height);

    const box: CropRect = {
      x: crop.x * scale,
      y: crop.y * scale,
      width: crop.width * scale,
      height: crop.height * scale,
    };

    // Everything outside the crop (its rounded corners too) is dimmed.
    context.beginPath();
    context.rect(0, 0, width, height);
    context.roundRect(box.x, box.y, box.width, box.height, cropRadius(box, radius));
    context.fillStyle = "rgba(0, 0, 0, 0.6)";
    context.fill("evenodd");

    context.beginPath();
    for (const third of [1 / 3, 2 / 3]) {
      context.moveTo(box.x + box.width * third, box.y);
      context.lineTo(box.x + box.width * third, box.y + box.height);
      context.moveTo(box.x, box.y + box.height * third);
      context.lineTo(box.x + box.width, box.y + box.height * third);
    }
    context.lineWidth = 1;
    context.strokeStyle = "rgba(255, 255, 255, 0.35)";
    context.stroke();

    // A dark line under the white one keeps the frame visible on light images.
    context.beginPath();
    context.rect(box.x, box.y, box.width, box.height);
    context.lineWidth = 3;
    context.strokeStyle = "rgba(0, 0, 0, 0.35)";
    context.stroke();
    context.lineWidth = 1.5;
    context.strokeStyle = "white";
    context.stroke();

    context.lineWidth = 2;
    context.strokeStyle = primary;
    context.fillStyle = "white";
    for (const handle of ratio ? CORNERS : [...CORNERS, ...EDGES]) {
      const point = handlePoint(box, handle);
      context.beginPath();
      context.arc(point.x, point.y, HANDLE_SIZE / 2, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
  }, [image, crop, scale, radius, ratio, primary]);

  /** Pointer position in image pixels. */
  const pointerPosition = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - PADDING) / scale,
      y: (event.clientY - rect.top - PADDING) / scale,
    };
  };

  /** The handle under the pointer, `null` inside the crop, `undefined` elsewhere. */
  const hitTest = (point: { x: number; y: number }, touch: boolean) => {
    if (!crop) return undefined;
    const reach = (touch ? HIT_TOUCH : HIT_MOUSE) / scale;
    let closest: CropHandle | undefined;
    let best = reach;
    for (const handle of ratio ? CORNERS : [...CORNERS, ...EDGES]) {
      const position = handlePoint(crop, handle);
      const distance = Math.hypot(position.x - point.x, position.y - point.y);
      if (distance <= best) {
        best = distance;
        closest = handle;
      }
    }
    if (closest) return closest;
    const inside =
      point.x >= crop.x &&
      point.x <= crop.x + crop.width &&
      point.y >= crop.y &&
      point.y <= crop.y + crop.height;
    return inside ? null : undefined;
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 || !crop || drag.current) return;
    const point = pointerPosition(event);
    const handle = hitTest(point, event.pointerType === "touch");
    if (handle === undefined) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { handle, crop, ...point };
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const point = pointerPosition(event);
    const start = drag.current;
    if (!start) {
      const handle = hitTest(point, false);
      event.currentTarget.style.cursor =
        handle === undefined ? "default" : handle ? handleCursor(handle) : "move";
      return;
    }
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const dx = point.x - start.x;
    const dy = point.y - start.y;
    setCrop(
      start.handle
        ? resizeCrop(start.crop, start.handle, dx, dy, ratio, size, minSize)
        : moveCrop(start.crop, dx, dy, size),
    );
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    const directions: Record<string, [-1 | 0 | 1, -1 | 0 | 1]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const direction = directions[event.key];
    if (!direction || !crop) return;
    event.preventDefault();
    const step = Math.max(1, Math.round(Math.max(size.width, size.height) / 100));
    const dx = direction[0] * step;
    const dy = direction[1] * step;
    if (!event.shiftKey) return setCrop(moveCrop(crop, dx, dy, size));
    // With a fixed ratio both sides change together, whichever arrow is used.
    const grow = dx + dy;
    setCrop(
      ratio
        ? resizeCrop(crop, { x: 1, y: 1 }, grow, grow / ratio, ratio, size, minSize)
        : resizeCrop(crop, { x: 1, y: 1 }, dx, dy, null, size, minSize),
    );
  };

  const apply = async () => {
    if (!image || !crop) return;
    const area = roundCrop(crop, size);
    const untouched = radius === 0 && area.width === size.width && area.height === size.height;
    setSaving(true);
    setError("");
    try {
      // Nothing to cut: give the original back instead of encoding it again.
      const result = untouched ? file : await cropImage(image, file, crop, radius);
      const problem = onApply(result, untouched ? null : crop);
      if (problem) setError(problem);
    } catch {
      setError("The image could not be cropped.");
    }
    setSaving(false);
  };

  return createPortal(
    // The portal layer ignores pointer events; the editor must receive them. React events also
    // bubble out of a portal, so they stop here: Escape closes only the editor, not a modal
    // around the input, and clicks don't reach the elements that contain it.
    <div
      style={{ pointerEvents: "auto" }}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onClose();
      }}
    >
      <Modal
        title="Edit image"
        onClose={onClose}
        themeVariant={themeVariant}
        style={{ maxWidth: "36rem", maxHeight: "100%", overflowY: "auto" }}
      >
        <div className="flex flex-col gap-4 text-sm">
          <div ref={areaRef} className="flex justify-center">
            <canvas
              ref={canvasRef}
              role="application"
              aria-label="Crop area"
              aria-describedby={helpId}
              tabIndex={0}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onLostPointerCapture={() => {
                drag.current = null;
              }}
              onKeyDown={handleKeyDown}
              className="block touch-none select-none rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              style={{
                width: size.width * scale + PADDING * 2,
                height: size.height * scale + PADDING * 2,
                visibility: image ? undefined : "hidden",
              }}
            />
          </div>
          <span id={helpId} className="sr-only">
          Use the arrow keys to move the crop, and Shift with the arrow keys to resize it.
        </span>

        {error && (
            <p role="alert" style={{ color: alertColors.error.color }}>
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" themeVariant={themeVariant} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              themeVariant={themeVariant}
              disabled={!image || saving}
              onClick={apply}
            >
              Apply
            </Button>
          </div>
        </div>
      </Modal>
    </div>,
    document.getElementById("unicornial-portal") ?? document.body,
  );
}
