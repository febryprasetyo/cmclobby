import { useRef, useEffect, useCallback } from 'react';
import type { VideoControlState, SSEMessage } from '../types';
import { API_ENDPOINTS, VIDEO_CONFIG, SSE_EVENTS } from '../constants';

interface UseSSEOptions {
  onMessage?: (data: VideoControlState) => void;
  onCommand?: (command: string, state: VideoControlState) => void;
  onVideoChange?: (videoId: string, index: number) => void;
  enabled?: boolean;
}

export const useSSE = ({
  onMessage,
  onCommand,
  onVideoChange,
  enabled = true,
}: UseSSEOptions) => {
  const eventSourceRef = useRef<EventSource | null>(null);
  const lastCommandIdRef = useRef<number>(0);
  const reconnectAttemptsRef = useRef<number>(0);

  const connect = useCallback(() => {
    if (!enabled) return;

    try {
      console.log(`🔗 Connecting to SSE (attempt ${reconnectAttemptsRef.current + 1})`);
      
      const eventSource = new EventSource(API_ENDPOINTS.VIDEO_EVENTS);
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => {
        console.log('✅ SSE Connected');
        reconnectAttemptsRef.current = 0;
      };

      eventSource.onmessage = (event) => {
        try {
          if (!event.data?.trim()) return;

          const data: SSEMessage = JSON.parse(event.data);
          
          // Handle heartbeat
          if (data.type === SSE_EVENTS.HEARTBEAT) {
            return;
          }
          
          // Handle video control messages
          if (data.type === SSE_EVENTS.VIDEO_CONTROL || data.type === SSE_EVENTS.INIT) {
            const controlState = data.payload;
            
            if (!controlState) return;
            
            // Skip already processed commands
            if (controlState.commandId <= lastCommandIdRef.current) {
              return;
            }
            
            lastCommandIdRef.current = controlState.commandId;
            
            // Notify message handler
            onMessage?.(controlState);
            
            // Handle video change
            if (controlState.currentVideoId && controlState.currentIndex !== undefined) {
              onVideoChange?.(controlState.currentVideoId, controlState.currentIndex);
            }
            
            // Handle commands
            if (controlState.controlCommand) {
              onCommand?.(controlState.controlCommand, controlState);
            }
          }
        } catch (error) {
          console.error('SSE message parse error:', error);
        }
      };

      eventSource.onerror = (error) => {
        console.error('SSE Error:', error);
        
        if (eventSource.readyState === EventSource.CLOSED) {
          eventSource.close();
          
          // Reconnect with exponential backoff
          if (reconnectAttemptsRef.current < VIDEO_CONFIG.MAX_RECONNECT_ATTEMPTS) {
            const delay = VIDEO_CONFIG.RECONNECT_DELAY * Math.pow(2, reconnectAttemptsRef.current);
            console.log(`⏰ Reconnecting in ${delay}ms...`);
            
            setTimeout(() => {
              reconnectAttemptsRef.current++;
              connect();
            }, delay);
          } else {
            console.error('💀 Max reconnection attempts reached');
          }
        }
      };

    } catch (error) {
      console.error('SSE Connection failed:', error);
    }
  }, [enabled, onMessage, onCommand, onVideoChange]);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
      console.log('🔌 SSE Disconnected');
    }
  }, []);

  const isConnected = useCallback(() => {
    return eventSourceRef.current?.readyState === EventSource.OPEN;
  }, []);

  useEffect(() => {
    if (enabled) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [enabled, connect, disconnect]);

  return {
    connect,
    disconnect,
    isConnected,
  };
};
