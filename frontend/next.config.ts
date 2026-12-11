import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // As imagens de prévia (opengraph-image) leem as fontes de assets/fonts em
  // tempo de execução: garante que esses arquivos vão junto no deploy.
  outputFileTracingIncludes: {
    "/**": ["./assets/fonts/**"],
  },
};

export default nextConfig;
