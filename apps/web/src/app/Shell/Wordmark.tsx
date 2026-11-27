import { Link } from 'react-router';

/** The product's name and mark, linking home. */
export function Wordmark() {
  return (
    <Link
      to="/"
      className="flex h-8 items-center gap-2 text-[17px] font-extrabold tracking-tight max-sm:h-11"
    >
      <span aria-hidden className="grid size-6 grid-cols-3 gap-0.5 rounded-tile bg-foreground p-1">
        <span className="rounded-full bg-primary" />
        <span className="rounded-full bg-primary/70" />
        <span className="rounded-full bg-primary/40" />
      </span>
      long-video
    </Link>
  );
}
