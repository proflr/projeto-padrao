export type ChatRole = "system" | "user" | "assistant" | "tool";

export interface ToolCall {
  id: string;
  name: string;
  /** Argumentos em JSON, como vieram do modelo. */
  arguments: string;
  /**
   * Campos específicos do provedor que precisam voltar na conversa.
   * O Gemini, por exemplo, exige o `thought_signature` do tool call.
   */
  extraContent?: unknown;
}

export interface ChatMessage {
  role: ChatRole;
  content: string | null;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  name?: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ModelReply {
  content: string | null;
  toolCalls: ToolCall[];
}

export interface ModelClient {
  complete(input: {
    messages: ChatMessage[];
    tools: ToolDefinition[];
  }): Promise<ModelReply>;
}

export type ToolResult =
  | {
      ok: true;
      summary: string;
      data: unknown;
      versionId?: string;
    }
  | { ok: false; error: string };

export interface AgentTool {
  definition: ToolDefinition;
  execute: (input: unknown) => Promise<ToolResult>;
}

export interface ToolEvent {
  name: string;
  ok: boolean;
  summary: string;
  versionId?: string;
}

export interface AssistantTurn {
  reply: string;
  toolEvents: ToolEvent[];
}
