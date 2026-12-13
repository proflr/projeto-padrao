"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  Bot,
  LoaderCircle,
  Send,
  Sparkles,
  User,
  Wrench,
} from "lucide-react";

import { askAssistantAction } from "@/app/(app)/assistant/actions";
import { Alert } from "@/components/ui/alert";
import type { ToolEvent } from "@/lib/ai/types";
import { cn } from "@/lib/utils";

type Message = {
  role: "user" | "assistant";
  content: string;
  toolEvents?: ToolEvent[];
};

const SUGGESTIONS = [
  "Quais são os conflitos atuais da escola?",
  "Monte os horários da escola.",
  "Resolva os conflitos da versão mais recente.",
  "Explique a carga horária da professora Luiza.",
];

export function AssistantChat({
  configured,
  contextVersion,
  suggestions = SUGGESTIONS,
  heightClassName = "h-[30rem]",
}: {
  configured: boolean;
  contextVersion?: { id: string; name: string };
  suggestions?: string[];
  heightClassName?: string;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = listRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, pending]);

  const send = (text: string) => {
    const message = text.trim();
    if (!message || pending || !configured) return;

    const history = messages.slice(-16).map((item) => ({
      role: item.role,
      content: item.content,
    }));

    setError(null);
    setMessages((current) => [
      ...current,
      { role: "user", content: message },
    ]);
    setInput("");

    startTransition(async () => {
      const response = await askAssistantAction({
        message,
        history,
        context_version_id: contextVersion?.id ?? null,
      });

      if (response.ok) {
        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            content: response.reply,
            toolEvents: response.toolEvents,
          },
        ]);
      } else {
        setError(response.error);
      }
    });
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div
        ref={listRef}
        className={cn(
          heightClassName,
          "space-y-4 overflow-y-auto px-4 py-5 sm:px-5",
        )}
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <Bot className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Assistente da Horaria
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Consulto dados reais, monto rascunhos, analiso conflitos e
                preparo simulações. A aprovação da grade continua com você.
              </p>
            </div>
            <div className="flex max-w-lg flex-wrap justify-center gap-1.5">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => send(suggestion)}
                  disabled={!configured}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={cn(
                "flex items-start gap-2.5",
                message.role === "user" && "flex-row-reverse",
              )}
            >
              <span
                className={cn(
                  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                  message.role === "user"
                    ? "bg-slate-100 text-slate-600"
                    : "bg-brand-50 text-brand-600",
                )}
              >
                {message.role === "user" ? (
                  <User className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                )}
              </span>
              <div
                className={cn(
                  "min-w-0 max-w-[85%] space-y-2",
                  message.role === "user" && "text-right",
                )}
              >
                <div
                  className={cn(
                    "inline-block whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-left text-sm leading-relaxed",
                    message.role === "user"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-50 text-slate-700 ring-1 ring-inset ring-slate-100",
                  )}
                >
                  {message.content}
                </div>

                {message.toolEvents && message.toolEvents.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {message.toolEvents.map((event, eventIndex) => (
                      <span
                        key={`${event.name}-${eventIndex}`}
                        className={cn(
                          "inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset",
                          event.ok
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-rose-50 text-rose-700 ring-rose-200",
                        )}
                      >
                        <Wrench className="h-2.5 w-2.5 shrink-0" aria-hidden />
                        <span className="truncate">
                          {event.name}: {event.summary}
                        </span>
                        {event.versionId ? (
                          <Link
                            href={`/schedule/${event.versionId}`}
                            className="underline underline-offset-2"
                          >
                            abrir
                          </Link>
                        ) : null}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ))
        )}

        {pending ? (
          <div className="flex items-center gap-2.5 text-xs text-slate-400">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden />
            </span>
            Analisando dados e ferramentas…
          </div>
        ) : null}
      </div>

      <div className="border-t border-slate-100 p-3 sm:p-4">
        {contextVersion ? (
          <p className="mb-2 flex items-center gap-1.5 text-[10px] text-slate-400">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-500">
              Contexto
            </span>
            {contextVersion.name}
          </p>
        ) : null}

        {error ? (
          <div className="mb-3">
            <Alert tone="danger">{error}</Alert>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            send(input);
          }}
          className="flex items-end gap-2"
        >
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send(input);
              }
            }}
            rows={2}
            maxLength={4000}
            disabled={!configured}
            placeholder={
              configured
                ? "Peça algo: montar horários, analisar conflitos, mover uma aula…"
                : "Assistente aguardando configuração do provedor de IA."
            }
            className="min-h-10 w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
          />
          <button
            type="submit"
            disabled={!configured || pending || input.trim() === ""}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-brand-300"
          >
            {pending ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Send className="h-4 w-4" aria-hidden />
            )}
            Enviar
          </button>
        </form>

        <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
          O assistente executa ações pelas ferramentas autorizadas e registra o
          uso na auditoria. Ele nunca aprova a grade oficial.
        </p>
      </div>
    </div>
  );
}
