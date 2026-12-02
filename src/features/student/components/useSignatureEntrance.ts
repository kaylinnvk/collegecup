import { useCallback, useEffect, useState } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const SESSION_KEY = 'college-cup:guardian-awakening:played';

function canPlayEntrance(sessionKey: string) {
  return (
    typeof window !== 'undefined' &&
    !window.matchMedia(REDUCED_MOTION_QUERY).matches &&
    window.sessionStorage.getItem(sessionKey) !== 'true'
  );
}

/** Lightweight, one-session lifecycle for signature entrances. */
export function useSignatureEntrance(duration = 2200, sessionKey = SESSION_KEY) {
  const [isPlaying, setIsPlaying] = useState(() => canPlayEntrance(sessionKey));

  const finish = useCallback(() => {
    window.sessionStorage.setItem(sessionKey, 'true');
    setIsPlaying(false);
  }, [sessionKey]);

  useEffect(() => {
    if (!isPlaying) return;
    window.sessionStorage.setItem(sessionKey, 'true');
    const timer = window.setTimeout(finish, duration);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [duration, finish, isPlaying, sessionKey]);

  return { isPlaying, finish };
}
