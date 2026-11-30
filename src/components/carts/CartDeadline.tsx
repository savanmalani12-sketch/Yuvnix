import { Clock } from 'lucide-react';
import { cartTiming } from './cartUtils';

export function CartDeadline({
  status,
  deadline,
  now,
}: {
  status: string;
  deadline: string;
  now: number;
}) {
  const timeLeft = Date.parse(deadline) - now;
  const urgent = status === 'open' && timeLeft > 0 && timeLeft < 5 * 60000;
  return (
    <span
      className={
        'inline-flex items-center gap-1 font-mono text-xs tabular-nums ' +
        (urgent ? 'text-warning' : 'text-muted-foreground')
      }
    >
      <Clock size={14} />
      {cartTiming(status, deadline, now)}
    </span>
  );
}
