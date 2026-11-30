import { router, type Href } from 'expo-router';

/**
 * Close the current screen. A screen opened from a deep link has nothing behind
 * it, so router.back() would do nothing; replace it with `fallback` instead.
 */
export function closeOr(fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
