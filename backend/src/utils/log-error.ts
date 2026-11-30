export function logUnexpectedError(context: string, error: unknown): void {
  if (!(error instanceof Error)) {
    console.error(context, { type: 'NonError' });
    return;
  }

  // Keep call sites while omitting messages, causes and driver details that can contain secrets.
  const stack = error.stack
    ?.replace(error.toString() + '\n', '')
    .split('\n')
    .filter((line) => /^\s+at /u.test(line));
  const type = /^[\w.]+$/u.test(error.name) ? error.name : 'Error';
  const code =
    'code' in error &&
    typeof error.code === 'string' &&
    /^(?:[0-9A-Z]{5}|E[A-Z]+)$/u.test(error.code)
      ? error.code
      : undefined;
  console.error(context, { type, code, stack });
}
