import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Building2,
  CarFront,
  Clock3,
  Lightbulb,
  MapPin,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  UsersRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FreeDeliveryProgress } from '@/components/carts/FreeDeliveryProgress';

const steps = [
  ['Find your building', 'Choose your hostel, PG or apartment from the residence directory.'],
  ['Join a cart or cab', 'Add items before the cart locks, or request a seat on a shared ride.'],
  [
    'Meet at the gate',
    'Use your residence pickup point. Settle your share directly by UPI or cash.',
  ],
];

export function HomePage() {
  return (
    <main id="home">
      <section aria-labelledby="home-title" className="border-b bg-card">
        <div className="shell-width grid items-center gap-8 py-9 sm:py-12 md:grid-cols-[1fr_1.05fr] lg:gap-12 lg:py-14">
          <div>
            <h1
              id="home-title"
              className="text-[clamp(2.75rem,4.75vw,4.45rem)] font-extrabold leading-[1.08] tracking-[-0.04em]"
            >
              Your people.
              <br />
              <span className="text-primary">Your community.</span>
            </h1>
            <p className="mt-5 max-w-[31rem] text-[16px] leading-[1.7] text-muted-foreground lg:text-[18px]">
              Share a grocery cart, split a cab, or ask a neighbour. It all starts with the people
              in your building.
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Button asChild className="gap-2">
                <Link to="/communities">
                  Find your residence <ArrowRight size={16} />
                </Link>
              </Button>
              <Button asChild variant="outline" className="gap-2">
                <Link to="/carts">
                  <ShoppingBag size={16} /> Browse open orders
                </Link>
              </Button>
            </div>
          </div>
          <figure className="relative isolate overflow-hidden rounded-2xl border border-indigo-900/15 bg-[#efedff]">
            <img
              src="/artwork/residence-courtyard.webp"
              alt="Students meeting outside an illustrated hostel courtyard, with a cab waiting by the gate."
              width="1440"
              height="960"
              fetchPriority="high"
              className="block aspect-[1.65] w-full object-cover object-center"
            />
          </figure>
        </div>
        <div className="border-t">
          <div className="shell-width grid grid-cols-1 divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-4">
            {[
              {
                icon: ShoppingBag,
                title: 'Pool grocery orders',
                detail: 'Zepto, Blinkit & Instamart',
                tone: 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950',
              },
              {
                icon: CarFront,
                title: 'Split a cab fare',
                detail: 'From your residence gate',
                tone: 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950',
              },
              {
                icon: ShieldCheck,
                title: 'Find your neighbours',
                detail: 'Staff-verified residences',
                tone: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950',
              },
            ].map(({ icon: Icon, title, detail, tone }) => (
              <div
                key={title}
                className="flex items-center gap-3 py-1.5 sm:justify-center sm:py-0 first:sm:justify-start"
              >
                <span className={'grid size-7 sm:size-10 place-items-center rounded-lg ' + tone}>
                  <Icon size={20} />
                </span>
                <div>
                  <p className="text-sm font-bold">{title}</p>
                  <p className="hidden sm:block mt-0.5 text-xs text-muted-foreground">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="shell-width">
        <section aria-labelledby="inside-title" className="py-9 sm:py-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-5 gap-y-1">
            <div>
              <h2 id="inside-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
                Inside a residence
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Example carts, rides and posts from a residence feed.
              </p>
            </div>
            <Link className="home-link" to="/communities">
              Explore residences <ArrowRight size={15} />
            </Link>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <article className="preview-card">
              <div className="preview-meta">
                <span className="flair bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                  <ShoppingBag />
                  Group cart
                </span>
                <span className="flex items-center gap-1 font-mono">
                  <Clock3 size={13} />
                  14m left
                </span>
              </div>
              <h3>Late-night Blinkit run</h3>
              <p>Pool your snacks for free delivery.</p>
              <div className="mt-5">
                <FreeDeliveryProgress total={145} target={199} />
              </div>
              <Link className="preview-link" to="/carts">
                Browse carts <ArrowUpRight size={16} />
              </Link>
            </article>
            <article className="preview-card">
              <div className="preview-meta">
                <span className="flair bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                  <CarFront />
                  Shared ride
                </span>
                <span className="flex items-center gap-1">
                  <UsersRound size={14} />2 seats open
                </span>
              </div>
              <h3>Morning airport cab</h3>
              <p>Share the ride to Terminal 2.</p>
              <div className="mt-5 flex items-center gap-2 text-xs font-semibold">
                <span className="size-2 rounded-full border-2 border-current" />
                Residence gate
                <span className="min-w-3 flex-1 border-t border-dashed border-input" />
                <MapPin size={14} />
                Airport T2
              </div>
              <Link className="preview-link" to="/rides">
                Browse rides <ArrowUpRight size={16} />
              </Link>
            </article>
            <article className="preview-card">
              <div className="preview-meta">
                <span className="flair bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200">
                  <Lightbulb />
                  Suggestion
                </span>
                <span className="font-mono">@aadi</span>
              </div>
              <h3>A regular 11 pm snack run?</h3>
              <p>Pick a time to order together on weekdays.</p>
              <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-1 font-mono text-orange-800 dark:bg-orange-950 dark:text-orange-200">
                  <ArrowUp size={14} />
                  18
                </span>
                <MessageSquare size={14} />4 replies
              </div>
              <Link className="preview-link" to="/communities">
                Find your feed <ArrowUpRight size={16} />
              </Link>
            </article>
          </div>
        </section>
        <section aria-labelledby="steps-title" className="border-t py-9 sm:py-12">
          <h2 id="steps-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
            How it works
          </h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-3">
            {steps.map(([title, description], i) => (
              <li key={title} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full border bg-card font-mono text-xs">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-base font-bold">{title}</h3>
                  <p className="mt-1 max-w-[32ch] text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section className="mb-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5 sm:px-7">
          <div className="flex items-center gap-3">
            <Building2 className="text-primary" size={21} />
            <h2 className="text-base font-bold">Can’t find your building?</h2>
          </div>
          <Button asChild variant="outline">
            <Link to="/communities/request" className="gap-2">
              Request a residence <ArrowRight size={15} />
            </Link>
          </Button>
        </section>
      </div>
    </main>
  );
}
