/** How the web reaches the API: the browser's network, or the design fixtures in development. */
export type Transport = {
  fetch(path: string, init: RequestInit): Promise<Response>;
  /** Calls `onData` with each named event's data until the returned function closes the stream. */
  listen(path: string, event: string, onData: (data: string) => void): () => void;
  /** Where the browser loads a file the API keeps, by its hash. */
  asset(hash: string): string;
  /** Says on every page that the data is not the API's. */
  label?: string;
};

const network: Transport = {
  fetch: (path, init) => fetch(path, init),
  listen(path, event, onData) {
    // EventSource reconnects by itself and sends the last event id, so the API resumes the stream.
    const source = new EventSource(path);
    source.addEventListener(event, (message) => onData(message.data));
    return () => source.close();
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
