import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { PageContainer } from '@/components/layout/PageContainer';

export function AuthCallbackPage() {
  const { isLoading, user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (isLoading || !user) return;
    const target = sessionStorage.getItem('yuvnix-return');
    sessionStorage.removeItem('yuvnix-return');
    const allowed = target && /^\/(?:communities|carts|rides|profile)(?:[/?]|$)/.test(target);
    navigate(allowed ? target : '/', { replace: true });
  }, [isLoading, user, navigate]);
  return (
    <PageContainer maxWidth="sm" className="py-20">
      {isLoading || user ? (
        <div role="status" className="flex items-center gap-3">
          <Loader2 className="size-5 animate-spin text-foreground" />
          Signing you in…
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-bold">Sign-in wasn’t completed</h1>
          <p className="my-4 text-sm text-muted-foreground">
            Return to your profile to try again with Google.
          </p>
          <Button asChild>
            <Link to="/profile">Go to profile</Link>
          </Button>
        </>
      )}
    </PageContainer>
  );
}
