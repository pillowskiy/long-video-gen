/** How the web reaches the API: the browser's network, or the design fixtures in development. */
export type Transport = {
  fetch(path: string, init: RequestInit): Promise<Response>;
  /**
   * Calls `onData` with each named event's data until the returned function closes the stream, and
   * `onLink` whenever the stream opens or drops.
   */
  listen(
    path: string,
    event: string,
    onData: (data: string) => void,
    onLink?: (open: boolean) => void,
  ): () => void;
  /** Where the browser loads a file the API keeps, by its hash. */
  asset(hash: string): string;
  /** Says on every page that the data is not the API's. */
  label?: string;
};

const REOPEN_MS = 2000;

const network: Transport = {
  fetch: (path, init) => fetch(path, init),
  listen(path, event, onData, onLink) {
    // EventSource retries a dropped connection, but gives up for good on an error answer, as a proxy
    // gives while the API restarts; so a closed stream is opened again. It sends the film first.
    const live: { source?: EventSource; reopen?: ReturnType<typeof setTimeout>; closed: boolean } =
      {
        closed: false,
      };
    const open = () => {
      const source = new EventSource(path);
      source.addEventListener(event, (message) => onData(message.data));
      source.addEventListener('open', () => onLink?.(true));
      source.addEventListener('error', () => {
        onLink?.(false);
        const gaveUp = source.readyState === EventSource.CLOSED;
        if (gaveUp && !live.closed) live.reopen = setTimeout(open, REOPEN_MS);
      });
      live.source = source;
    };

    open();
    return () => {
      live.closed = true;
      clearTimeout(live.reopen);
      live.source?.close();
    };
  },
  asset: (hash) => `/api/assets/${hash}`,
};

let current = network;

export const transport = (): Transport => current;

export const assetUrl = (hash: string) => current.asset(hash);

/** Replaces the network for the whole page; only the development entry point does it. */
export function replaceTransport(next: Transport) {
  current = next;
}
