/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Video {
  id: string;
  title: string;
  originalName: string;
  path: string;
  size: number;
  uploadedAt: string;
  playCount: number;
  duration?: number;
}

export interface Settings {
  autoplay: boolean;
  loop: boolean;
  muted: boolean;
  volume: number;
  shuffle: boolean;
}

export interface VideoControlState {
  currentVideoId: string | null;
  currentIndex: number;
  isPlaying: boolean;
  isPaused: boolean;
  controlCommand: 'play' | 'pause' | 'stop' | null;
  lastUpdate: number;
  commandId: number;
  currentTime?: number;
  duration?: number;
  progress?: number;
}

export interface PlaylistState {
  videos: Video[];
  currentIndex: number;
  isPlaying: boolean;
  isLoading: boolean;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface VideoUploadResult {
  videos: Video[];
  message: string;
}

export interface SSEMessage {
  type: 'init' | 'video-control' | 'heartbeat';
  payload: VideoControlState;
  timestamp: number;
}
