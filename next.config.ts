import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['@react-pdf/renderer', 'nodemailer'],
  outputFileTracingIncludes: { '/api/quotations/[[...path]]': ['./public/quotation-assets/**/*'] },
};

export default nextConfig;
