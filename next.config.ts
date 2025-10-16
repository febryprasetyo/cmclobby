/** @type {import('next').NextConfig} */
const nextConfig = {
  // WebOS compatibility
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client'],
  },
  
  // Video serving optimization untuk WebOS
  async headers() {
    return [
      {
        source: '/uploads/videos/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
          {
            key: 'Access-Control-Allow-Methods', 
            value: 'GET, HEAD, OPTIONS',
          },
          {
            key: 'Accept-Ranges',
            value: 'bytes',
          },
          {
            key: 'Content-Type',
            value: 'video/mp4',
          },
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
          // WebOS specific headers
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      {
        source: '/api/video-events',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Connection',
            value: 'keep-alive',
          },
          {
            key: 'Content-Type',
            value: 'text/event-stream',
          },
        ],
      },
    ];
  },
  
  // WebOS specific rewrites
  async rewrites() {
    return [
      {
        source: '/webos/:path*',
        destination: '/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
