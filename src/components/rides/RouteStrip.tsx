import { Circle, Square } from 'lucide-react';

export function RouteStrip({ pickup, destination }: { pickup: string; destination: string }) {
  return (
    <dl className="grid grid-cols-[16px_1fr] items-start gap-x-3">
      <div
        aria-hidden="true"
        className="col-start-1 row-span-2 flex h-full flex-col items-center pb-5 pt-2"
      >
        <Circle size={12} className="shrink-0 text-primary" />
        <span className="min-h-6 flex-1 border-l border-border" />
        <Square size={12} className="shrink-0 fill-foreground" />
      </div>
      <div className="min-w-0 pb-4">
        <dt className="text-xs text-muted-foreground">Pickup</dt>
        <dd className="break-words font-semibold">{pickup}</dd>
      </div>
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">Destination</dt>
        <dd className="break-words font-semibold">{destination}</dd>
      </div>
    </dl>
  );
}

export function SeatDots({ available, total }: { available: number; total: number }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span aria-hidden="true" className="inline-flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={
              'size-2 rounded-full border ' +
              (i < available ? 'border-primary bg-primary' : 'border-muted-foreground/50')
            }
          />
        ))}
      </span>
      <span className="text-xs font-mono tabular-nums">
        {available} of {total} open
      </span>
    </span>
  );
}
