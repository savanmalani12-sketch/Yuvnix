import { NavLink } from 'react-router-dom';
import { destinations } from './navigation';

export function BottomNav() {
  return (
    <nav
      aria-label="Mobile"
      className="safe-area-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-card lg:hidden"
    >
      <div className="grid h-16 grid-cols-5">
        {destinations.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className="flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-muted-foreground aria-[current=page]:text-primary"
          >
            {({ isActive }) => (
              <>
                <span className={'rounded-full px-3 py-1 ' + (isActive ? 'bg-accent' : '')}>
                  <Icon size={19} />
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
