import { CircleAlert, ArrowUpRight, Moon, Sun, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { destinations } from './navigation';
import { NotificationBell } from './NotificationBell';

export function Header() {
  const { profile, isAuthenticated, signInWithGoogle, isLoading } = useAuth();
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [error, setError] = useState('');
  useEffect(() => {
    const preference = window.matchMedia('(prefers-color-scheme: dark)');
    const followSystem = () => {
      if (!localStorage.getItem('yuvnix-theme')) {
        setDark(preference.matches);
        document.documentElement.classList.toggle('dark', preference.matches);
      }
    };
    preference.addEventListener('change', followSystem);
    return () => preference.removeEventListener('change', followSystem);
  }, []);
  function toggleTheme() {
    document.documentElement.classList.toggle('dark', !dark);
    localStorage.setItem('yuvnix-theme', dark ? 'light' : 'dark');
    setDark(!dark);
  }
  return (
    <header className="sticky top-0 z-40 border-b bg-card safe-area-top">
      <div className="shell-width flex h-16 items-center justify-between gap-3">
        <Link to="/" aria-label="Yuvnix home" className="inline-flex min-h-11 items-center">
          <BrandLogo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {destinations.slice(0, 4).map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                'flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-[13px] font-semibold transition-colors ' +
                (isActive
                  ? 'bg-accent text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground')
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            onClick={toggleTheme}
            className="icon-control"
            aria-label={dark ? 'Use light appearance' : 'Use dark appearance'}
            title={dark ? 'Use light appearance' : 'Use dark appearance'}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <NotificationBell />
          <span className="hidden h-5 w-px bg-border sm:block" />
          {isAuthenticated ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/profile" className="gap-2">
                <UserRound size={15} />
                <span className="max-w-24 truncate font-mono">
                  {profile?.username ? '@' + profile.username : 'Profile'}
                </span>
              </Link>
            </Button>
          ) : (
            <Button
              disabled={isLoading}
              size="sm"
              className="gap-2"
              onClick={() => {
                setError('');
                void signInWithGoogle().catch(() =>
                  setError('Sign-in is unavailable. Please try again.')
                );
              }}
            >
              Sign in <ArrowUpRight size={15} />
            </Button>
          )}
        </div>
      </div>
      {error && (
        <div className="border-t bg-card p-2 text-center text-sm text-destructive" role="alert">
          <CircleAlert
            aria-hidden="true"
            size={15}
            className="mr-1 inline-block align-text-bottom"
          />
          {error}
        </div>
      )}
    </header>
  );
}
