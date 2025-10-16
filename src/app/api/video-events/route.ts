import { NextRequest } from 'next/server';

const clients = new Set<ReadableStreamDefaultController>();

let globalVideoState = {
  currentVideoId: null as string | null,
  currentIndex: 0,
  isPlaying: false,
  isPaused: false,
  controlCommand: null as 'play' | 'pause' | 'stop' | null,
  lastUpdate: Date.now(),
  commandId: 0,
  currentTime: 0,
  duration: 0,
  progress: 0,
};

export async function GET(request: NextRequest) {
  const stream = new ReadableStream({
    start(controller) {
      clients.add(controller);
      
      const data = `data: ${JSON.stringify({
        type: 'init',
        payload: globalVideoState,
        timestamp: Date.now()
      })}\n\n`;
      
      try {
        controller.enqueue(new TextEncoder().encode(data));
      } catch (error) {
        console.error('SSE initial send error:', error);
        clients.delete(controller);
      }

      const cleanup = () => {
        clients.delete(controller);
        try {
          controller.close();
        } catch (error) {
          console.error('SSE cleanup error:', error);
        }
      };

      request.signal.addEventListener('abort', cleanup);
      
      // Heartbeat every 30 seconds
      const heartbeat = setInterval(() => {
        try {
          const heartbeatData = `data: ${JSON.stringify({
            type: 'heartbeat',
            timestamp: Date.now()
          })}\n\n`;
          
          controller.enqueue(new TextEncoder().encode(heartbeatData));
        } catch (error) {
          clearInterval(heartbeat);
          cleanup();
        }
      }, 30000);

      request.signal.addEventListener('abort', () => {
        clearInterval(heartbeat);
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const eventData = await request.json();
    
    globalVideoState.commandId += 1;
    
    // Update state dengan data yang diterima
    globalVideoState = {
      ...globalVideoState,
      ...eventData,
      lastUpdate: Date.now(),
      commandId: globalVideoState.commandId,
    };

    if (eventData.controlCommand) {
      globalVideoState.controlCommand = eventData.controlCommand;
    } else if (eventData.isPlaying !== undefined) {
      globalVideoState.controlCommand = eventData.isPlaying ? 'play' : 'pause';
    }

    const message = `data: ${JSON.stringify({
      type: 'video-control',
      payload: globalVideoState,
      timestamp: Date.now()
    })}\n\n`;

    const encoder = new TextEncoder();
    const encodedMessage = encoder.encode(message);

    console.log('Broadcasting to', clients.size, 'clients:', {
      command: globalVideoState.controlCommand,
      videoId: globalVideoState.currentVideoId,
      progress: globalVideoState.progress
    });

    const failedClients = new Set<ReadableStreamDefaultController>();
    
    clients.forEach(client => {
      try {
        client.enqueue(encodedMessage);
      } catch (error) {
        failedClients.add(client);
      }
    });

    failedClients.forEach(client => {
      clients.delete(client);
      try {
        client.close();
      } catch (error) {
        console.error('Failed client cleanup error:', error);
      }
    });

    const successfulClients = clients.size;

    return new Response(JSON.stringify({ 
      success: true, 
      clients: successfulClients,
      failedClients: failedClients.size,
      state: globalVideoState 
    }), {
      headers: { 
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error) {
    console.error('SSE POST error:', error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: typeof error === 'object' && error !== null && 'message' in error ? (error as { message: string }).message : 'Unknown error',
      timestamp: Date.now()
    }), {
      status: 500,
      headers: { 
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
