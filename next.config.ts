import type { NextConfig } from "next";

// Platforma to'liq login orqali ishlaydi va har sahifa jonli ma'lumot ko'rsatadi,
// shuning uchun Cache Components (oldindan render qilish) o'chirilgan.
const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Excel import fayllari uchun
      bodySizeLimit: "5mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
