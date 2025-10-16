import type { Settings } from '../types';

export const VIDEO_EVENTS = {
  PLAY: 'play',
  PAUSE: 'pause',
  STOP: 'stop',
  ENDED: 'ended',
  ERROR: 'error',
  LOADED: 'loadeddata',
  TIME_UPDATE: 'timeupdate',
} as const;

export const SSE_EVENTS = {
  INIT: 'init',
  VIDEO_CONTROL: 'video-control',
  HEARTBEAT: 'heartbeat',
} as const;

export const API_ENDPOINTS = {
  VIDEOS: '/api/videos',
  SETTINGS: '/api/settings',
  VIDEO_EVENTS: '/api/video-events',
  UPLOAD: '/api/videos/upload',
} as const;

export const DEFAULT_SETTINGS: Settings = {
  autoplay: true,
  loop: true,
  muted: false,
  volume: 1.0,
  shuffle: false,
};

export const VIDEO_CONFIG = {
  PRELOAD: 'auto',
  LOAD_TIMEOUT: 10000,
  RECONNECT_DELAY: 1000,
  MAX_RECONNECT_ATTEMPTS: 5,
  PROGRESS_BROADCAST_INTERVAL: 5000,
} as const;
