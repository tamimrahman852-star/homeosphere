const nextConfig = {
  async headers() {
    return [{ source: "/repertory/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
  },
};
export default nextConfig;
