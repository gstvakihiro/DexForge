import type { NextConfig } from "next";

// Endereço do backend que o Next.js usa pra repassar as chamadas /api/...
// - API_INTERNAL_URL: quando o Next roda num lugar onde o backend tem outro
//   endereço (no Docker local, "http://backend:8000")
// - NEXT_PUBLIC_API_URL: o endereço público do backend (Railway, em produção)
const BACKEND_URL = (
  process.env.API_INTERNAL_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000"
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  // O site fala com o backend pelo próprio domínio (/api/...), e o Next repassa.
  // Assim os cookies da sessão são "do site" (não de terceiros) e não há CORS.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/:path*` }];
  },
  // As imagens de prévia (opengraph-image) leem as fontes de assets/fonts em
  // tempo de execução: garante que esses arquivos vão junto no deploy.
  outputFileTracingIncludes: {
    "/**": ["./assets/fonts/**"],
  },
  // Robôs que recebem título/imagem de prévia direto no <head> (sem streaming).
  // É a lista padrão do Next.js + o robô do Telegram, que não vem incluído.
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|TelegramBot/i,
};

export default nextConfig;
