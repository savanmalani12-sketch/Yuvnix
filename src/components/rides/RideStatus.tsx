import { Check, CircleX, Clock, User, X } from 'lucide-react';
import type { ReactNode } from 'react';

const states = {
  open: [User, 'Open', 'border-border-strong text-foreground'],
  full: [X, 'Full', 'border-border bg-muted text-muted-foreground'],
  pending: [Clock, 'Pending', 'border-warning bg-warning/15 text-warning'],
  accepted: [Check, 'Confirmed', 'border-success bg-success/15 text-success'],
  expired: [CircleX, 'Expired', 'border-destructive text-destructive'],
  cancelled: [CircleX, 'Cancelled', 'border-destructive text-destructive'],
  declined: [X, 'Declined', 'border-border bg-muted text-muted-foreground'],
  completed: [Check, 'Completed', 'border-success text-success'],
} as const;

export function RideStatus({ status, children }: { status: string; children?: ReactNode }) {
  const [Icon, label, color] = states[status as keyof typeof states] ?? [
    Clock,
    status,
    'border-border text-foreground',
  ];
  return (
    <span
      className={
        'inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-semibold ' +
        color
      }
    >
      <Icon size={14} />
      {children ?? label}
    </span>
  );
}
