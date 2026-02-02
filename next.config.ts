import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Externalize node-routeros since it's a Node.js-only package
  serverExternalPackages: ['node-routeros', 'source-map-support'],
};

export default nextConfig;
