import "server-only";

import { runAssistant } from "@/lib/ai/agent";
import { createAiClient, getAiConfig } from "@/lib/ai/client";
import { ASSISTANT_SYSTEM_PROMPT } from "@/lib/ai/prompt";
import { buildAssistantTools } from "@/lib/ai/tools";
import type { ToolEvent } from "@/lib/ai/types";
import { getAuthorizedSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/types/database";
import { assistantRequestSchema } from "@/lib/validation/assistant";
import { firstError, toFieldErrors } from "@/lib/validation/errors";

export type AssistantResponse =
  | { ok: true; reply: string; toolEvents: ToolEvent[] }
  | { ok: false; error: string };

/**
 * Atende uma mensagem do assistente. O modelo só age pelas ferramentas
 * autorizadas, que passam pelas mesmas regras de negócio da aplicação.
 */
export async function askAssistant(
  input: unknown,
): Promise<AssistantResponse> {
  const authorization = await getAuthorizedSession("ai.use");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = assistantRequestSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors) };
  }

  const config = getAiConfig();

  if (!config) {
    return {
      ok: false,
      error:
        "O assistente ainda não está configurado. Defina AI_API_KEY e AI_MODEL no servidor.",
    };
  }

  const supabase = await createClient();
  let systemPrompt = ASSISTANT_SYSTEM_PROMPT;

  if (parsed.data.context_version_id) {
    const { data: version } = await supabase
      .from("schedule_versions")
      .select("id, name, status")
      .eq("id", parsed.data.context_version_id)
      .maybeSingle();

    if (version) {
      systemPrompt += `\n\nContexto da tela: o usuário está na aba de montagem da versão "${version.name}" (id ${version.id}, situação ${version.status}). Quando ele falar em "esta versão" ou "a grade atual", use este id nas ferramentas.`;
    }
  }

  try {
    const turn = await runAssistant({
      systemPrompt,
      history: parsed.data.history,
      message: parsed.data.message,
      client: createAiClient(config),
      tools: buildAssistantTools(),
    });

    await recordAudit(supabase, {
      action: "assistant.used",
      entity: "assistant",
      details: {
        message: parsed.data.message.slice(0, 300),
        tools: turn.toolEvents.map((event) => ({
          name: event.name,
          ok: event.ok,
        })),
        versions: turn.toolEvents
          .map((event) => event.versionId)
          .filter((value): value is string => Boolean(value)),
      } satisfies Json,
    });

    return {
      ok: true,
      reply: turn.reply,
      toolEvents: turn.toolEvents,
    };
  } catch (error) {
    console.error("Erro no assistente de IA:", error);
    return {
      ok: false,
      error:
        "Não foi possível obter resposta do assistente. Verifique a configuração do provedor e tente novamente.",
    };
  }
}
