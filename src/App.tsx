import React, { lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/hooks/useAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import { HomePage } from '@/pages/HomePage';

import { ProfilePage } from '@/pages/ProfilePage';
import { AuthCallbackPage } from '@/pages/AuthCallbackPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const CommunityRequestPage = lazy(() =>
  import('@/pages/CommunityRequestPage').then((module) => ({
    default: module.CommunityRequestPage,
  }))
);
const CartsPage = lazy(() =>
  import('@/pages/CartsPage').then((module) => ({ default: module.CartsPage }))
);
const RidesPage = lazy(() =>
  import('@/pages/RidesPage').then((module) => ({ default: module.RidesPage }))
);
const CommunitiesPage = lazy(() =>
  import('@/pages/CommunitiesPage').then((module) => ({ default: module.CommunitiesPage }))
);
const ResidenceHubPage = lazy(() =>
  import('@/pages/ResidenceHubPage').then((module) => ({ default: module.ResidenceHubPage }))
);

// Configure TanStack Query Client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 3, // 3 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/communities" element={<CommunitiesPage />} />
              <Route path="/communities/request" element={<CommunityRequestPage />} />
              <Route path="/communities/:id" element={<ResidenceHubPage />} />
              <Route path="/rides/:id" element={<RidesPage />} />
              <Route path="/carts" element={<CartsPage />} />
              <Route path="/rides" element={<RidesPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
