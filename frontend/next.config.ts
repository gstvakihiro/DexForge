import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
