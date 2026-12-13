import "server-only";

import type {
  ChatMessage,
  ModelClient,
  ModelReply,
  ToolCall,
  ToolDefinition,
} from "@/lib/ai/types";
import { toWireMessage } from "@/lib/ai/wire";

export interface AiConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

/**
 * Configuração do provedor de IA, compatível com a API de Chat Completions no
 * formato OpenAI. A chave fica só no servidor.
 */
export function getAiConfig(): AiConfig | null {
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();

  if (!apiKey || !model) return null;

  return {
    apiKey,
    model,
    baseUrl: (process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
      /\/$/,
      "",
    ),
  };
}

export function isAiConfigured(): boolean {
  return getAiConfig() !== null;
}

function parseReply(payload: unknown): ModelReply {
  const message = (
    payload as {
      choices?: {
        message?: {
          content?: unknown;
          tool_calls?: {
            id?: unknown;
            extra_content?: unknown;
            function?: { name?: unknown; arguments?: unknown };
          }[];
        };
      }[];
    }
  )?.choices?.[0]?.message;

  const toolCalls: ToolCall[] = Array.isArray(message?.tool_calls)
    ? message.tool_calls
        .filter((call) => call?.function?.name)
        .map((call, index) => ({
          id:
            typeof call.id === "string" && call.id
              ? call.id
              : `call_${index}`,
          name: String(call.function?.name),
          arguments:
            typeof call.function?.arguments === "string"
              ? call.function.arguments
              : JSON.stringify(call.function?.arguments ?? {}),
          // O Gemini devolve o thought_signature em extra_content e exige que
          // ele volte na próxima mensagem da conversa.
          ...(call.extra_content === undefined
            ? {}
            : { extraContent: call.extra_content }),
        }))
    : [];

  return {
    content:
      typeof message?.content === "string" ? message.content : null,
    toolCalls,
  };
}

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function createAiClient(config: AiConfig): ModelClient {
  return {
    async complete({
      messages,
      tools,
    }: {
      messages: ChatMessage[];
      tools: ToolDefinition[];
    }): Promise<ModelReply> {
      const body = JSON.stringify({
        model: config.model,
        messages: messages.map(toWireMessage),
        temperature: 0.2,
        ...(tools.length > 0
          ? {
              tools: tools.map((tool) => ({
                type: "function",
                function: {
                  name: tool.name,
                  description: tool.description,
                  parameters: tool.parameters,
                },
              })),
              tool_choice: "auto",
            }
          : {}),
      });

      const maxAttempts = 3;
      let lastStatus = 0;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 120_000);

        try {
          const response = await fetch(`${config.baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              authorization: `Bearer ${config.apiKey}`,
            },
            body,
            signal: controller.signal,
            cache: "no-store",
          });

          if (response.ok) {
            return parseReply(await response.json());
          }

          lastStatus = response.status;
          const text = await response.text();
          console.error(
            "Provedor de IA respondeu com erro:",
            response.status,
            text.slice(0, 300),
          );

          // 429/503 costumam ser instabilidade momentânea do provedor.
          if (
            attempt < maxAttempts &&
            [429, 500, 502, 503, 504].includes(response.status)
          ) {
            await wait(attempt * 1500);
            continue;
          }

          throw new Error(
            `O provedor de IA respondeu com status ${response.status}.`,
          );
        } catch (error) {
          const isAbort =
            error instanceof Error && error.name === "AbortError";
          const isFinalStatus =
            error instanceof Error && /status \d+/.test(error.message);

          if (attempt < maxAttempts && !isAbort && !isFinalStatus) {
            await wait(attempt * 1500);
            continue;
          }

          throw error;
        } finally {
          clearTimeout(timeout);
        }
      }

      throw new Error(
        `O provedor de IA não respondeu após ${maxAttempts} tentativas (último status ${lastStatus}).`,
      );
    },
  };
}
