/** @type {import('next').NextConfig} */
const nextConfig = {
  // The agents read these at runtime, so they must be in the deployed bundle.
  outputFileTracingIncludes: {
    "/api/agents/[step]": ["./sample-files/**/*"],
  },
};

export default nextConfig;
