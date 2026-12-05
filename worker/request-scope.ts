import { AsyncLocalStorage } from 'node:async_hooks';

// Each fetch/cron owns its I/O, working state, and persistence queue.
export function createRequestScope<T>() {
  const store = new AsyncLocalStorage<T>();
  return {
    run<R>(value: T, operation: () => R): R { return store.run(value, operation); },
    current(): T {
      const value = store.getStore();
      if (!value) throw new Error('Missing SYNAX request context');
      return value;
    },
  };
}
