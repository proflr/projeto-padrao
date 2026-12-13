import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A aplicação é autenticada e orientada a dados em tempo real; o cache de
  // componentes é desativado para evitar conteúdo dinâmico servido do cache.
  cacheComponents: false,
  // PDFKit lê os arquivos de fonte do próprio pacote em tempo de execução;
  // mantê-los fora do bundle evita quebrar a geração de PDF no servidor.
  serverExternalPackages: ["pdfkit", "exceljs"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
