import { useCallback, useRef, useState } from "react";
import { GripVertical } from "lucide-react";

type CompareSliderProps = {
  beforeImage: string;
  afterImage: string;
  beforeLabel?: string;
  afterLabel?: string;
  mode?: "slider" | "side-by-side";
};

const CompareSlider = ({
  beforeImage,
  afterImage,
  beforeLabel = "2D Floor Plan",
  afterLabel = "3D Render",
  mode = "slider",
}: CompareSliderProps) => {
  const [position, setPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const updatePositionFromClientX = useCallback((clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, raw)));
  }, []);

  if (mode === "side-by-side") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-zinc-100">
        <div className="relative rounded-lg overflow-hidden bg-white border border-zinc-200">
          <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-white/90 backdrop-blur-sm border border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-800">
            {beforeLabel}
          </span>
          <img
            src={beforeImage}
            alt={beforeLabel}
            className="compare-img max-h-[520px]"
          />
        </div>
        <div className="relative rounded-lg overflow-hidden bg-white border border-zinc-200">
          <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-black/80 backdrop-blur-sm text-[10px] font-bold uppercase tracking-wider text-white">
            {afterLabel}
          </span>
          <img
            src={afterImage}
            alt={afterLabel}
            className="compare-img max-h-[520px]"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      className="compare-stage select-none touch-none cursor-ew-resize min-h-[320px] max-h-[600px] flex items-center justify-center"
      onPointerDown={(e) => {
        setIsDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        updatePositionFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!isDragging) return;
        updatePositionFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        if (isDragging) {
          setIsDragging(false);
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => setIsDragging(false)}
    >
      {/* After (3D Render) full base layer */}
      <img
        src={afterImage}
        alt={afterLabel}
        className="compare-img max-h-[600px] pointer-events-none"
        draggable={false}
      />

      {/* Before (2D Floor Plan) clipped overlay */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <img
          src={beforeImage}
          alt={beforeLabel}
          className="compare-img h-full max-h-[600px] bg-white"
          draggable={false}
        />
      </div>

      {/* Labels */}
      <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-white/90 backdrop-blur-sm border border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-800 pointer-events-none shadow-sm">
        {beforeLabel}
      </span>
      <span className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-md bg-black/80 backdrop-blur-sm text-[10px] font-bold uppercase tracking-wider text-white pointer-events-none shadow-sm">
        {afterLabel}
      </span>

      {/* Divider handle */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Compare 2D plan and 3D render"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            setPosition((prev) => Math.max(0, prev - 5));
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            setPosition((prev) => Math.min(100, prev + 5));
          }
        }}
        className="absolute top-0 bottom-0 z-20 w-0.5 bg-primary shadow-[0_0_12px_rgba(0,0,0,0.35)] focus:outline-none"
        style={{ left: `${position}%` }}
      >
        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white border-2 border-primary shadow-lg flex items-center justify-center text-primary">
          <GripVertical className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
};

export default CompareSlider;
