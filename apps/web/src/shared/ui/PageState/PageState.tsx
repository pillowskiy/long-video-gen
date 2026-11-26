import { Link } from 'react-router';

import { ApiError } from '#shared/api/http.ts';

import { buttonClass } from '../Button/index.ts';
import { Skeleton } from '../Skeleton/index.ts';

export function PageLoading() {
  return (
    <div className="flex flex-col gap-4 px-4 pt-8 sm:px-6 lg:px-10" aria-busy>
      <Skeleton className="h-8 w-2/3 max-w-lg" />
      <Skeleton className="h-4 w-1/3 max-w-xs" />
      <Skeleton className="mt-6 h-64 w-full" />
    </div>
  );
}

export function PageError({ error }: { error: Error }) {
  const missing = error instanceof ApiError && error.status === 404;

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 pt-24 text-center">
      <h1 className="text-title font-bold">{missing ? 'No such film' : 'Something went wrong'}</h1>
      <p className="text-muted">
        {missing ? 'It may have been made on another server.' : error.message}
      </p>
      <Link to="/" className={buttonClass({ variant: 'secondary' })}>
        Start a new film
      </Link>
    </div>
  );
}
