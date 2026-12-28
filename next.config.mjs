/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    // The result page was folded into the order page: old links still land somewhere
    return [
      { source: "/result", destination: "/order", permanent: false },
      // Her plan lived at /protocol/<token> until December 2026: every link already emailed keeps working
      { source: "/protocol/:token", destination: "/plan/:token", permanent: false },
    ];
  },
};

export default nextConfig;
