/**
 * The admin's public client key (VITE_API_CLIENT_KEY, from `npm run keys:generate -- --public` on
 * the API). Not a secret: it tells the API which app is calling. Sent on every API request.
 */
export const CLIENT_KEY = (import.meta.env.VITE_API_CLIENT_KEY as string | undefined) ?? '';
export const clientKeyHeaders = (): Record<string, string> => (CLIENT_KEY ? { 'x-client-key': CLIENT_KEY } : {});
