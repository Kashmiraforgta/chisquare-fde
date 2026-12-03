import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // API routes are on the same Vercel deployment at /api/*
  // No rewrites needed — same origin in production.
  // For local dev, start backend separately on :8000 and set
  // NEXT_PUBLIC_API_URL=http://localhost:8000 in frontend/.env.local
};

export default nextConfig;
