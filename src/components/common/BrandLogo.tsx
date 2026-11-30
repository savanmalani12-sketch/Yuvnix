import { cn } from '@/utils/cn';

export function BrandLogo({
  size = 'md',
  showTagline = false,
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <img
        src="/favicon.svg"
        alt=""
        className={size === 'lg' ? 'size-11' : size === 'sm' ? 'size-7' : 'size-9'}
      />
      <span>
        <span className="block text-[25px] font-extrabold leading-none tracking-[-0.04em]">
          Yuvnix
        </span>
        {showTagline && (
          <span className="text-xs text-muted-foreground">Your people. Your community.</span>
        )}
      </span>
    </span>
  );
}
