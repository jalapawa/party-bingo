import { useEffect, useState } from 'react';

import { useGame } from './game';
import { useSettings } from './settings';

/** True once saved settings and the saved game have been read back from storage. */
export function useHydrated(): boolean {
  const done = () => useGame.persist.hasHydrated() && useSettings.persist.hasHydrated();
  const [hydrated, setHydrated] = useState(done);
  useEffect(() => {
    if (done()) {
      setHydrated(true);
      return;
    }
    const check = () => setHydrated(done());
    const a = useGame.persist.onFinishHydration(check);
    const b = useSettings.persist.onFinishHydration(check);
    check();
    return () => {
      a();
      b();
    };
  }, []);
  return hydrated;
}
