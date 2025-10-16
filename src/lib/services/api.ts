/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Video, Settings, ApiResponse, VideoUploadResult } from '../types';

class ApiService {
  private async request<T>(
    url: string, 
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      console.log(`🌐 API Request: ${options.method || 'GET'} ${url}`);
      
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      console.log(`📡 API Response: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('📊 API Data received:', { success: data.success, dataLength: data.data?.length });
      
      return data;
    } catch (error) {
      console.error(`❌ API Error (${url}):`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  // Video operations
  async getVideos(): Promise<ApiResponse<Video[]>> {
    return this.request<Video[]>('/api/videos');
  }

  async deleteVideo(videoId: string): Promise<ApiResponse> {
    return this.request(`/api/videos?id=${videoId}`, {
      method: 'DELETE',
    });
  }

  async uploadVideos(files: File[]): Promise<ApiResponse<VideoUploadResult>> {
    console.log(`📤 Uploading ${files.length} files...`);
    
    // Log file details
    files.forEach((file, index) => {
      console.log(`📁 File ${index + 1}: ${file.name} (${file.type}, ${(file.size / 1024 / 1024).toFixed(1)}MB)`);
    });

    const formData = new FormData();
    files.forEach(file => {
      if (file.type.startsWith('video/')) {
        formData.append('videos', file);
      } else {
        console.warn(`⚠️ Skipping non-video file: ${file.name}`);
      }
    });

    try {
      console.log('🚀 Sending upload request...');
      
      const response = await fetch('/api/videos/upload', {
        method: 'POST',
        body: formData,
      });

      console.log(`📡 Upload response: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Upload failed:', errorText);
        throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ Upload result:', result);
      
      return result;
    } catch (error) {
      console.error('❌ Upload error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Upload failed',
      };
    }
  }

  // Settings operations
  async getSettings(): Promise<ApiResponse<Settings>> {
    return this.request<Settings>('/api/settings');
  }

  async saveSettings(settings: Settings): Promise<ApiResponse<Settings>> {
    return this.request<Settings>('/api/settings', {
      method: 'POST',
      body: JSON.stringify(settings),
    });
  }

  // Video events
  async broadcastVideoState(state: any): Promise<ApiResponse> {
    return this.request('/api/video-events', {
      method: 'POST',
      body: JSON.stringify(state),
    });
  }
}

export const apiService = new ApiService();
