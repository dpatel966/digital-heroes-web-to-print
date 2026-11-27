import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // images.unoptimized was set for local/static export.
  // On Vercel, Image Optimization is available natively — keep it enabled.
  // If you need static export (output: 'export'), re-add: images: { unoptimized: true }
  images: {},
};

export default nextConfig;
