import {
  CircleAlert,
  ArrowRight,
  Building2,
  Check,
  MapPin,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer } from '@/components/layout/PageContainer';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  useMemberships,
  useResidences,
  residenceNames,
} from '@/components/residences/residenceData';

const filters = [
  { type: 'all', label: 'All' },
  { type: 'hostel', label: 'Hostels' },
  { type: 'pg', label: 'PGs' },
  { type: 'apartment', label: 'Apartments' },
];

export function CommunitiesPage() {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const directory = useResidences();
  const { memberships } = useMemberships();
  const residences = directory.data ?? [];
  const search = query.trim().toLowerCase();
  const matches = residences.filter((row) =>
    [row.name, row.city, row.general_area, row.college_affiliation].some((value) =>
      value?.toLowerCase().includes(search)
    )
  );
  const shown = matches.filter((row) => type === 'all' || row.type === type);

  return (
    <PageContainer
      title="Residences"
      subtitle="Find the hostel, PG or apartment where you live."
      action={
        <Button asChild>
          <Link to="/communities/request">
            <Plus className="mr-2 size-4" />
            Request a residence
          </Link>
        </Button>
      }
    >
      <section
        aria-label="Residence directory"
        className="overflow-hidden rounded-xl border bg-card"
      >
        <div className="space-y-3 border-b p-4 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0 sm:p-5">
          <div className="relative w-full sm:max-w-sm">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Search residences"
              placeholder="Search building, area or city"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-9"
            />
          </div>
          <div aria-label="Residence type" className="flex min-w-0 gap-1 overflow-x-auto p-1">
            {filters.map((filter) => (
              <button
                key={filter.type}
                type="button"
                aria-pressed={filter.type === type}
                onClick={() => setType(filter.type)}
                className="inline-flex shrink-0 min-h-11 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground hover:bg-muted aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              >
                {filter.label}
                {directory.isSuccess && (
                  <span className="font-mono text-xs">
                    {
                      matches.filter((row) => filter.type === 'all' || filter.type === row.type)
                        .length
                    }
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        {directory.isLoading && (
          <div className="space-y-5 p-6" aria-busy="true" aria-label="Loading residences">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="size-10 rounded-lg bg-muted" />
                <div className="h-4 w-1/3 rounded bg-muted" />
              </div>
            ))}
          </div>
        )}
        {directory.isError && (
          <div role="alert" className="space-y-3 p-6">
            <CircleAlert
              aria-hidden="true"
              size={15}
              className="mr-1 inline-block align-text-bottom"
            />
            <p>We couldn’t load the residence directory.</p>
            <Button variant="outline" onClick={() => directory.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {directory.isSuccess && shown.length === 0 && (
          <div className="space-y-2 px-5 py-12 text-center">
            <Building2 className="mx-auto size-6 text-muted-foreground" />
            <h2 className="text-lg font-semibold">
              {residences.length ? 'No matching residences' : 'No verified residences yet'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {residences.length
                ? 'Try another name, area or residence type.'
                : 'Request your building to get the directory started.'}
            </p>
            {residences.length > 0 && (
              <Button
                variant="ghost"
                onClick={() => {
                  setQuery('');
                  setType('all');
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
        <ul className="divide-y">
          {shown.map((row) => (
            <li key={row.id}>
              <Link
                to={'/communities/' + row.id}
                className="group grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-5 transition-colors hover:bg-muted/50 sm:gap-5 sm:px-6"
              >
                <div className="flex size-10 items-center justify-center rounded-lg border bg-muted sm:size-12">
                  <Building2 className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <h2 className="font-semibold tracking-tight group-hover:text-primary">
                      {row.name}
                    </h2>
                    {memberships.data?.includes(row.id) && (
                      <span className="inline-flex items-center gap-1 text-xs text-foreground">
                        <Check className="size-3.5" />
                        Joined
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0" />
                    {[row.general_area, row.city].filter(Boolean).join(', ')}
                  </p>
                  <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground sm:hidden">
                    {residenceNames[row.type]}
                    <span>·</span>
                    {row.active_member_count} residents
                  </p>
                </div>
                <div className="flex items-center gap-5">
                  <span className="hidden rounded-md bg-muted px-2 py-1 text-xs sm:inline">
                    {residenceNames[row.type]}
                  </span>
                  <span className="hidden min-w-20 items-center gap-1.5 font-mono text-xs text-muted-foreground sm:flex">
                    <Users className="size-3.5" />
                    {row.active_member_count} residents
                  </span>
                  <ArrowRight className="size-4 text-foreground" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </PageContainer>
  );
}
