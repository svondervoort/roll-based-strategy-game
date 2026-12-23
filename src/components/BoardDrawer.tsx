import { type ReactNode, useState } from "react";

// Slides in from the left over the table. A strip stays visible: hover to peek, click to keep it open.
export function BoardDrawer({
  forceOpen,
  header,
  children,
}: {
  forceOpen: boolean; // Open regardless of the mouse, while the board is needed
  header: ReactNode;
  children: ReactNode;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [wasForcedOpen, setWasForcedOpen] = useState(forceOpen);

  // Slide away after a turn, even when the mouse is still on the board
  if (wasForcedOpen !== forceOpen) {
    setWasForcedOpen(forceOpen);
    if (!forceOpen) setIsHovered(false);
  }

  const isOpen = forceOpen || isHovered || isPinned;

  return (
    <div className="pointer-events-none absolute inset-0 z-1000 overflow-hidden">
      <div
        className={`absolute inset-0 bg-black/60 transition-opacity duration-500 ${isOpen ? "opacity-100" : "opacity-0"} ${forceOpen ? "pointer-events-auto" : ""}`}
      />
      <div
        className={`pointer-events-auto absolute inset-y-0 left-0 flex w-[min(100%,calc(100vh-4rem))] bg-emerald-950 shadow-2xl transition-transform duration-500 motion-reduce:transition-none
          ${isOpen ? "translate-x-0" : "-translate-x-[calc(100%-2.5rem)]"}`}
        // Touch has no hover, there the strip is clicked instead
        onPointerEnter={(event) => event.pointerType === "mouse" && setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
      >
        <div className="flex min-w-0 grow flex-col gap-4 p-4" inert={!isOpen}>
          {header}
          {/* The board is the largest square that fits */}
          <div
            className="flex min-h-0 grow items-center justify-center"
            style={{ containerType: "size" }}
          >
            <div className="aspect-square w-[min(100cqw,100cqh)]">{children}</div>
          </div>
        </div>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-pressed={isPinned}
          title={isPinned ? "Click to unpin the board" : "Click to keep the board open"}
          onClick={() => setIsPinned((prev) => !prev)}
          className="flex w-10 shrink-0 cursor-pointer flex-col items-center justify-center gap-3 border-x border-emerald-700 bg-emerald-800 text-white"
        >
          <span>{isPinned ? "📌" : "🗺️"}</span>
          <span className="font-bold [writing-mode:vertical-rl]">Board</span>
        </button>
      </div>
    </div>
  );
}
