/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    // The result page was folded into the order page: old links still land somewhere
    return [{ source: "/result", destination: "/order", permanent: false }];
  },
};

export default nextConfig;
