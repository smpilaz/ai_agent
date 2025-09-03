import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  images: {
    domains: ['localhost'],
    unoptimized: true
  }
};

export default nextConfig;
