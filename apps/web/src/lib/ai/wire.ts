import type { ChatMessage } from "@/lib/ai/types";

export interface WireToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
  extra_content?: unknown;
}

export interface WireMessage {
  role: string;
  content: string | null;
  tool_calls?: WireToolCall[];
  tool_call_id?: string;
  name?: string;
}

/**
 * Converte a mensagem interna para o formato OpenAI de Chat Completions.
 *
 * Dados extras devolvidos pelo provedor (ex.: `thought_signature` do Gemini)
 * são preservados no tool call; sem eles o provedor recusa a continuação.
 */
export function toWireMessage(message: ChatMessage): WireMessage {
  if (message.role === "tool") {
    return {
      role: "tool",
      content: message.content ?? "",
      tool_call_id: message.toolCallId,
      name: message.name,
    };
  }

  if (message.role === "assistant") {
    return {
      role: "assistant",
      // O Gemini devolve string vazia nas mensagens de tool call; manter o
      // mesmo formato evita recusas do provedor.
      content: message.content ?? "",
      tool_calls: message.toolCalls?.map((call) => ({
        id: call.id,
        type: "function" as const,
        function: { name: call.name, arguments: call.arguments },
        ...(call.extraContent === undefined
          ? {}
          : { extra_content: call.extraContent }),
      })),
    };
  }

  return { role: message.role, content: message.content ?? "" };
}
