import { RideStatus } from './RideStatus';
import { Circle, Square } from 'lucide-react';

export function RouteStrip({ pickup, destination }: { pickup: string; destination: string }) {
  return (
    <dl className="grid grid-cols-[16px_1fr] items-start gap-x-3">
      <div
        aria-hidden="true"
        className="col-start-1 row-span-2 flex h-full flex-col items-center pb-5 pt-2"
      >
        <Circle size={12} className="shrink-0 text-foreground" />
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
    <RideStatus status={available > 0 ? 'open' : 'full'}>
      {available > 0 ? available + ' of ' + total + ' open' : 'Full'}
    </RideStatus>
  );
}
