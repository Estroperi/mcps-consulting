/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
  experimental: {
    optimizePackageImports: ["framer-motion"],
    /**
     * Keep the document parsers out of the bundler.
     *
     * pdf-parse pulls in pdfjs-dist, which loads its worker and its
     * standard font data by path at runtime. Webpack bundles the entry
     * point but not those side files, so on Vercel the import resolves
     * and then fails the moment it's used — locally it works, because
     * node_modules is right there. That asymmetry is what makes it worth
     * a comment: "works on my machine" here is the expected behaviour of
     * the bug, not evidence against it.
     *
     * Listing them external ships the real packages into the function
     * instead of a rewritten copy.
     */
    serverComponentsExternalPackages: ["unpdf", "mammoth"],
    /** The e-certificate PDF reads its font files at runtime; ship them with that route. */
    outputFileTracingIncludes: {
      "/api/learning/certificate/[id]": ["./lib/learning/cert-fonts/**", "./public/mcps-logo.png"],
    },
  },
};

export default nextConfig;
