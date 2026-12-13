import { redirect } from "next/navigation";
import { Bot, ShieldCheck } from "lucide-react";

import { AssistantChat } from "@/app/(app)/assistant/assistant-chat";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { isAiConfigured } from "@/lib/ai/client";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = {
  title: "Assistente de IA",
};

export default async function AssistantPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "ai.use")) {
    return <AccessDenied />;
  }

  const configured = isAiConfigured();

  return (
    <>
      <PageHeader
        title="Assistente de IA"
        description="Converse em português: consulte dados reais, monte rascunhos de horário, analise conflitos e prepare simulações."
        badge={
          <Badge variant={configured ? "success" : "warning"}>
            {configured ? "Configurado" : "Aguardando configuração"}
          </Badge>
        }
      />

      {!configured ? (
        <Alert tone="warning" title="Assistente aguardando configuração">
          Defina <code>AI_API_KEY</code>, <code>AI_MODEL</code> e, se
          necessário, <code>AI_BASE_URL</code> em{" "}
          <code>apps/web/.env.local</code> e reinicie o servidor. A chave fica
          somente no servidor e nunca vai ao navegador.
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-4">
        <div className="lg:col-span-3">
          <AssistantChat configured={configured} />
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden />
              Limites do assistente
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-500">
              <li>• Só age pelas ferramentas autorizadas do backend.</li>
              <li>• Nunca inventa cadastros: consulta os dados reais.</li>
              <li>• Cria rascunhos e simulações, nunca aprova a grade.</li>
              <li>• Toda operação fica registrada na auditoria.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Bot className="h-3.5 w-3.5 text-brand-500" aria-hidden />
              O que ele pode fazer
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-500">
              <li>• Resumir cadastros e cargas.</li>
              <li>• Listar conflitos com sugestões.</li>
              <li>• Montar horários (rascunho).</li>
              <li>• Criar simulações e mover atividades.</li>
              <li>• Otimizar um rascunho com conflitos.</li>
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
