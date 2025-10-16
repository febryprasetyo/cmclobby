/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { apiService } from '../lib/services/api';
import type { Video, Settings, VideoControlState } from '../lib/types';

export default function LobbyPlayer() {
  // Hydration-safe state
  const [isClient, setIsClient] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const lastCommandIdRef = useRef<number>(0);
  const adminControlTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentPlayPromiseRef = useRef<Promise<void> | null>(null);
  const isProcessingCommandRef = useRef<boolean>(false);
  const webOSDetectedRef = useRef<boolean>(false);
  const audioUnlockAttemptedRef = useRef<boolean>(false);
  
  const [videos, setVideos] = useState<Video[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [currentVideoIndex, setCurrentVideoIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [currentVideoPath, setCurrentVideoPath] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [adminControlActive, setAdminControlActive] = useState(false);
  const [lastAdminCommand, setLastAdminCommand] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [progress, setProgress] = useState(0);

  // Hydration-safe mounting effect
  useEffect(() => {
    setIsClient(true);
    setIsMounted(true);
  }, []);

  const playlist = useMemo(() => {
    if (videos.length === 0 || !settings) return [];
    return settings.shuffle 
      ? [...videos].sort(() => Math.random() - 0.5)
      : videos;
  }, [videos, settings?.shuffle]);

  const currentVideo = playlist[currentVideoIndex];

  // Detect WebOS only after client mount
  const detectWebOS = useCallback(() => {
    if (!isClient) return false;
    
    const userAgent = navigator.userAgent;
    const isWebOS = /webOS|Web0S/i.test(userAgent) || 
                   /LG Browser/i.test(userAgent) ||
                   /NetCast/i.test(userAgent) ||
                   /SmartTV/i.test(userAgent);
    
    webOSDetectedRef.current = isWebOS;
    
    if (isWebOS) {
      console.log('🔍 LG WebOS detected:', userAgent);
      
      // Apply WebOS optimizations safely
      if (typeof document !== 'undefined') {
        document.documentElement.className += ' webos-optimized';
        document.body.className += ' webos-optimized';
      }
    }
    
    return isWebOS;
  }, [isClient]);

  // Aggressive audio unlock on page load - no user interaction needed
  const unlockAudioContext = useCallback(async () => {
    if (!isClient || !isMounted || audioUnlockAttemptedRef.current) return;
    
    audioUnlockAttemptedRef.current = true;
    console.log('🔓 Attempting aggressive audio unlock on page load');

    try {
      // Method 1: Create and resume AudioContext immediately
      if (typeof window !== 'undefined' && (window.AudioContext || (window as any).webkitAudioContext)) {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        
        if (audioContext.state === 'suspended') {
          // Force resume without user interaction
          await audioContext.resume();
          console.log('✅ AudioContext force resumed');
        }
        
        // Play silent audio to unlock
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        gainNode.gain.value = 0.001; // Almost silent
        oscillator.frequency.setValueAtTime(440, audioContext.currentTime);
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.01); // Very brief
        
        console.log('🎵 Silent audio played to unlock context');
        
        // Close the unlock context
        setTimeout(() => {
          audioContext.close();
        }, 100);
      }

      // Method 2: Try immediate video play to unlock
      const video = videoRef.current;
      if (video && currentVideo) {
        try {
          // Set up video for immediate play
          video.muted = false; // FORCE UNMUTED from start
          video.volume = settings?.volume || 1.0;
          video.preload = 'auto';
          
          console.log('🎵 Attempting immediate unmuted play for audio unlock');
          
          const playPromise = video.play();
          if (playPromise) {
            await playPromise;
            console.log('✅ Immediate unmuted play successful - audio fully unlocked');
          }
        } catch (immediatePlayError: any) {
          console.log('⚠️ Immediate play failed, trying muted then unmute:', immediatePlayError.name);
          
          try {
            // Fallback: play muted then immediately unmute
            video.muted = true;
            const mutedPlay = video.play();
            if (mutedPlay) {
              await mutedPlay;
              console.log('✅ Muted play successful');
              
              // Immediately unmute after successful muted play
              setTimeout(() => {
                video.muted = false;
                video.volume = settings?.volume || 1.0;
                console.log('🔊 Audio unmuted after muted play - audio should be active');
              }, 100);
            }
          } catch (mutedError: any) {
            console.log('⚠️ Even muted play failed:', mutedError.name);
          }
        }
      }

    } catch (error: any) {
      console.log('⚠️ Audio unlock failed:', error.message);
    }
  }, [isClient, isMounted, currentVideo, settings]);

  // Admin control management
  const setAdminControl = useCallback((active: boolean, command?: string, duration = 5000) => {
    console.log(`🎮 Admin control: ${active ? 'ACTIVATED' : 'DEACTIVATED'}${command ? ` (${command})` : ''}`);
    
    setAdminControlActive(active);
    
    if (command) {
      setLastAdminCommand(command);
    }
    
    if (adminControlTimeoutRef.current) {
      clearTimeout(adminControlTimeoutRef.current);
      adminControlTimeoutRef.current = null;
    }
    
    if (active && duration > 0) {
      adminControlTimeoutRef.current = setTimeout(() => {
        console.log('⏰ Admin control timeout');
        setAdminControlActive(false);
        setLastAdminCommand(null);
        adminControlTimeoutRef.current = null;
      }, duration);
    }
  }, []);

  // Enhanced safe play function - always tries unmuted first
  const safePlay = useCallback(async (): Promise<boolean> => {
    if (!isClient || !isMounted) return false;
    
    const video = videoRef.current;
    if (!video || !currentVideo) {
      console.error('❌ No video element or current video');
      return false;
    }

    if (adminControlActive && (lastAdminCommand === 'pause' || lastAdminCommand === 'stop')) {
      console.log('🚫 Preventing auto-play - admin control active');
      return false;
    }

    try {
      console.log('🎵 Starting aggressive audio-first play...');

      // Wait for video readiness
      if (video.readyState < 2) {
        console.log('⏳ Video not ready, waiting...');
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            cleanup();
            reject(new Error('Video readiness timeout'));
          }, 15000);

          const cleanup = () => {
            clearTimeout(timeout);
            video.removeEventListener('canplay', handleCanPlay);
            video.removeEventListener('loadeddata', handleLoadedData);
          };

          const handleCanPlay = () => {
            console.log('✅ Video ready (canplay)');
            cleanup();
            resolve();
          };

          const handleLoadedData = () => {
            console.log('✅ Video ready (loadeddata)');  
            cleanup();
            resolve();
          };

          if (video.readyState >= 2) {
            cleanup();
            resolve();
          } else {
            video.addEventListener('canplay', handleCanPlay);
            video.addEventListener('loadeddata', handleLoadedData);
          }
        });
      }

      // ALWAYS try with audio first - use admin settings
      console.log('🔊 Attempting play with audio (admin controlled)');
      video.muted = settings?.muted || false; // Use admin mute setting
      video.volume = settings?.volume || 1.0; // Use admin volume setting
      
      let playSuccess = false;
      
      try {
        const playPromise = video.play();
        currentPlayPromiseRef.current = playPromise;
        
        if (playPromise) {
          await playPromise;
          setIsPlaying(true);
          playSuccess = true;
          console.log(`✅ Play successful - Audio: ${video.muted ? 'MUTED' : 'ON'}, Volume: ${video.volume}`);
        }
      } catch (audioPlayError: any) {
        console.log('⚠️ Audio play failed:', audioPlayError.name);
        
        if (audioPlayError.name === 'NotAllowedError') {
          // Only fallback to muted if autoplay policy blocks
          console.log('🔄 Autoplay policy blocked, trying muted fallback');
          
          video.muted = true;
          try {
            const mutedPromise = video.play();
            currentPlayPromiseRef.current = mutedPromise;
            await mutedPromise;
            setIsPlaying(true);
            playSuccess = true;
            console.log('✅ Muted play successful (fallback)');
            
            // Try to unmute after 2 seconds - aggressive unlock
            setTimeout(() => {
              video.muted = settings?.muted || false;
              video.volume = settings?.volume || 1.0;
              console.log('🔊 Attempting to unmute after fallback delay');
            }, 2000);
            
          } catch (mutedError: any) {
            console.error('❌ Even muted play failed:', mutedError.name);
          }
        }
      }

      return playSuccess;
    } catch (error: any) {
      console.error('❌ Safe play failed:', error.message);
      setIsPlaying(false);
      currentPlayPromiseRef.current = null;
      return false;
    } finally {
      currentPlayPromiseRef.current = null;
    }
  }, [isClient, isMounted, currentVideo, adminControlActive, lastAdminCommand, settings]);

  // Safe pause function
  const safePause = useCallback(async (): Promise<boolean> => {
    const video = videoRef.current;
    if (!video) return false;

    try {
      console.log('⏸️ Starting safe pause...');
      
      if (currentPlayPromiseRef.current) {
        try {
          await currentPlayPromiseRef.current;
        } catch (error: any) {
          console.log('⚠️ Play promise rejected:', error.name);
        }
        currentPlayPromiseRef.current = null;
      }

      video.pause();
      setIsPlaying(false);
      console.log('✅ Video paused successfully');
      return true;
    } catch (error: any) {
      console.error('❌ Safe pause failed:', error.message);
      video.pause();
      setIsPlaying(false);
      return false;
    }
  }, []);

  // Safe stop function
  const safeStop = useCallback(async (): Promise<boolean> => {
    await safePause();
    
    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      setCurrentTime(0);
      setProgress(0);
    }
    
    return true;
  }, [safePause]);

  // Apply admin audio settings to video
  const applyAdminAudioSettings = useCallback(() => {
    const video = videoRef.current;
    if (!video || !settings) return;

    console.log('🎛️ Applying admin audio settings:', {
      muted: settings.muted,
      volume: settings.volume
    });

    video.muted = settings.muted;
    video.volume = settings.volume;
  }, [settings]);

  // Admin command handler
  const handleAdminCommand = useCallback(async (command: string) => {
    if (!isClient || !isMounted) return;
    if (isProcessingCommandRef.current) return;

    isProcessingCommandRef.current = true;
    console.log('🎮 Processing admin command:', command);

    try {
      switch (command) {
        case 'play':
          setAdminControl(true, command, 2000);
          await safePlay();
          break;
          
        case 'pause':
          setAdminControl(true, command, 30000);
          await safePause();
          break;
          
        case 'stop':
          setAdminControl(true, command, 60000);
          await safeStop();
          break;
      }
    } finally {
      isProcessingCommandRef.current = false;
    }
  }, [isClient, isMounted, safePlay, safePause, safeStop, setAdminControl]);

  // Broadcast progress - client-side only
  const broadcastProgress = useCallback(async () => {
    if (!isClient || adminControlActive) return;

    try {
      await apiService.broadcastVideoState({
        currentTime,
        duration,
        progress,
        currentVideoId: currentVideo?.id || null,
        currentIndex: currentVideoIndex,
        isPlaying,
        isPaused: !isPlaying,
      });
    } catch (error) {
      console.error('Progress broadcast error:', error);
    }
  }, [isClient, currentTime, duration, progress, currentVideo, currentVideoIndex, isPlaying, adminControlActive]);

  // SSE Connection - client-side only
  useEffect(() => {
    if (!isClient || !isMounted || videos.length === 0) return;

    const connectSSE = () => {
      try {
        const eventSource = new EventSource('/api/video-events');
        eventSourceRef.current = eventSource;

        eventSource.onopen = () => {
          console.log('✅ SSE Connected');
        };

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            
            if (data.type === 'video-control' || data.type === 'init') {
              const controlState: VideoControlState = data.payload;
              
              if (controlState.commandId <= lastCommandIdRef.current) {
                return;
              }
              
              lastCommandIdRef.current = controlState.commandId;

              // Handle video change
              if (controlState.currentVideoId && controlState.currentIndex !== undefined) {
                const videoIndex = videos.findIndex(v => v.id === controlState.currentVideoId);
                if (videoIndex !== -1) {
                  console.log('🎬 Admin selected video:', controlState.currentVideoId);
                  setCurrentVideoIndex(videoIndex);
                  
                  if (!adminControlActive || lastAdminCommand === 'play') {
                    setTimeout(() => safePlay(), 1000);
                  }
                }
              }
              
              // Handle commands
              if (controlState.controlCommand) {
                handleAdminCommand(controlState.controlCommand);
              }
            }
          } catch (error) {
            console.error('❌ SSE parse error:', error);
          }
        };

        eventSource.onerror = (error) => {
          console.error('❌ SSE Error:', error);
          eventSource.close();
          setTimeout(connectSSE, 3000);
        };

      } catch (error) {
        console.error('❌ SSE Connection error:', error);
      }
    };

    connectSSE();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [isClient, isMounted, videos, handleAdminCommand, safePlay, adminControlActive, lastAdminCommand]);

  // Load video function
  const loadVideo = useCallback(async () => {
    if (!isClient || !isMounted) return;
    
    const video = videoRef.current;
    if (!video || !currentVideo || !settings) return;

    if (currentVideoPath === currentVideo.path) {
      console.log('Video already loaded:', currentVideo.path);
      // Still apply audio settings in case they changed
      applyAdminAudioSettings();
      return;
    }

    try {
      console.log('🎬 Loading video:', currentVideo.path);
      
      await safePause();
      
      setCurrentTime(0);
      setDuration(0);
      setProgress(0);
      
      // Setup video element
      video.preload = 'auto';
      video.crossOrigin = 'anonymous';
      video.playsInline = true;
      video.setAttribute('webkit-playsinline', 'true');
      video.setAttribute('playsinline', 'true');
      
      // FORCE audio settings from admin - no muted start
      video.muted = settings.muted; // Use admin setting directly
      video.volume = settings.volume; // Use admin setting directly
      console.log(`🎛️ Video setup with admin settings - Muted: ${video.muted}, Volume: ${video.volume}`);
      
      video.src = currentVideo.path;
      setCurrentVideoPath(currentVideo.path);

      video.load();

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          cleanup();
          reject(new Error('Load timeout'));
        }, 20000);

        const cleanup = () => {
          clearTimeout(timeout);
          video.removeEventListener('loadeddata', handleReady);
          video.removeEventListener('canplay', handleCanPlay);
          video.removeEventListener('error', handleError);
        };

        const handleReady = () => {
          console.log('📀 Video loaded and ready');
          setDuration(video.duration || 0);
          
          // Ensure admin settings are applied after load
          video.muted = settings.muted;
          video.volume = settings.volume;
          console.log(`🎛️ Admin settings reapplied after load - Muted: ${video.muted}, Volume: ${video.volume}`);
          
          cleanup();
          resolve();
        };

        const handleCanPlay = () => {
          console.log('📀 Video can play');
          setDuration(video.duration || 0);
          
          // Ensure admin settings are applied
          video.muted = settings.muted;
          video.volume = settings.volume;
          
          cleanup();
          resolve();
        };

        const handleError = (e: any) => {
          console.error('❌ Video load error:', e);
          cleanup();
          reject(new Error('Video load failed'));
        };

        video.addEventListener('loadeddata', handleReady);
        video.addEventListener('canplay', handleCanPlay);
        video.addEventListener('error', handleError);
      });

      console.log('✅ Video loaded successfully with admin audio settings');

      if (settings.autoplay && (!adminControlActive || lastAdminCommand === 'play')) {
        console.log('🎵 Auto-playing loaded video');
        setTimeout(() => safePlay(), 500);
      }

    } catch (error) {
      console.error('❌ Load video failed:', error);
    }
  }, [isClient, isMounted, currentVideo, settings, currentVideoPath, safePlay, safePause, adminControlActive, lastAdminCommand, applyAdminAudioSettings]);

  // Fetch data - client-side only
  useEffect(() => {
    if (!isClient || !isMounted) return;

    const fetchData = async () => {
      try {
        const [videosRes, settingsRes] = await Promise.all([
          apiService.getVideos(),
          apiService.getSettings()
        ]);

        if (videosRes.success && videosRes.data) {
          setVideos(videosRes.data);
        }
        
        if (settingsRes.success && settingsRes.data) {
          setSettings(settingsRes.data);
          
          // Apply audio settings immediately when fetched
          setTimeout(() => {
            applyAdminAudioSettings();
          }, 100);
        }
      } catch (error) {
        console.error('Fetch error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [isClient, isMounted, applyAdminAudioSettings]);

  // Apply audio settings when settings change
  useEffect(() => {
    if (!isClient || !isMounted || !settings) return;
    
    console.log('🎛️ Settings changed, applying audio settings');
    applyAdminAudioSettings();
  }, [isClient, isMounted, settings, applyAdminAudioSettings]);

  // Load video when changes
  useEffect(() => {
    if (!isClient || !isMounted) return;
    loadVideo();
  }, [isClient, isMounted, loadVideo]);

  // Unlock audio context when component mounts
  useEffect(() => {
    if (!isClient || !isMounted) return;
    
    detectWebOS();
    
    // Immediate audio unlock attempt
    setTimeout(() => {
      unlockAudioContext();
    }, 500);
  }, [isClient, isMounted, detectWebOS, unlockAudioContext]);

  // Video event handlers
  useEffect(() => {
    if (!isClient || !isMounted) return;
    
    const video = videoRef.current;
    if (!video) return;

    const handlePlay = () => {
      console.log('🎵 Video play event fired');
      setIsPlaying(true);
      
      // Ensure admin settings are maintained during play
      if (settings) {
        video.muted = settings.muted;
        video.volume = settings.volume;
      }
    };

    const handlePause = () => {
      console.log('⏸️ Video pause event fired');
      setIsPlaying(false);
    };

    const handleTimeUpdate = () => {
      const currentTime = video.currentTime || 0;
      const duration = video.duration || 0;
      const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

      setCurrentTime(currentTime);
      setDuration(duration);
      setProgress(progress);
    };

    const handleVolumeChange = () => {
      console.log(`🎛️ Volume changed - Muted: ${video.muted}, Volume: ${video.volume}`);
    };

    const handleEnded = async () => {
      console.log('🏁 Video ended');
      setIsPlaying(false);
      currentPlayPromiseRef.current = null;
      
      if (adminControlActive && (lastAdminCommand === 'pause' || lastAdminCommand === 'stop')) {
        console.log('🚫 Video ended but admin control prevents auto-continue');
        return;
      }
      
      if (settings && playlist.length > 0) {
        if (settings.loop) {
          console.log('🔄 Looping current video');
          video.currentTime = 0;
          setCurrentTime(0);
          setProgress(0);
          
          setTimeout(async () => {
            const success = await safePlay();
            if (!success) {
              video.load();
              setTimeout(() => safePlay(), 2000);
            }
          }, 500);
        } else if (playlist.length > 1) {
          console.log('⏭️ Moving to next video');
          const nextIndex = (currentVideoIndex + 1) % playlist.length;
          setCurrentVideoIndex(nextIndex);
        }
      }
    };

    const handleError = (e: any) => {
      console.error('❌ Video playback error:', e);
      setIsPlaying(false);
      currentPlayPromiseRef.current = null;
      
      if (playlist.length > 1 && (!adminControlActive || lastAdminCommand === 'play')) {
        const nextIndex = (currentVideoIndex + 1) % playlist.length;
        setTimeout(() => setCurrentVideoIndex(nextIndex), 2000);
      }
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('volumechange', handleVolumeChange);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('volumechange', handleVolumeChange);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
    };
  }, [isClient, isMounted, settings, playlist.length, currentVideoIndex, safePlay, adminControlActive, lastAdminCommand]);

  // Broadcast progress
  useEffect(() => {
    if (!isClient || !isPlaying || adminControlActive) return;
    
    const interval = setInterval(broadcastProgress, 2000);
    return () => clearInterval(interval);
  }, [isClient, isPlaying, adminControlActive, broadcastProgress]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (adminControlTimeoutRef.current) {
        clearTimeout(adminControlTimeoutRef.current);
      }
      currentPlayPromiseRef.current = null;
    };
  }, []);

  // Server-side loading state
  if (!isClient || !isMounted) {
    return (
      <div className="loading-container">
        <div className="loading-content">
          <div className="spinner"></div>
          <p className="loading-text">Initializing...</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="loading-container">
        <div className="loading-content">
          <div className="spinner"></div>
          <p className="loading-text">Memuat video...</p>
          <p className="loading-subtext">Audio akan aktif otomatis</p>
        </div>
      </div>
    );
  }

  if (!settings || playlist.length === 0) {
    return (
      <div className="no-video-container">
        <div className="no-video-content">
          <div className="no-video-icon">📺</div>
          <h2 className="no-video-title">Video Lobby</h2>
          <p className="no-video-subtitle">Tidak ada video tersedia</p>
          {webOSDetectedRef.current && (
            <p className="loading-subtext">LG WebOS Ready</p>
          )}
          <a href="/admin" className="no-video-link">
            Ke Halaman Admin
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="screen-full bg-black overflow-hidden relative webos-optimized">
      <video
        ref={videoRef}
        className="video-fullscreen webos-video"
        playsInline={true}
        preload="auto"
        webkit-playsinline="true"
        disablePictureInPicture={true}
        controlsList="nodownload nofullscreen noremoteplayback"
      />

      {/* No interaction prompt - audio is auto-active */}

      {/* Debug Panel */}
      {process.env.NODE_ENV === 'development' && (
        <div className="debug-panel">
          <div className="debug-title">🎵 Auto-Audio Status</div>
          
          <div className="debug-item">
            <span className="debug-label">Client:</span>
            <span className={isClient ? "debug-value-green" : "debug-value-red"}>
              {isClient ? 'YES' : 'NO'}
            </span>
          </div>
          
          <div className="debug-item">
            <span className="debug-label">WebOS:</span>
            <span className={webOSDetectedRef.current ? "debug-value-green" : "debug-value-red"}>
              {webOSDetectedRef.current ? 'YES' : 'NO'}
            </span>
          </div>
          
          <div className="debug-item">
            <span className="debug-label">Audio Unlock:</span>
            <span className={audioUnlockAttemptedRef.current ? "debug-value-green" : "debug-value-yellow"}>
              {audioUnlockAttemptedRef.current ? 'ATTEMPTED' : 'PENDING'}
            </span>
          </div>
          
          <div className="debug-item">
            <span className="debug-label">Playing:</span>
            <span className={isPlaying ? "debug-value-green" : "debug-value-red"}>
              {isPlaying ? 'YES' : 'NO'}
            </span>
          </div>
          
          <div className="debug-item">
            <span className="debug-label">Admin Muted:</span>
            <span className={settings?.muted ? "debug-value-red" : "debug-value-green"}>
              {settings?.muted ? 'YES' : 'NO'}
            </span>
          </div>
          
          <div className="debug-item">
            <span className="debug-label">Admin Volume:</span>
            <span className="debug-value-blue">
              {Math.round((settings?.volume || 0) * 100)}%
            </span>
          </div>
          
          <div className="debug-item">
            <span className="debug-label">Video Muted:</span>
            <span className={videoRef.current?.muted ? "debug-value-red" : "debug-value-green"}>
              {videoRef.current?.muted ? 'YES' : 'NO'}
            </span>
          </div>
          
          <div className="debug-item">
            <span className="debug-label">Video Volume:</span>
            <span className="debug-value-blue">
              {Math.round((videoRef.current?.volume || 0) * 100)}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
