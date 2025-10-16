'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { apiService } from '../../lib/services/api';
import type { Video, Settings, VideoControlState } from '../../lib/types';

export default function AdminPage() {
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  // State definitions
  const [videos, setVideos] = useState<Video[]>([]);
  const [settings, setSettings] = useState<Settings>({
    autoplay: true,
    loop: true,
    muted: false,
    volume: 1.0,
    shuffle: false,
  });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [lobbyState, setLobbyState] = useState<VideoControlState | null>(null);
  
  // Preview states
  const [currentPreviewIndex, setCurrentPreviewIndex] = useState(0);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [previewCurrentTime, setPreviewCurrentTime] = useState(0);
  const [previewDuration, setPreviewDuration] = useState(0);
  const [previewProgress, setPreviewProgress] = useState(0);

  // Progress states for lobby (from SSE)
  const [lobbyCurrentTime, setLobbyCurrentTime] = useState(0);
  const [lobbyDuration, setLobbyDuration] = useState(0);
  const [lobbyProgress, setLobbyProgress] = useState(0);

  const previewPlaylist = videos;
  const currentPreviewVideo = previewPlaylist[currentPreviewIndex];

  // Format time helper
  const formatTime = useCallback((time: number) => {
    if (!isFinite(time) || time < 0) return '0:00';
    
    const hours = Math.floor(time / 3600);
    const minutes = Math.floor((time % 3600) / 60);
    const seconds = Math.floor(time % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, []);

  // Update preview progress
  const updatePreviewProgress = useCallback(() => {
    const video = previewVideoRef.current;
    if (!video) return;

    const currentTime = video.currentTime || 0;
    const duration = video.duration || 0;
    const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

    setPreviewCurrentTime(currentTime);
    setPreviewDuration(duration);
    setPreviewProgress(progress);
  }, []);

  // Start/stop preview progress tracking
  const startPreviewProgressTracking = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    progressIntervalRef.current = setInterval(updatePreviewProgress, 500);
  }, [updatePreviewProgress]);

  const stopPreviewProgressTracking = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  }, []);

  const showMessage = useCallback((text: string, type: 'success' | 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 5000);
  }, []);

  // Fetch data
  const fetchData = useCallback(async () => {
    try {
      const [videosRes, settingsRes] = await Promise.all([
        apiService.getVideos(),
        apiService.getSettings()
      ]);

      if (videosRes.success && videosRes.data) {
        setVideos(videosRes.data);
      }
      
      if (settingsRes.success && settingsRes.data) {
        const audioEnabledSettings = {
          ...settingsRes.data,
          muted: false,
          volume: settingsRes.data.volume || 1.0
        };
        setSettings(audioEnabledSettings);
      }
    } catch (error) {
      console.error('❌ Fetch error:', error);
      showMessage('Gagal memuat data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showMessage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Preview controls
  const previewPlay = useCallback(async () => {
    const video = previewVideoRef.current;
    if (!video) return;

    try {
      await video.play();
      setIsPreviewPlaying(true);
      startPreviewProgressTracking();
    } catch (error) {
      console.error('Preview play failed:', error);
    }
  }, [startPreviewProgressTracking]);

  const previewPause = useCallback(() => {
    const video = previewVideoRef.current;
    if (!video) return;

    video.pause();
    setIsPreviewPlaying(false);
    stopPreviewProgressTracking();
  }, [stopPreviewProgressTracking]);

  // Select video for preview (ONLY preview, not lobby)
  const selectVideoForPreview = useCallback(async (index: number) => {
    setCurrentPreviewIndex(index);
    
    const video = previewVideoRef.current;
    const videoToLoad = previewPlaylist[index];
    
    if (video && videoToLoad) {
      try {
        previewPause();
        
        video.src = videoToLoad.path;
        video.muted = false;
        video.volume = 0.3;
        video.preload = 'metadata';
        
        setPreviewCurrentTime(0);
        setPreviewDuration(0);
        setPreviewProgress(0);
        
        await new Promise<void>((resolve) => {
          const handleLoaded = () => {
            updatePreviewProgress();
            video.removeEventListener('loadedmetadata', handleLoaded);
            resolve();
          };
          video.addEventListener('loadedmetadata', handleLoaded);
          video.load();
        });
        
        console.log('Preview video loaded:', videoToLoad.title);
      } catch (error) {
        console.error('Failed to load preview:', error);
      }
    }
  }, [previewPlaylist, previewPause, updatePreviewProgress]);

  // Send video to lobby (NEW FUNCTION)
  const sendVideoToLobby = useCallback(async (video: Video, index: number) => {
  try {
    console.log(`🎬 Sending video to lobby: ${video.title} at index ${index}`);
    
    // First, send the video selection
    const selectResponse = await apiService.broadcastVideoState({
      currentVideoId: video.id,
      currentIndex: index,
      lastUpdate: Date.now(),
    });

    if (selectResponse.success) {
      console.log('✅ Video selection sent');
      
      // Then, send play command after a small delay
      setTimeout(async () => {
        console.log('🎵 Sending auto-play command');
        
        const playResponse = await apiService.broadcastVideoState({
          controlCommand: 'play',
          isPlaying: true,
          isPaused: false,
          lastUpdate: Date.now(),
        });

        if (playResponse.success) {
          showMessage(`Video "${video.title}" sent to lobby and playing`, 'success');
        } else {
          showMessage(`Video sent but failed to auto-play`, 'error');
        }
      }, 1000); // 1 second delay to ensure video loads first
      
    } else {
      showMessage('Failed to send video to lobby', 'error');
    }
  } catch (error) {
    console.error('❌ Send video error:', error);
    showMessage('Error sending video to lobby', 'error');
  }
}, [showMessage]);

  // Send commands to lobby
  const sendCommand = useCallback(async (command: 'play' | 'pause' | 'stop') => {
    try {
      const response = await apiService.broadcastVideoState({
        controlCommand: command,
        isPlaying: command === 'play',
        isPaused: command !== 'play',
        lastUpdate: Date.now(),
      });

      if (response.success) {
        showMessage(`Command "${command}" sent to lobby`, 'success');
      } else {
        showMessage('Failed to send command', 'error');
      }
    } catch (error) {
      showMessage('Error sending command', 'error');
    }
  }, [showMessage]);

  // Handle file upload
  const handleUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files?.length) return;

    setUploading(true);
    const fileArray = Array.from(files);
    const videoFiles = fileArray.filter(file => file.type.startsWith('video/'));
    
    if (videoFiles.length === 0) {
      showMessage('No valid video files selected', 'error');
      setUploading(false);
      return;
    }
    
    try {
      const response = await apiService.uploadVideos(videoFiles);
      
      if (response.success) {
        const uploadedCount = response.data?.videos?.length || 0;
        showMessage(`${uploadedCount} video(s) uploaded successfully!`, 'success');
        await fetchData();
        if (event.target) event.target.value = '';
      } else {
        showMessage(response.error || 'Upload failed', 'error');
      }
    } catch (error) {
      showMessage('Upload error occurred', 'error');
    } finally {
      setUploading(false);
    }
  }, [showMessage, fetchData]);

  // Handle settings save
  const handleSaveSettings = useCallback(async () => {
    try {
      const audioEnabledSettings = {
        ...settings,
        muted: false,
        volume: 1.0
      };
      
      const response = await apiService.saveSettings(audioEnabledSettings);
      if (response.success) {
        showMessage('Settings saved successfully!', 'success');
        setSettings(audioEnabledSettings);
      } else {
        showMessage('Failed to save settings', 'error');
      }
    } catch (error) {
      showMessage('Save settings error', 'error');
    }
  }, [settings, showMessage]);

  // Handle delete video
  const handleDeleteVideo = useCallback(async (videoId: string, videoTitle: string) => {
    if (!confirm(`Delete "${videoTitle}"?`)) return;

    try {
      const response = await apiService.deleteVideo(videoId);
      if (response.success) {
        showMessage('Video deleted successfully!', 'success');
        setVideos(prev => prev.filter(v => v.id !== videoId));
      } else {
        showMessage('Failed to delete video', 'error');
      }
    } catch (error) {
      showMessage('Delete error', 'error');
    }
  }, [showMessage]);

  const formatFileSize = useCallback((bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }, []);

  // Preview video event handlers
  useEffect(() => {
    const video = previewVideoRef.current;
    if (!video) return;

    const handlePlay = () => {
      setIsPreviewPlaying(true);
      startPreviewProgressTracking();
    };

    const handlePause = () => {
      setIsPreviewPlaying(false);
      stopPreviewProgressTracking();
    };

    const handleEnded = () => {
      setIsPreviewPlaying(false);
      stopPreviewProgressTracking();
      updatePreviewProgress();
    };

    const handleTimeUpdate = () => {
      updatePreviewProgress();
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('timeupdate', handleTimeUpdate);

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [startPreviewProgressTracking, stopPreviewProgressTracking, updatePreviewProgress]);

  // Auto-select first video for preview
  useEffect(() => {
    if (videos.length > 0 && !currentPreviewVideo) {
      selectVideoForPreview(0);
    }
  }, [videos, currentPreviewVideo, selectVideoForPreview]);

  // SSE Connection with enhanced lobby state tracking
  useEffect(() => {
    const eventSource = new EventSource('/api/video-events');
    
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'video-control' || data.type === 'init') {
          const state = data.payload;
          setLobbyState(state);
          
          // Update lobby progress if available
          if (state.currentTime !== undefined) setLobbyCurrentTime(state.currentTime);
          if (state.duration !== undefined) setLobbyDuration(state.duration);
          if (state.progress !== undefined) setLobbyProgress(state.progress);
        }
      } catch (error) {
        console.error('Admin SSE parse error:', error);
      }
    };

    return () => eventSource.close();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopPreviewProgressTracking();
    };
  }, [stopPreviewProgressTracking]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading admin panel...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-container">
      {/* Header */}
      <header className="admin-header">
        <div className="admin-header-content">
          <div>
            <h1 className="admin-title">🎬 Admin Video Lobby</h1>
            <p className="admin-subtitle">
              Audio enabled by default - CSS-only for WebOS compatibility
            </p>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="admin-link"
          >
            <span>🖥️</span>
            <span>Open Lobby</span>
          </a>
        </div>
      </header>

      <div className="admin-main">
        {/* Message */}
        {message && (
          <div className={`admin-message ${
            message.type === 'success' 
              ? 'admin-message-success' 
              : 'admin-message-error'
          }`}>
            <span>{message.type === 'success' ? '✅' : '❌'}</span>
            <span>{message.text}</span>
          </div>
        )}

        
        <div className="admin-grid-2">
          {/* Control Panel */}
          <div>
            {/* Remote Control */}
            <div className="admin-card">
              <div className="admin-card-header">
                <h3 className="admin-card-title">
                  <span>🎮</span>
                  <span>Remote Control Lobby</span>
                </h3>
              </div>
              
              <div className="admin-card-content">
                
                <div className="admin-grid" style={{gridTemplateColumns: 'repeat(3, 1fr)'}}>
                  <button
                    onClick={() => sendCommand('play')}
                    className="admin-button admin-button-success"
                  >
                    <span>▶️</span>
                    <span>Play</span>
                  </button>
                  <button
                    onClick={() => sendCommand('pause')}
                    className="admin-button admin-button-warning"
                  >
                    <span>⏸️</span>
                    <span>Pause</span>
                  </button>
                  <button
                    onClick={() => sendCommand('stop')}
                    className="admin-button admin-button-danger"
                  >
                    <span>⏹️</span>
                    <span>Stop</span>
                  </button>
                </div>
                
                {lobbyState && (
                  <div style={{
                    padding: '12px',
                    backgroundColor: '#f3f4f6',
                    borderRadius: '6px',
                    marginTop: '16px'
                  }}>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '8px'
                    }}>
                      <span style={{fontWeight: '500'}}>Lobby Status:</span>
                      <span style={{
                        fontWeight: '600',
                        color: lobbyState.isPlaying ? '#059669' : '#dc2626'
                      }}>
                        {lobbyState.isPlaying ? '▶️ Playing' : '⏸️ Paused'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

<div className="admin-card">
  <div className="admin-card-header">
    <h2 className="admin-card-title">
      <span>🔊</span>
      <span>Audio Control</span>
    </h2>
  </div>
  
  <div className="admin-card-content">
    {/* Master Volume Control */}
    <div style={{ marginBottom: '20px' }}>
      <label style={{ 
        display: 'block', 
        fontWeight: '500', 
        marginBottom: '8px',
        color: '#374151'
      }}>
        Master Volume: {Math.round((settings.volume || 0) * 100)}%
      </label>
      
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={settings.volume || 0}
        onChange={(e) => {
          const newVolume = parseFloat(e.target.value);
          setSettings(prev => ({ ...prev, volume: newVolume }));
          
          // Immediately apply to running video
          const video = document.querySelector('video');
          if (video) {
            video.volume = newVolume;
          }
        }}
        style={{
          width: '100%',
          height: '8px',
          borderRadius: '4px',
          background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${(settings.volume || 0) * 100}%, #e5e7eb ${(settings.volume || 0) * 100}%, #e5e7eb 100%)`,
          outline: 'none',
          cursor: 'pointer'
        }}
      />
      
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '12px',
        color: '#6b7280',
        marginTop: '4px'
      }}>
        <span>0%</span>
        <span>25%</span>
        <span>50%</span>
        <span>75%</span>
        <span>100%</span>
      </div>
    </div>

    {/* Mute Toggle */}
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '12px',
      backgroundColor: settings.muted ? '#fee2e2' : '#d1fae5',
      borderRadius: '6px',
      border: `1px solid ${settings.muted ? '#ef4444' : '#10b981'}`,
      marginBottom: '16px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{ fontSize: '24px' }}>{settings.muted ? '🔇' : '🔊'}</span>
        <div>
          <p style={{ 
            fontWeight: '500', 
            color: settings.muted ? '#991b1b' : '#065f46',
            margin: 0
          }}>
            Audio Status
          </p>
          <p style={{ 
            fontSize: '14px', 
            color: settings.muted ? '#dc2626' : '#047857',
            margin: 0
          }}>
            {settings.muted ? 'Audio is MUTED on lobby' : 'Audio is ACTIVE on lobby'}
          </p>
        </div>
      </div>
      
      <label style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        cursor: 'pointer'
      }}>
        <input
          type="checkbox"
          checked={!settings.muted}
          onChange={(e) => {
            const newMuted = !e.target.checked;
            setSettings(prev => ({ ...prev, muted: newMuted }));
            
            // Immediately apply to running video
            const video = document.querySelector('video');
            if (video) {
              video.muted = newMuted;
            }
          }}
          style={{ display: 'none' }}
        />
        <div style={{
          width: '44px',
          height: '24px',
          borderRadius: '12px',
          backgroundColor: settings.muted ? '#9ca3af' : '#3b82f6',
          transition: 'background-color 0.3s ease',
          position: 'relative'
        }}>
          <div style={{
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            backgroundColor: '#ffffff',
            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
            transition: 'transform 0.3s ease',
            transform: settings.muted ? 'translateX(2px)' : 'translateX(22px)',
            position: 'absolute',
            top: '2px'
          }}></div>
        </div>
      </label>
    </div>

    {/* Quick Volume Presets */}
    <div style={{ marginBottom: '16px' }}>
      <label style={{ 
        display: 'block', 
        fontWeight: '500', 
        marginBottom: '8px',
        fontSize: '14px',
        color: '#374151'
      }}>
        Quick Volume Presets
      </label>
      
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '8px'
      }}>
        {[0, 0.3, 0.6, 1.0].map((preset) => (
          <button
            key={preset}
            onClick={() => {
              setSettings(prev => ({ ...prev, volume: preset }));
              
              // Immediately apply
              const video = document.querySelector('video');
              if (video) {
                video.volume = preset;
              }
            }}
            className={`admin-button ${
              Math.abs((settings.volume || 0) - preset) < 0.05
                ? 'admin-button-primary'
                : 'admin-button'
            }`}
            style={{
              padding: '8px 12px',
              fontSize: '12px',
              backgroundColor: Math.abs((settings.volume || 0) - preset) < 0.05 
                ? '#3b82f6' 
                : '#f3f4f6',
              color: Math.abs((settings.volume || 0) - preset) < 0.05 
                ? '#ffffff' 
                : '#374151'
            }}
          >
            {Math.round(preset * 100)}%
          </button>
        ))}
      </div>
    </div>

    {/* Audio Status Info */}
    <div style={{
      padding: '12px',
      backgroundColor: '#eff6ff',
      borderRadius: '6px',
      border: '1px solid #3b82f6',
      marginBottom: '16px'
    }}>
      <p style={{ 
        fontWeight: '500', 
        color: '#1e40af',
        margin: '0 0 4px 0'
      }}>
        🎛️ Current Audio Settings
      </p>
      <div style={{ fontSize: '14px', color: '#1e40af' }}>
        <p style={{ margin: '2px 0' }}>
          Muted: <strong>{settings.muted ? 'YES' : 'NO'}</strong>
        </p>
        <p style={{ margin: '2px 0' }}>
          Volume: <strong>{Math.round((settings.volume || 0) * 100)}%</strong>
        </p>
        <p style={{ margin: '2px 0', fontSize: '12px', fontStyle: 'italic' }}>
          Changes apply instantly to lobby video
        </p>
      </div>
    </div>
    
    <button
      onClick={handleSaveSettings}
      className="admin-button admin-button-success"
      style={{ width: '100%' }}
    >
      <span>💾</span>
      <span>Save Audio Settings</span>
    </button>
  </div>
