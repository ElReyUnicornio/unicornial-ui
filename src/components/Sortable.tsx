import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cx } from "../theme/variants";

/** Props to spread on the element the user grabs (a drag handle or the whole row). */
export interface SortableHandleProps {
  role: "button";
  tabIndex: number;
  "aria-roledescription": string;
  "aria-pressed": boolean;
  "aria-label"?: string;
  "aria-describedby": string;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
  /** Plain values (not CSSProperties) so it spreads cleanly even with another copy of @types/react. */
  style: { touchAction: "none"; cursor?: "grab" | "grabbing" };
}

export interface SortableItemState {
  index: number;
  /** True while this item is being dragged with the pointer or lifted with the keyboard. */
  dragging: boolean;
  handleProps: SortableHandleProps;
}

export interface SortableMessages {
  instructions: string;
  lifted: (label: string, position: number, total: number) => string;
  moved: (label: string, position: number, total: number) => string;
  dropped: (label: string, position: number, total: number) => string;
  canceled: (label: string) => string;
}

export interface SortableProps<T> {
  items: T[];
  getId: (item: T) => string;
  /** Renders one item. Spread `handleProps` on the drag handle (it sets `touch-action: none`). */
  renderItem: (item: T, state: SortableItemState) => ReactNode;
  /** Called with the ids in their new order after a drop that changed something. */
  onReorder: (ids: string[]) => void;
  /** Text read by screen readers for each item (defaults to its id). */
  getLabel?: (item: T) => string;
  direction?: "vertical" | "horizontal";
  disabled?: boolean;
  /** Screen reader texts (English by default). */
  messages?: Partial<SortableMessages>;
  className?: string;
  style?: CSSProperties;
  itemClassName?: string;
}

const defaultMessages: SortableMessages = {
  instructions:
    "Press space or enter to lift the item, use the arrow keys to move it, space or enter to drop it and escape to cancel.",
  lifted: (label, position, total) => `${label} lifted, position ${position} of ${total}.`,
  moved: (label, position, total) => `${label} moved to position ${position} of ${total}.`,
  dropped: (label, position, total) => `${label} dropped at position ${position} of ${total}.`,
  canceled: (label) => `Move of ${label} canceled.`,
};

interface DragState {
  id: string;
  from: number;
  to: number;
  pointerId: number;
  start: number;
  startScroll: number;
  /** Size of the dragged item plus the gap, i.e. how much the others shift. */
  shift: number;
  /** Centers of every item along the axis, in document coordinates at drag start. */
  centers: number[];
  delta: number;
}

let instanceCount = 0;

function move<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Vertical (or horizontal) list reordered by drag and drop with mouse, touch or pen
 * (pointer events on a handle) and with the keyboard (space/enter, arrows, escape).
 */
