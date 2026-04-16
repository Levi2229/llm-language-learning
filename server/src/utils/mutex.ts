export function createMutex(): () => Promise<() => void> {
  let chain: Promise<void> = Promise.resolve();

  return async function lock(): Promise<() => void> {
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = chain;
    chain = previous.then(() => ready);
    await previous;
    return () => {
      release();
    };
  };
}
