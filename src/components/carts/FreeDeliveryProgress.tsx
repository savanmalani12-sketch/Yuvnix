import { Check, ShoppingCart } from 'lucide-react';
const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export const cartMoney = (amount: number) => rupees.format(amount);

interface Props {
  total: number;
  target: number | null;
}

export function FreeDeliveryProgress({ total, target }: Props) {
  if (!target || target <= 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Pooled estimate{' '}
        <strong className="font-mono text-foreground tabular-nums">{cartMoney(total)}</strong>
      </p>
    );
  }
  const remaining = Math.max(0, Math.round((target - total) * 100) / 100);
  const value = Math.min(target, Math.max(0, total));
  const label = remaining
    ? `${cartMoney(remaining)} more for free delivery`
    : 'Free Delivery Unlocked';
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
        <span className="font-mono tabular-nums">
          <strong>{cartMoney(total)}</strong>
          <span className="text-muted-foreground"> / {cartMoney(target)}</span>
        </span>
        <span
          className={
            remaining
              ? 'inline-flex items-center gap-1 text-muted-foreground'
              : 'inline-flex items-center gap-1 text-success'
          }
        >
          {remaining ? <ShoppingCart size={14} /> : <Check size={14} />} {label}
        </span>
      </div>
      <div
        className="h-2 border border-border overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Free delivery minimum"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={value}
        aria-valuetext={`${cartMoney(total)} pooled. ${label}.`}
      >
        <div
          className={`h-full rounded-full ${remaining ? 'bg-warning' : 'bg-success'}`}
          style={{ width: `${(value / target) * 100}%` }}
        />
      </div>
    </div>
  );
}
