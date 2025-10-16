import { useState, useCallback, useMemo } from 'react';
import type { Video, Settings } from '../types';
import { generatePlaylist, getNextVideoIndex } from '../utils';

interface UsePlaylistOptions {
  videos: Video[];
  settings: Settings | null;
}

export const usePlaylist = ({ videos, settings }: UsePlaylistOptions) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  // Generate playlist based on shuffle setting
  const playlist = useMemo(() => {
    if (!settings) return [];
    return generatePlaylist(videos, settings.shuffle);
  }, [videos, settings?.shuffle]);

  const currentVideo = playlist[currentIndex] || null;

  // Navigation functions
  const goToNext = useCallback(() => {
    if (playlist.length <= 1) return;
    const nextIndex = getNextVideoIndex(currentIndex, playlist.length);
    setCurrentIndex(nextIndex);
  }, [playlist.length, currentIndex]);

  const goToPrevious = useCallback(() => {
    if (playlist.length <= 1) return;
    const prevIndex = currentIndex === 0 ? playlist.length - 1 : currentIndex - 1;
    setCurrentIndex(prevIndex);
  }, [playlist.length, currentIndex]);

  const goToIndex = useCallback((index: number) => {
    if (index >= 0 && index < playlist.length) {
      setCurrentIndex(index);
    }
  }, [playlist.length]);

  const goToVideo = useCallback((videoId: string) => {
    const index = playlist.findIndex(v => v.id === videoId);
    if (index !== -1) {
      setCurrentIndex(index);
      return true;
    }
    return false;
  }, [playlist]);

  // Loop handling
  const handleVideoEnded = useCallback((settings: Settings): 'loop' | 'next' | 'stop' => {
    if (settings.loop) {
      return 'loop'; // Repeat current video
    } else if (playlist.length > 1) {
      goToNext();
      return 'next'; // Move to next video
    } else {
      return 'stop'; // Stop playback
    }
  }, [playlist.length, goToNext]);

  return {
    playlist,
    currentVideo,
    currentIndex,
    goToNext,
    goToPrevious,
    goToIndex,
    goToVideo,
    handleVideoEnded,
    hasNext: playlist.length > 1,
    hasPrevious: playlist.length > 1,
  };
};
