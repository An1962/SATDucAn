'use client';

export function WatermarkOverlay({ text }: { text: string }) {
  if (!text) return null;
  const items = Array.from({ length: 12 });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-30 overflow-hidden grid grid-cols-3 gap-8 items-center justify-items-center opacity-[0.045]"
    >
      {items.map((_, i) => (
        <div
          key={i}
          className="-rotate-25 text-slate-900 font-bold text-xs sm:text-sm whitespace-nowrap tracking-wider"
        >
          {text}
        </div>
      ))}
    </div>
  );
}