</div>
            {/* Settings */}
            <div className="admin-card">
              <div className="admin-card-header">
                <h2 className="admin-card-title">
                  <span>⚙️</span>
                  <span>Playback Settings</span>
                </h2>
              </div>
              
              <div className="admin-card-content">
                <div className="admin-grid" style={{gridTemplateColumns: '1fr'}}>
                  <label className="admin-label">
                    <input
                      type="checkbox"
                      checked={settings.autoplay}
                      onChange={(e) => setSettings(prev => ({ ...prev, autoplay: e.target.checked }))}
                      className="admin-checkbox"
                    />
                    <span>Auto Play Video</span>
                  </label>
                  
                  <label className="admin-label">
                    <input
                      type="checkbox"
                      checked={settings.loop}
                      onChange={(e) => setSettings(prev => ({ ...prev, loop: e.target.checked }))}
                      className="admin-checkbox"
                    />
                    <span>Loop Single Video</span>
                  </label>
                  
                  <label className="admin-label">
                    <input
                      type="checkbox"
                      checked={settings.shuffle}
                      onChange={(e) => setSettings(prev => ({ ...prev, shuffle: e.target.checked }))}
                      className="admin-checkbox"
                    />
                    <span>Shuffle Playlist</span>
                  </label>
                </div>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  marginTop: '16px',
                  padding: '12px',
                  backgroundColor: '#d1fae5',
                  borderRadius: '6px',
                  border: '1px solid #10b981'
                }}>
                  <span style={{fontSize: '24px'}}>🔊</span>
                  <div>
                    <p style={{fontWeight: '500', color: '#065f46'}}>Audio Settings</p>
                    <p style={{fontSize: '14px', color: '#047857'}}>
                      Audio is ALWAYS enabled with full volume - WebOS Compatible
                    </p>
                  </div>
                </div>
                
                <button
                  onClick={handleSaveSettings}
                  className="admin-button admin-button-success"
                  style={{marginTop: '16px'}}
                >
                  <span>💾</span>
                  <span>Save Settings</span>
                </button>
              </div>
            </div>
          </div>

          {/* Video Management */}
          <div className="admin-card">
            <div className="admin-card-header">
              <h2 className="admin-card-title">
                <span>📁</span>
                <span>Video Management</span>
              </h2>
              
              <div>
                <input
                  type="file"
                  multiple
                  accept="video/*"
                  onChange={handleUpload}
                  style={{display: 'none'}}
                  id="upload"
                  disabled={uploading}
                />
                <label
                  htmlFor="upload"
                  className={`admin-button ${
                    uploading 
                      ? 'admin-button-disabled' 
                      : 'admin-button-success'
                  }`}
                  style={{cursor: uploading ? 'not-allowed' : 'pointer'}}
                >
                  <span>{uploading ? '📤' : '📁'}</span>
                  <span>{uploading ? 'Uploading...' : 'Upload Videos'}</span>
                </label>
              </div>
            </div>

            <div className="admin-card-content">
              <div className="video-list">
                {videos.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">📺</div>
                    <h3 className="empty-state-title">No videos uploaded</h3>
                    <p className="empty-state-description">Upload your first video to get started</p>
                  </div>
                ) : (
                  videos.map((video, index) => (
                    <div 
                      key={video.id} 
                      className={`video-item ${
                        index === currentPreviewIndex ? 'video-item-active' : ''
                      }`}
                    >
                      <div className="video-item-content">
                        <video 
                          src={video.path}
                          className="video-thumbnail"
                          muted
                          preload="metadata"
                        />
                        
                        <div className="video-info">
                          <h4 className="video-title">{video.title}</h4>
                          <p className="video-subtitle">{video.originalName}</p>
                          <div className="video-meta">
                            <span>📊 {formatFileSize(video.size)}</span>
                            <span>👁️ {video.playCount} views</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="video-actions">
                        <button
                          onClick={() => selectVideoForPreview(index)}
                          className={`video-action-button ${
                            index === currentPreviewIndex
                              ? 'video-action-preview-active'
                              : 'video-action-preview'
                          }`}
                          title="Preview video"
                        >
                          👁️
                        </button>
                        
                        <button
                          onClick={() => sendVideoToLobby(video, index)}
                          className="video-action-button video-action-send"
                          title="Send to lobby"
                        >
                          🖥️
                        </button>
                        
                        <button
                          onClick={() => handleDeleteVideo(video.id, video.title)}
                          className="video-action-button video-action-delete"
                          title="Delete video"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
