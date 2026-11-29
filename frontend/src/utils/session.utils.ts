const SESSION_KEY = 'greencharge_session';

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getSessionToken(): string {
  const existingToken = localStorage.getItem(SESSION_KEY);

  if (
    existingToken &&
    UUID_V4_PATTERN.test(existingToken)
  ) {
    return existingToken;
  }

  const token = crypto.randomUUID();

  localStorage.setItem(SESSION_KEY, token);

  return token;
}