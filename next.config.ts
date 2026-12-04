import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Los comprobantes pesan hasta 5 MB (validado en el servidor).
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
