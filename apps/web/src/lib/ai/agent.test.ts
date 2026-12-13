import { describe, expect, it } from "vitest";

import { runAssistant } from "@/lib/ai/agent";
import type {
  AgentTool,
  ChatMessage,
  ModelClient,
  ModelReply,
} from "@/lib/ai/types";

function fakeClient(replies: ModelReply[]) {
  const seen: ChatMessage[][] = [];
  let index = 0;

  const client: ModelClient = {
    async complete({ messages }) {
      seen.push(messages.map((message) => ({ ...message })));
      const reply = replies[Math.min(index, replies.length - 1)];
      index += 1;
      return reply;
    },
  };

  return { client, seen };
}

const echoTool: AgentTool = {
  definition: {
    name: "echo",
    description: "Devolve o texto",
    parameters: {
      type: "object",
      properties: { text: { type: "string" } },
    },
  },
  execute: async (input) => {
    const value = input as { text?: string };
    return { ok: true, summary: `eco: ${value.text ?? ""}`, data: input };
  },
};

function toolCall(id: string, name: string, args: string) {
  return { id, name, arguments: args };
}

describe("ciclo do agente", () => {
  it("devolve a resposta final quando o modelo não pede ferramentas", async () => {
    const { client } = fakeClient([{ content: "Olá!", toolCalls: [] }]);

    const turn = await runAssistant({
      systemPrompt: "sistema",
      history: [],
      message: "oi",
      client,
      tools: {},
    });

    expect(turn.reply).toBe("Olá!");
    expect(turn.toolEvents).toEqual([]);
  });

  it("executa a ferramenta e realimenta o modelo", async () => {
    const { client, seen } = fakeClient([
      { content: null, toolCalls: [toolCall("1", "echo", '{"text":"oi"}')] },
      { content: "Pronto, ecoei.", toolCalls: [] },
    ]);

    const turn = await runAssistant({
      systemPrompt: "sistema",
      history: [{ role: "user", content: "anterior" }],
      message: "ecoar oi",
      client,
      tools: { echo: echoTool },
    });

    expect(turn.reply).toBe("Pronto, ecoei.");
    expect(turn.toolEvents).toEqual([
      { name: "echo", ok: true, summary: "eco: oi", versionId: undefined },
    ]);
    expect(seen[0]).toMatchObject([
      { role: "system", content: "sistema" },
      { role: "user", content: "anterior" },
      { role: "user", content: "ecoar oi" },
    ]);
    expect(seen[1].at(-1)).toMatchObject({
      role: "tool",
      toolCallId: "1",
      name: "echo",
    });
  });

  it("informa ferramenta desconhecida sem quebrar a conversa", async () => {
    const { client } = fakeClient([
      { content: null, toolCalls: [toolCall("1", "inventada", "{}")] },
      { content: "Não consegui.", toolCalls: [] },
    ]);

    const turn = await runAssistant({
      systemPrompt: "sistema",
      history: [],
      message: "faça",
      client,
      tools: {},
    });

    expect(turn.toolEvents[0]).toMatchObject({
      name: "inventada",
      ok: false,
    });
    expect(turn.reply).toBe("Não consegui.");
  });

  it("captura erro da ferramenta e devolve ao modelo", async () => {
    const failing: AgentTool = {
      ...echoTool,
      execute: async () => {
        throw new Error("banco indisponível");
      },
    };
    const { client } = fakeClient([
      { content: null, toolCalls: [toolCall("1", "echo", "{}")] },
      { content: "Deu erro.", toolCalls: [] },
    ]);

    const turn = await runAssistant({
      systemPrompt: "sistema",
      history: [],
      message: "tente",
      client,
      tools: { echo: failing },
    });

    expect(turn.toolEvents[0]).toMatchObject({
      ok: false,
      summary: "banco indisponível",
    });
  });

  it("para no limite de passos", async () => {
    const loop = { content: null, toolCalls: [toolCall("1", "echo", "{}")] };
    const { client } = fakeClient([loop]);

    const turn = await runAssistant({
      systemPrompt: "sistema",
      history: [],
      message: "loop",
      client,
      tools: { echo: echoTool },
      maxSteps: 3,
    });

    expect(turn.toolEvents).toHaveLength(3);
    expect(turn.reply).toMatch(/limite de passos/);
  });
});
