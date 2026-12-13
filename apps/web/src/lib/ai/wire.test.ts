import { describe, expect, it } from "vitest";

import { toWireMessage } from "@/lib/ai/wire";

describe("formato enviado ao provedor", () => {
  it("preserva o thought_signature do tool call do Gemini", () => {
    const wire = toWireMessage({
      role: "assistant",
      content: null,
      toolCalls: [
        {
          id: "call_1",
          name: "consultar_escola",
          arguments: "{}",
          extraContent: { google: { thought_signature: "assinatura" } },
        },
      ],
    });

    expect(wire.tool_calls?.[0]).toMatchObject({
      id: "call_1",
      type: "function",
      function: { name: "consultar_escola", arguments: "{}" },
      extra_content: { google: { thought_signature: "assinatura" } },
    });
  });

  it("não envia extra_content quando o provedor não devolveu nada", () => {
    const wire = toWireMessage({
      role: "assistant",
      content: null,
      toolCalls: [{ id: "call_1", name: "x", arguments: "{}" }],
    });

    expect(wire.tool_calls?.[0]).not.toHaveProperty("extra_content");
  });

  it("devolve o resultado da ferramenta com o id da chamada", () => {
    expect(
      toWireMessage({
        role: "tool",
        content: '{"ok":true}',
        toolCallId: "call_1",
        name: "consultar_escola",
      }),
    ).toEqual({
      role: "tool",
      content: '{"ok":true}',
      tool_call_id: "call_1",
      name: "consultar_escola",
    });
  });
});
