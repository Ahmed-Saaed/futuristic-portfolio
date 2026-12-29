import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Default to standard `.next` so Vercel deployments always find `/vercel/path0/.next`
  distDir: process.env.NEXT_BUILD_DIR || '.next',
  reactStrictMode: true,
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 95],
    // Contentful serves every image and video asset from ctfassets.net
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.ctfassets.net',
      },
      {
        protocol: 'https',
        hostname: 'videos.ctfassets.net',
      },
    ],
  },
};

export default nextConfig;
