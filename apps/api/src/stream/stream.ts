/** Messages published on one topic from the moment of subscribing, in order, until closed. */
export type Subscription<Message> = AsyncIterable<Message> & { close(): void };

type Listener<Message> = (message: Message) => void;

/** Publishes messages by topic to whoever listens now; nothing is kept for those who come later. */
export class Stream<Message> {
  readonly #listeners = new Map<string, Set<Listener<Message>>>();

  publish(topic: string, message: Message): void {
    for (const listener of this.#listeners.get(topic) ?? []) listener(message);
  }

  subscribe(topic: string): Subscription<Message> {
    const queue: Message[] = [];
    let wake: (() => void) | undefined;
    let closed = false;

    const listeners = this.#listeners.get(topic) ?? new Set();
    this.#listeners.set(topic, listeners);
    const listener: Listener<Message> = (message) => {
      queue.push(message);
      wake?.();
    };
    listeners.add(listener);

    const close = () => {
      closed = true;
      listeners.delete(listener);
      if (listeners.size === 0) this.#listeners.delete(topic);
      wake?.();
    };

    async function* messages(): AsyncGenerator<Message> {
      while (!closed) {
        const message = queue.shift();
        if (message !== undefined) {
          yield message;
          continue;
        }
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
        wake = undefined;
      }
    }

    return { [Symbol.asyncIterator]: messages, close };
  }
}
