import { Link } from 'react-router-dom';
import { ArrowLeft, MapPinOff } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <PageContainer maxWidth="sm" className="py-20">
      <MapPinOff size={36} className="mb-5 text-foreground" />
      <h1 className="text-4xl font-bold tracking-tight">Page not found</h1>
      <p className="my-4 text-muted-foreground">
        This link may have moved. Head home to find your residence.
      </p>
      <Button asChild>
        <Link to="/" className="gap-2">
          <ArrowLeft size={16} />
          Back to home
        </Link>
      </Button>
    </PageContainer>
  );
}
