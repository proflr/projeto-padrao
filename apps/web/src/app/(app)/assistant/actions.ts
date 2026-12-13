"use server";

import {
  askAssistant,
  type AssistantResponse,
} from "@/lib/services/assistant";

export async function askAssistantAction(
  input: unknown,
): Promise<AssistantResponse> {
  return askAssistant(input);
}
