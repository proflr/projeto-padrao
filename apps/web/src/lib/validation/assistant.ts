import { z } from "zod";

export const assistantRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Escreva uma mensagem.")
    .max(4000, "A mensagem deve ter no máximo 4000 caracteres."),
  context_version_id: z
    .union([z.uuid("Versão inválida."), z.null()])
    .optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"], {
          message: "Histórico inválido.",
        }),
        content: z.string().max(8000, "Mensagem do histórico muito longa."),
      }),
    )
    .max(20, "O histórico desta conversa ficou longo demais.")
    .default([]),
});

export type AssistantRequestInput = z.infer<typeof assistantRequestSchema>;
