/* eslint-disable @typescript-eslint/no-explicit-any */
import { useRef, useState, useCallback, useEffect } from 'react';
import type { Video, Settings } from '../types';
import { VIDEO_EVENTS, VIDEO_CONFIG } from '../constants';

interface UseVideoPlayerOptions {
  video: Video | null;
  settings: Settings | null;
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onError?: () => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
}

export const useVideoPlayer = ({
  video,
  settings,
  onPlay,
  onPause,
  onEnded,
  onError,
  onTimeUpdate,
}: UseVideoPlayerOptions) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playPromise, setPlayPromise] = useState<Promise<void> | null>(null);

  // Apply volume settings
  const applySettings = useCallback((videoElement: HTMLVideoElement, settings: Settings) => {
    if (!videoElement) return;
    
    try {
      videoElement.muted = settings.muted;
      videoElement.volume = settings.volume;
      videoElement.preload = VIDEO_CONFIG.PRELOAD;
      console.log('🔊 Settings applied:', { muted: settings.muted, volume: settings.volume });
    } catch (error) {
      console.error('Failed to apply settings:', error);
    }
  }, []);

  // Safe play function
  const play = useCallback(async (): Promise<boolean> => {
    const videoElement = videoRef.current;
    if (!videoElement || !video) return false;

    try {
      // Clear existing play promise
      if (playPromise) {
        try {
          await playPromise;
        } catch (e) {
          console.log('Previous play promise cleared');
        }
        setPlayPromise(null);
      }

      if (videoElement.readyState < 2) {
        console.log('Video not ready for playback');
        return false;
      }

      const newPlayPromise = videoElement.play();
      setPlayPromise(newPlayPromise);

      if (newPlayPromise) {
        await newPlayPromise;
        setIsPlaying(true);
        onPlay?.();
        return true;
      }

      return false;
    } catch (error: any) {
      console.error('Play failed:', error.message);
      setIsPlaying(false);
      setPlayPromise(null);
      return false;
    }
  }, [video, playPromise, onPlay]);

  // Pause function
  const pause = useCallback(async (): Promise<void> => {
    const videoElement = videoRef.current;
    if (!videoElement) return;

    try {
      if (playPromise) {
        await playPromise;
      }
      videoElement.pause();
      setIsPlaying(false);
      onPause?.();
    } catch (error) {
      videoElement.pause();
      setIsPlaying(false);
    } finally {
      setPlayPromise(null);
    }
  }, [playPromise, onPause]);

  // Stop function
  const stop = useCallback(async (): Promise<void> => {
    const videoElement = videoRef.current;
    if (!videoElement) return;

    await pause();
    videoElement.currentTime = 0;
    setCurrentTime(0);
  }, [pause]);

  // Restart function (for looping)
  const restart = useCallback(async (): Promise<boolean> => {
    const videoElement = videoRef.current;
    if (!videoElement) return false;

    try {
      videoElement.currentTime = 0;
      setCurrentTime(0);
      
      // Small delay to ensure currentTime is applied
      return new Promise((resolve) => {
        setTimeout(async () => {
          const success = await play();
          if (!success) {
            // Fallback: reload video
            videoElement.load();
            setTimeout(async () => {
              const retrySuccess = await play();
              resolve(retrySuccess);
            }, 500);
          } else {
            resolve(true);
          }
        }, 100);
      });
    } catch (error) {
      console.error('Restart failed:', error);
      return false;
    }
  }, [play]);

  // Load video
  const loadVideo = useCallback(async (videoToLoad: Video, settingsToApply: Settings): Promise<boolean> => {
    const videoElement = videoRef.current;
    if (!videoElement) return false;

    setIsLoading(true);

    try {
      // Reset state
      await pause();
      setCurrentTime(0);
      setDuration(0);

      // Apply settings and load video
      applySettings(videoElement, settingsToApply);
      videoElement.src = videoToLoad.path;

      // Wait for video to load
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          cleanup();
          reject(new Error('Load timeout'));
        }, VIDEO_CONFIG.LOAD_TIMEOUT);

        const cleanup = () => {
          clearTimeout(timeout);
          videoElement.removeEventListener('loadeddata', handleLoaded);
          videoElement.removeEventListener('error', handleError);
        };

        const handleLoaded = () => {
          console.log('Video loaded successfully');
          setDuration(videoElement.duration || 0);
          cleanup();
          resolve();
        };

        const handleError = () => {
          console.error('Video load error');
          cleanup();
          reject(new Error('Load failed'));
        };

        videoElement.addEventListener('loadeddata', handleLoaded);
        videoElement.addEventListener('error', handleError);
        videoElement.load();
      });

      setIsLoading(false);
      return true;
    } catch (error) {
      console.error('Load video failed:', error);
      setIsLoading(false);
      return false;
    }
  }, [pause, applySettings]);

  // Event handlers
  useEffect(() => {
    const videoElement = videoRef.current;
    if (!videoElement) return;

    const handlePlay = () => {
      setIsPlaying(true);
      onPlay?.();
    };

    const handlePause = () => {
      setIsPlaying(false);
      onPause?.();
    };

    const handleEnded = () => {
      setIsPlaying(false);
      onEnded?.();
    };

    const handleError = () => {
      setIsPlaying(false);
      onError?.();
    };

    const handleTimeUpdate = () => {
      const current = videoElement.currentTime || 0;
      const dur = videoElement.duration || 0;
      setCurrentTime(current);
      onTimeUpdate?.(current, dur);
    };

    const handleLoadedMetadata = () => {
      setDuration(videoElement.duration || 0);
    };

    // Add event listeners
    videoElement.addEventListener(VIDEO_EVENTS.PLAY, handlePlay);
    videoElement.addEventListener(VIDEO_EVENTS.PAUSE, handlePause);
    videoElement.addEventListener(VIDEO_EVENTS.ENDED, handleEnded);
    videoElement.addEventListener(VIDEO_EVENTS.ERROR, handleError);
    videoElement.addEventListener(VIDEO_EVENTS.TIME_UPDATE, handleTimeUpdate);
    videoElement.addEventListener('loadedmetadata', handleLoadedMetadata);

    return () => {
      videoElement.removeEventListener(VIDEO_EVENTS.PLAY, handlePlay);
      videoElement.removeEventListener(VIDEO_EVENTS.PAUSE, handlePause);
      videoElement.removeEventListener(VIDEO_EVENTS.ENDED, handleEnded);
      videoElement.removeEventListener(VIDEO_EVENTS.ERROR, handleError);
      videoElement.removeEventListener(VIDEO_EVENTS.TIME_UPDATE, handleTimeUpdate);
      videoElement.removeEventListener('loadedmetadata', handleLoadedMetadata);
    };
  }, [onPlay, onPause, onEnded, onError, onTimeUpdate]);

  return {
    videoRef,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    play,
    pause,
    stop,
    restart,
    loadVideo,
  };
};
