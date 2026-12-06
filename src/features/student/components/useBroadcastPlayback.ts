import { useEffect, useRef } from 'react';

const playbackKey = 'college-cup:broadcast-position';

/** Keeps the same local recording position when the Overview and watch page exchange players. */
export function useBroadcastPlayback(preview: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const savedPosition = Number(sessionStorage.getItem(playbackKey));
    let restored = false;
    const restore = () => {
      if (Number.isFinite(savedPosition) && savedPosition > 0 && video.duration > 0) {
        video.currentTime = Math.min(savedPosition, Math.max(0, video.duration - 0.25));
      }
      restored = true;
    };
    const save = () => {
      if (restored) sessionStorage.setItem(playbackKey, String(video.currentTime));
    };
    video.addEventListener('loadedmetadata', restore);
    video.addEventListener('timeupdate', save);
    video.addEventListener('seeked', save);
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) restore();
    return () => {
      save();
      video.removeEventListener('loadedmetadata', restore);
      video.removeEventListener('timeupdate', save);
      video.removeEventListener('seeked', save);
      video.pause();
    };
  }, []);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !preview) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const sync = () => {
      if (document.hidden || !visible || reduced.matches) video.pause();
      else void video.play().catch(() => video.pause());
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        sync();
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', sync);
      video.pause();
    };
  }, [preview]);
  return videoRef;
}
