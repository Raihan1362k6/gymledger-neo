/**
 * Where the product itself lives. The front page only links to it, so moving
 * the app is a one-line change: set NEXT_PUBLIC_APP_URL and rebuild.
 */
export const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? "/app"
).replace(/\/$/, "");

export const links = {
  // Sign in and sign up open the app's own pages.
  signIn: `${APP_URL}/login`,
  signUp: `${APP_URL}/create-workspace`,
  // The preview opens the sign-in page too, never the demo dashboard.
  live: `${APP_URL}/login`,
} as const;
