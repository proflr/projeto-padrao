import type {
  AgentTool,
  AssistantTurn,
  ChatMessage,
  ModelClient,
  ToolEvent,
  ToolResult,
} from "@/lib/ai/types";

export interface HistoryMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Executa o ciclo do agente: o modelo pede ferramentas, o servidor as executa
 * e o resultado volta ao modelo até ele produzir a resposta final.
 *
 * O modelo nunca altera o banco diretamente: só as ferramentas registradas
 * podem fazê-lo, e elas passam pelas mesmas regras de negócio da aplicação.
 */
export async function runAssistant({
  systemPrompt,
  history,
  message,
  client,
  tools,
  maxSteps = 6,
}: {
  systemPrompt: string;
  history: HistoryMessage[];
  message: string;
  client: ModelClient;
  tools: Record<string, AgentTool>;
  maxSteps?: number;
}): Promise<AssistantTurn> {
  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...history.map((item) => ({
      role: item.role,
      content: item.content,
    })),
    { role: "user", content: message },
  ];

  const toolEvents: ToolEvent[] = [];
  const definitions = Object.values(tools).map((tool) => tool.definition);

  for (let step = 0; step < maxSteps; step += 1) {
    const reply = await client.complete({ messages, tools: definitions });

    messages.push({
      role: "assistant",
      content: reply.content,
      toolCalls: reply.toolCalls,
    });

    if (reply.toolCalls.length === 0) {
      return {
        reply:
          reply.content?.trim() ||
          "Não consegui formular uma resposta. Pode detalhar o pedido?",
        toolEvents,
      };
    }

    for (const call of reply.toolCalls) {
      const tool = tools[call.name];
      let result: ToolResult;

      if (!tool) {
        result = {
          ok: false,
          error: `Ferramenta desconhecida: ${call.name}.`,
        };
      } else {
        try {
          const input = call.arguments?.trim()
            ? JSON.parse(call.arguments)
            : {};
          result = await tool.execute(input);
        } catch (error) {
          result = {
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : "Falha ao executar a ferramenta.",
          };
        }
      }

      toolEvents.push({
        name: call.name,
        ok: result.ok,
        summary: result.ok ? result.summary : result.error,
        versionId: result.ok ? result.versionId : undefined,
      });

      messages.push({
        role: "tool",
        toolCallId: call.id,
        name: call.name,
        content: JSON.stringify(result),
      });
    }
  }

  return {
    reply:
      "Atingi o limite de passos desta conversa. Tente um pedido mais específico.",
    toolEvents,
  };
}