export function Sortable<T>({
  items,
  getId,
  renderItem,
  onReorder,
  getLabel,
  direction = "vertical",
  disabled = false,
  messages,
  className,
  style,
  itemClassName,
}: SortableProps<T>) {
  const text = { ...defaultMessages, ...messages };
  const vertical = direction === "vertical";
  const [descriptionId] = useState(() => `unicornial-sortable-${++instanceCount}`);
  const nodes = useRef(new Map<string, HTMLElement>());
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  // Keyboard reordering: the order shown while an item is lifted.
  const [keyboard, setKeyboard] = useState<{ id: string; order: string[]; from: number } | null>(
    null,
  );
  // Order shown right after a drop, until `items` comes back reordered from the parent.
  const [optimistic, setOptimistic] = useState<string[] | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const ids = items.map(getId);
  const idsKey = ids.join("\u0000");
  const byId = new Map(items.map((item) => [getId(item), item]));
  const labelOf = (id: string) => {
    const item = byId.get(id);
    return item !== undefined && getLabel ? getLabel(item) : id;
  };

  // New items from the parent replace the optimistic order.
  const [lastKey, setLastKey] = useState(idsKey);
  if (lastKey !== idsKey) {
    setLastKey(idsKey);
    setOptimistic(null);
  }

  const order =
    keyboard?.order ??
    (optimistic && optimistic.length === ids.length && optimistic.every((id) => byId.has(id))
      ? optimistic
      : ids);

  const commit = (next: string[]) => {
    if (next.join("\u0000") === order.join("\u0000") && !keyboard) return;
    setOptimistic(next);
    if (next.join("\u0000") !== idsKey) onReorder(next);
  };

  // Pointer dragging ---------------------------------------------------------------------------

  const updateDelta = (client: number) => {
    const current = dragRef.current;
    if (!current) return;
    const scroll = vertical ? window.scrollY : window.scrollX;
    const delta = client - current.start + (scroll - current.startScroll);
    const center = current.centers[current.from] + delta;
    let to = 0;
    current.centers.forEach((c, i) => {
      if (i !== current.from && c < center) to++;
    });
    const next = { ...current, delta, to };
    dragRef.current = next;
    setDrag(next);
  };

  const lastPointer = useRef(0);
  // Latest render values for the window listeners, which are attached once per drag.
  const latest = useRef({ order, commit, labelOf, text, updateDelta });
  useEffect(() => {
    latest.current = { order, commit, labelOf, text, updateDelta };
  });
  const dragKey = drag ? `${drag.pointerId}:${drag.id}` : null;

  useEffect(() => {
    if (!dragKey) return;
    const updateDelta = (client: number) => latest.current.updateDelta(client);
    const onMove = (event: PointerEvent) => {
      if (event.pointerId !== dragRef.current?.pointerId) return;
      event.preventDefault();
      lastPointer.current = vertical ? event.clientY : event.clientX;
      updateDelta(lastPointer.current);
    };
    const finish = (cancel: boolean) => (event: PointerEvent) => {
      const current = dragRef.current;
      if (!current || event.pointerId !== current.pointerId) return;
      dragRef.current = null;
      setDrag(null);
      if (!cancel && current.to !== current.from) {
        const { order, commit, labelOf, text } = latest.current;
        const next = move(order, current.from, current.to);
        commit(next);
        setAnnouncement(text.dropped(labelOf(current.id), current.to + 1, order.length));
      }
    };
    const onUp = finish(false);
    const onCancel = finish(true);
    // Scrolls the window while the pointer is near its edges.
    let frame = 0;
    const autoScroll = () => {
      const edge = 48;
      const pos = lastPointer.current;
      const max = vertical ? window.innerHeight : window.innerWidth;
      const speed =
        pos < edge ? -(edge - pos) / 4 : pos > max - edge ? (pos - (max - edge)) / 4 : 0;
      if (speed) {
        if (vertical) window.scrollBy(0, speed);
        else window.scrollBy(speed, 0);
        updateDelta(pos);
      }
      frame = requestAnimationFrame(autoScroll);
    };
    frame = requestAnimationFrame(autoScroll);
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [dragKey, vertical]);

  const startDrag = (id: string, event: ReactPointerEvent<HTMLElement>) => {
    if (disabled || keyboard || event.button !== 0) return;
    event.preventDefault();
    const from = order.indexOf(id);
    const rects = order.map((itemId) => nodes.current.get(itemId)?.getBoundingClientRect());
    if (rects.some((rect) => !rect)) return;
    const scroll = vertical ? window.scrollY : window.scrollX;
    const centers = rects.map((rect) =>
      vertical ? rect!.top + rect!.height / 2 + scroll : rect!.left + rect!.width / 2 + scroll,
    );
    const size = (rect: DOMRect) => (vertical ? rect.height : rect.width);
    const startOf = (rect: DOMRect) => (vertical ? rect.top : rect.left);
    const gap =
      rects.length > 1
        ? Math.max(0, startOf(rects[1]!) - (startOf(rects[0]!) + size(rects[0]!)))
        : 0;
    lastPointer.current = vertical ? event.clientY : event.clientX;
    const state: DragState = {
      id,
      from,
      to: from,
      pointerId: event.pointerId,
      start: lastPointer.current,
      startScroll: scroll,
      shift: size(rects[from]!) + gap,
      centers,
      delta: 0,
    };
    dragRef.current = state;
    setDrag(state);
  };

  const offsetOf = (index: number): number => {
    if (!drag) return 0;
    if (index === drag.from) return drag.delta;
    if (drag.from < drag.to && index > drag.from && index <= drag.to) return -drag.shift;
    if (drag.from > drag.to && index >= drag.to && index < drag.from) return drag.shift;
    return 0;
  };

  // Keyboard -----------------------------------------------------------------------------------

  const onKeyDown = (id: string, event: ReactKeyboardEvent<HTMLElement>) => {
    if (disabled || drag) return;
    const key = event.key;
    const total = order.length;
    if (!keyboard) {
      if (key === " " || key === "Enter") {
        event.preventDefault();
        const from = order.indexOf(id);
        setKeyboard({ id, order, from });
        setAnnouncement(text.lifted(labelOf(id), from + 1, total));
      }
      return;
    }
    if (keyboard.id !== id) return;
    const index = keyboard.order.indexOf(id);
    const back = vertical ? "ArrowUp" : "ArrowLeft";
    const forward = vertical ? "ArrowDown" : "ArrowRight";
    if (key === back || key === forward) {
      event.preventDefault();
      const to = key === back ? Math.max(0, index - 1) : Math.min(total - 1, index + 1);
      if (to === index) return;
      setKeyboard({ ...keyboard, order: move(keyboard.order, index, to) });
      setAnnouncement(text.moved(labelOf(id), to + 1, total));
      // Keep focus on the handle after React moves the node.
      const target = event.currentTarget;
      requestAnimationFrame(() => target.focus());
    } else if (key === " " || key === "Enter") {
      event.preventDefault();
      const next = keyboard.order;
      setKeyboard(null);
      setOptimistic(next);
      if (next.join("\u0000") !== idsKey) onReorder(next);
      setAnnouncement(text.dropped(labelOf(id), index + 1, total));
    } else if (key === "Escape" || key === "Tab") {
      if (key === "Escape") event.preventDefault();
      setKeyboard(null);
      setAnnouncement(text.canceled(labelOf(id)));
    }
  };

  const axis = vertical ? "Y" : "X";

  return (
    <div
      className={cx("relative flex", vertical ? "flex-col" : "flex-row", className)}
      style={style}
    >
      {order.map((id, index) => {
        const item = byId.get(id) as T;
        const dragging = drag?.id === id || keyboard?.id === id;
        const handleProps: SortableHandleProps = {
          role: "button",
          tabIndex: disabled ? -1 : 0,
          "aria-roledescription": "sortable",
          "aria-pressed": keyboard?.id === id,
          "aria-label": getLabel ? getLabel(item) : undefined,
          "aria-describedby": descriptionId,
          onPointerDown: (event) => startDrag(id, event),
          onKeyDown: (event) => onKeyDown(id, event),
          style: {
            touchAction: "none",
            cursor: disabled ? undefined : drag?.id === id ? "grabbing" : "grab",
          },
        };
        const offset = offsetOf(index);
        return (
          <div
            key={id}
            ref={(node) => {
              if (node) nodes.current.set(id, node);
              else nodes.current.delete(id);
            }}
            className={cx(
              itemClassName,
              drag &&
                drag.id !== id &&
                "transition-transform duration-150 motion-reduce:transition-none",
            )}
            style={{
              transform: offset ? `translate${axis}(${offset}px)` : undefined,
              position: "relative",
              zIndex: dragging ? 10 : undefined,
              userSelect: drag ? "none" : undefined,
            }}
          >
            {renderItem(item, { index, dragging, handleProps })}
          </div>
        );
      })}
      <p id={descriptionId} hidden>
        {text.instructions}
      </p>
      <div aria-live="assertive" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
