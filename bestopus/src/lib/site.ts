/**
 * Where the product itself lives. The front page only links to it, so moving
 * the app is a one-line change: set NEXT_PUBLIC_APP_URL and rebuild.
 */
export const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? "/app"
).replace(/\/$/, "");

export const links = {
  signIn: `${APP_URL}/login`,
  signUp: `${APP_URL}/register`,
  live: `${APP_URL}/dashboard`,
} as const;
