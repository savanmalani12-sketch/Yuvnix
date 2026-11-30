import { Info } from 'lucide-react';
import { Suspense, useLayoutEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { ConfigurationBanner } from '@/components/common/ConfigurationBanner';
import { UsernameModal } from '@/components/common/UsernameModal';

export function AppLayout() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo({ top: 0 });
    const titles: Record<string, string> = {
      '/communities': 'Residences',
      '/communities/request': 'Request a residence',
      '/rides': 'Rides',
      '/carts': 'Group carts',
      '/profile': 'Profile',
      '/auth/callback': 'Signing in',
    };
    const path = pathname.replace(/\/+$/, '');
    const title =
      titles[path] ??
      (path.startsWith('/communities/')
        ? 'Residence'
        : path.startsWith('/rides/')
          ? 'Ride details'
          : 'Page not found');
    document.title = path ? title + ' | Yuvnix' : 'Yuvnix — Your people. Your community.';
  }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#page-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-[80] focus:rounded-md focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <ConfigurationBanner />
      <Header />
      <UsernameModal />
      <div
        id="page-content"
        tabIndex={-1}
        className="min-w-0 flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] focus:outline-none md:pb-0"
      >
        <Suspense
          fallback={
            <p role="status" className="shell-width py-10 text-sm text-muted-foreground">
              <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />
              Loading page…
            </p>
          }
        >
          <Outlet />
        </Suspense>
      </div>
      <BottomNav />
    </div>
  );
}
