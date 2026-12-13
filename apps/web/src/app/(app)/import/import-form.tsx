"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  TriangleAlert,
  Upload,
  XCircle,
} from "lucide-react";

import { importDataAction } from "@/app/(app)/import/actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  ImportApplyResult,
  ImportPlan,
} from "@/lib/import/types";
import { cn } from "@/lib/utils";

const ENTITY_LABELS: Record<string, string> = {
  discipline: "Disciplina",
  teacher: "Professor",
  class: "Turma",
  environment: "Ambiente",
};

const ACTION_LABELS: Record<string, string> = {
  create: "Criar",
  update: "Atualizar",
};

export function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [result, setResult] = useState<ImportApplyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (confirm: boolean) => {
    if (!file || pending) return;

    const formData = new FormData();
    formData.set("file", file);
    if (confirm) formData.set("confirm", "1");

    setError(null);

    startTransition(async () => {
      const response = await importDataAction(formData);

      if (!response.ok) {
        setError(response.error);
        return;
      }

      if (response.mode === "preview") {
        setPlan(response.plan);
        setResult(null);
      } else {
        setPlan(null);
        setResult(response.result);
      }
    });
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Arquivo de importação</CardTitle>
          <CardDescription>
            Planilha .xlsx com as abas Disciplinas, Professores, Turmas, Grade
            das turmas e Ambientes. Nada é gravado antes da confirmação.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".xlsx"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setPlan(null);
                setResult(null);
                setError(null);
              }}
              className="block w-full max-w-md text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
            />
            <a
              href="/api/import-template"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              Baixar modelo
            </a>
          </div>

          {error ? <Alert tone="danger">{error}</Alert> : null}

          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-400">
              {file ? `Selecionado: ${file.name}` : "Nenhum arquivo selecionado."}
            </p>
            <Button
              type="button"
              onClick={() => run(false)}
              disabled={!file || pending}
            >
              {pending ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Upload className="h-4 w-4" aria-hidden />
              )}
              Validar arquivo
            </Button>
          </div>
        </CardContent>
      </Card>

      {plan ? (
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Relatório de validação</CardTitle>
              <CardDescription>
                Confira o que será criado ou atualizado antes de confirmar.
              </CardDescription>
            </div>
            <FileSpreadsheet
              className="h-5 w-5 shrink-0 text-slate-300"
              aria-hidden
            />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="success">
                {plan.summary.create} criar
              </Badge>
              <Badge variant="info">
                {plan.summary.update} atualizar
              </Badge>
              <Badge variant={plan.summary.errors > 0 ? "danger" : "neutral"}>
                {plan.summary.errors} erro(s)
              </Badge>
              <Badge
                variant={plan.summary.warnings > 0 ? "warning" : "neutral"}
              >
                {plan.summary.warnings} aviso(s)
              </Badge>
            </div>

            {plan.issues.length > 0 ? (
              <ul className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-100 p-2">
                {plan.issues.map((issue, index) => (
                  <li
                    key={`${issue.sheet}-${issue.row}-${index}`}
                    className="flex items-start gap-2 rounded-md px-2 py-1 text-xs"
                  >
                    {issue.severity === "error" ? (
                      <XCircle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500"
                        aria-hidden
                      />
                    ) : (
                      <TriangleAlert
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500"
                        aria-hidden
                      />
                    )}
                    <span
                      className={cn(
                        issue.severity === "error"
                          ? "text-rose-700"
                          : "text-amber-700",
                      )}
                    >
                      <span className="font-medium">
                        {issue.sheet}
                        {issue.row > 0 ? `, linha ${issue.row}` : ""}:
                      </span>{" "}
                      {issue.message}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Alert tone="success" title="Nenhum problema encontrado">
                O arquivo está pronto para importar.
              </Alert>
            )}

            <div className="max-h-72 overflow-auto rounded-lg border border-slate-100">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">Tipo</th>
                    <th className="px-3 py-2 font-medium">Registro</th>
                    <th className="px-3 py-2 font-medium">Ação</th>
                    <th className="px-3 py-2 font-medium">Aba / linha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {plan.records.map((record) => (
                    <tr key={`${record.entity}-${record.row}-${record.key}`}>
                      <td className="px-3 py-1.5 text-slate-500">
                        {ENTITY_LABELS[record.entity] ?? record.entity}
                      </td>
                      <td className="px-3 py-1.5 font-medium text-slate-700">
                        {record.key}
                      </td>
                      <td className="px-3 py-1.5">
                        <Badge
                          variant={
                            record.action === "create" ? "success" : "info"
                          }
                        >
                          {ACTION_LABELS[record.action] ?? record.action}
                        </Badge>
                      </td>
                      <td className="px-3 py-1.5 text-slate-400">
                        {record.sheet}, linha {record.row}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end">
              <Button
                type="button"
                onClick={() => run(true)}
                disabled={
                  pending ||
                  plan.summary.errors > 0 ||
                  plan.records.length === 0
                }
              >
                {pending ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                )}
                Confirmar importação
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {result ? (
        <Card>
          <CardHeader>
            <CardTitle>Resultado da importação</CardTitle>
            <CardDescription>
              {result.summary.succeeded} registro(s) gravado(s),{" "}
              {result.summary.failed} com falha.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {result.summary.failed === 0 ? (
              <Alert tone="success" title="Importação concluída">
                Os cadastros foram atualizados. Revise as janelas de Professores,
                Turmas e Ambientes.
              </Alert>
            ) : (
              <Alert tone="warning" title="Importação parcial">
                Alguns registros não foram gravados. Veja os motivos abaixo.
              </Alert>
            )}

            <ul className="max-h-64 space-y-1 overflow-y-auto text-xs">
              {result.results.map((item, index) => (
                <li
                  key={`${item.entity}-${item.key}-${index}`}
                  className="flex items-start gap-2 rounded-md border border-slate-100 px-2 py-1"
                >
                  {item.ok ? (
                    <CheckCircle2
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500"
                      aria-hidden
                    />
                  ) : (
                    <XCircle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500"
                      aria-hidden
                    />
                  )}
                  <span>
                    <span className="font-medium text-slate-700">
                      {ENTITY_LABELS[item.entity] ?? item.entity} {item.key}
                    </span>
                    {item.ok ? " importado." : `: ${item.error}`}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/teachers"
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Ver professores
              </Link>
              <Link
                href="/classes"
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Ver turmas
              </Link>
              <Link
                href="/environments"
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Ver ambientes
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
