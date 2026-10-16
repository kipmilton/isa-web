/** Bound UI waits while allowing the backend to finish its persisted work. */
export async function withTimeout<T>(request: PromiseLike<T>, milliseconds = 120_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(request),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Request timed out. Please try again.')), milliseconds);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
