import type { NextConfig } from "next";

const backendOrigin =
  process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8787";
const audioServiceOrigin =
  process.env.AUDIO_SERVICE_URL || "http://127.0.0.1:8788";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/tts",
        destination: `${audioServiceOrigin}/api/v1/tts`,
      },
      {
        source: "/api/v1/tts/:path*",
        destination: `${audioServiceOrigin}/api/v1/tts/:path*`,
      },
      {
        source: "/api/v1/:path*",
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
