import { CircleAlert, Info, AtSign, ArrowRight, LogOut, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PWAInstallPrompt } from '@/components/common/PWAInstallPrompt';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';

export function ProfilePage() {
  const { user, profile, isLoading, signInWithGoogle, signOut } = useAuth();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  async function authenticate() {
    setPending(true);
    setError('');
    try {
      if (user) await signOut();
      else await signInWithGoogle();
    } catch {
      setError('Couldn’t connect to your account. Try again.');
    } finally {
      setPending(false);
    }
  }
  return (
    <PageContainer
      maxWidth="md"
      title="Your profile"
      subtitle="Manage your account and home screen settings."
    >
      <div className="space-y-4">
        <section className="rounded-xl border bg-card p-6 sm:p-8" aria-busy={isLoading}>
          <span className="mb-5 grid size-12 place-items-center rounded-xl bg-accent text-accent-foreground">
            {user ? <AtSign size={25} /> : <ShieldCheck size={25} />}
          </span>
          {isLoading ? (
            <p role="status">
              <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />{' '}
              Loading your account…
            </p>
          ) : (
            <>
              <h2 className={user ? 'text-xl font-semibold tracking-tight [overflow-wrap:anywhere]' : 'text-2xl font-bold tracking-tight'}>
                {user
                  ? profile?.username
                    ? '@' + profile.username
                    : 'Your account'
                  : 'Sign in to your residence'}
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                {user
                  ? 'Your public handle identifies you on the residence feed, in carts and in chats.'
                  : 'Use Google to join your building, pool groceries and coordinate rides with your neighbours.'}
              </p>
              {user && (
                <dl className="my-5 border-y text-sm">
                  <div className="flex flex-wrap justify-between gap-3 py-4">
                    <dt className="text-muted-foreground">Private sign-in email</dt>
                    <dd className="break-all">{user.email}</dd>
                  </div>
                </dl>
              )}
              {error && (
                <p role="alert" className="mt-4 text-sm text-destructive">
                  <CircleAlert
                    aria-hidden="true"
                    size={15}
                    className="mr-1 inline-block align-text-bottom"
                  />
                  {error}
                </p>
              )}
              <Button
                disabled={pending}
                onClick={authenticate}
                className="mt-4 gap-2"
                variant={user ? 'outline' : 'default'}
              >
                {user ? (
                  <>
                    <LogOut size={16} />
                    Sign out
                  </>
                ) : (
                  <>
                    Continue with Google <ArrowRight size={16} />
                  </>
                )}
              </Button>
            </>
          )}
        </section>
        <PWAInstallPrompt />
      </div>
    </PageContainer>
  );
}
