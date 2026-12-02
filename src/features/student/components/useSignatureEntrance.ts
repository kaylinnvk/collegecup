import { useCallback, useEffect, useState } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const SESSION_KEY = 'college-cup:guardian-awakening:played';

function canPlayEntrance() {
  return (
    typeof window !== 'undefined' &&
    !window.matchMedia(REDUCED_MOTION_QUERY).matches &&
    window.sessionStorage.getItem(SESSION_KEY) !== 'true'
  );
}

/** Lightweight, one-session lifecycle for signature entrances. */
export function useSignatureEntrance(duration = 2200) {
  const [isPlaying, setIsPlaying] = useState(canPlayEntrance);

  const finish = useCallback(() => {
    window.sessionStorage.setItem(SESSION_KEY, 'true');
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    window.sessionStorage.setItem(SESSION_KEY, 'true');
    const timer = window.setTimeout(finish, duration);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [duration, finish, isPlaying]);

  return { isPlaying, finish };
}
