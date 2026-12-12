// Client-only shim used when building the static Tauri Desktop SPA bundle.
export function useServerFn<TInput, TOutput>(
  fn: (args: { data: TInput }) => Promise<TOutput>,
): (args: { data: TInput }) => Promise<TOutput> {
  return fn;
}
