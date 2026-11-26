import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';

import { FilmList } from '#features/films/components/FilmList/index.ts';
import { NewFilmForm } from '#features/films/components/NewFilmForm/index.ts';

const steps = [
  'A writer drafts the storyboard, for cents',
  'You edit it and see every price',
  'Parts are made one after another',
];

export function NewFilmPage() {
  return (
    <div className="relative isolate">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px] bg-[radial-gradient(ellipse_55%_70%_at_50%_0%,var(--glow),transparent)]"
      />
      <div className="mx-auto flex max-w-[820px] flex-col gap-8 px-4 pt-12 pb-16 sm:px-6 sm:pt-24">
        <div className="text-center">
          <h1 className="text-[2rem] leading-tight font-bold tracking-tight sm:text-display">
            One idea, one continuous film
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-[15px] text-muted">
            Describe it in a sentence or two. Nothing is drawn or animated until you have read the
            storyboard and approved its price.
          </p>
        </div>

        <NewFilmForm />

        <ol className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-caption text-muted">
          {steps.map((step, index) => (
            <Fragment key={step}>
              {index > 0 && <ChevronRight aria-hidden className="size-3.5 text-subtle" />}
              <li>{step}</li>
            </Fragment>
          ))}
        </ol>

        <section className="mt-4 flex flex-col gap-2 lg:hidden">
          <h2 className="px-3 text-caption font-semibold tracking-wide text-muted uppercase">
            Films
          </h2>
          <FilmList />
        </section>
      </div>
    </div>
  );
}
