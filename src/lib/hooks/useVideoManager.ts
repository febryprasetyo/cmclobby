import { useState, useEffect, useCallback } from 'react';
import type { Video } from '../types';
import { apiService } from '../services/api';

export const useVideoManager = () => {
  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  // Load videos
  const loadVideos = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await apiService.getVideos();
      if (response.success && response.data) {
        setVideos(response.data);
      }
    } catch (error) {
      console.error('Failed to load videos:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Upload videos
  const uploadVideos = useCallback(async (files: File[]): Promise<boolean> => {
    if (files.length === 0) return false;

    setIsUploading(true);
    try {
      const response = await apiService.uploadVideos(files);
      if (response.success) {
        await loadVideos(); // Refresh video list
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to upload videos:', error);
      return false;
    } finally {
      setIsUploading(false);
    }
  }, [loadVideos]);

  // Delete video
  const deleteVideo = useCallback(async (videoId: string): Promise<boolean> => {
    try {
      const response = await apiService.deleteVideo(videoId);
      if (response.success) {
        setVideos(prev => prev.filter(v => v.id !== videoId));
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to delete video:', error);
      return false;
    }
  }, []);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  return {
    videos,
    isLoading,
    isUploading,
    uploadVideos,
    deleteVideo,
    reloadVideos: loadVideos,
  };
};
