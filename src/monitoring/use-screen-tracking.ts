import { usePathname } from 'expo-router';
import { useEffect } from 'react';

import { track } from './analytics';

/** Sends one screen_viewed event each time the route changes. Mount once, in the root layout. */
export function useScreenTracking() {
  const pathname = usePathname();
  useEffect(() => {
    track('screen_viewed', { path: pathname });
  }, [pathname]);
}
