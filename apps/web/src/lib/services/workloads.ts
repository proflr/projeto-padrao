import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/types/database";
import { firstError, toFieldErrors } from "@/lib/validation/errors";
import { workloadSchema } from "@/lib/validation/workloads";

function revalidateWorkloads(id: string) {
  revalidatePath("/workloads");
  revalidatePath(`/workloads/${id}`);
  revalidatePath("/teachers");
  revalidatePath(`/teachers/${id}`);
  revalidatePath("/modules");
}

/**
 * Atualiza a carga registrada do professor. A regência nunca pode ficar abaixo
 * dos períodos já atribuídos em turmas — o banco também bloqueia essa redução,
 * mas aqui o erro chega como mensagem de campo.
 */
export async function updateTeacherWorkload(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = workloadSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();

  const { data: current, error: readError } = await supabase
    .from("teachers")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (readError) {
    console.error("Erro ao ler professor:", readError.code, readError.message);
    return { ok: false, error: "Não foi possível carregar o professor." };
  }

  if (!current) {
    return { ok: false, error: "Professor não encontrado." };
  }

  const { data: links, error: linksError } = await supabase
    .from("class_disciplines")
    .select("weekly_periods")
    .eq("teacher_id", parsed.data.id);

  if (linksError) {
    console.error(
      "Erro ao somar períodos atribuídos:",
      linksError.code,
      linksError.message,
    );
    return {
      ok: false,
      error: "Não foi possível conferir os períodos já atribuídos.",
    };
  }

  const allocated = (links ?? []).reduce(
    (total, link) => total + link.weekly_periods,
    0,
  );

  if (parsed.data.weekly_teaching_periods < allocated) {
    const message = `A regência não pode ser menor que os ${allocated} período(s) já atribuídos em turmas.`;
    return {
      ok: false,
      error: message,
      fieldErrors: { weekly_teaching_periods: [message] },
    };
  }

  const unchanged =
    current.weekly_teaching_periods === parsed.data.weekly_teaching_periods &&
    current.weekly_planning_periods === parsed.data.weekly_planning_periods;

  if (unchanged) {
    return { ok: true };
  }

  const { error } = await supabase
    .from("teachers")
    .update({
      weekly_teaching_periods: parsed.data.weekly_teaching_periods,
      weekly_planning_periods: parsed.data.weekly_planning_periods,
    })
    .eq("id", parsed.data.id);

  if (error) {
    if (error.code === "23514") {
      return {
        ok: false,
        error: error.message,
        fieldErrors: { weekly_teaching_periods: [error.message] },
      };
    }

    if (error.code === "42501") {
      return {
        ok: false,
        error: "Você não tem permissão para alterar cargas horárias.",
      };
    }

    console.error("Erro ao alterar carga horária:", error.code, error.message);
    return { ok: false, error: "Não foi possível salvar a carga horária." };
  }

  await recordAudit(supabase, {
    action: "teacher.workload_changed",
    entity: "teachers",
    entityId: parsed.data.id,
    details: {
      teacher: current.full_name,
      allocated,
      before: {
        weekly_teaching_periods: current.weekly_teaching_periods,
        weekly_planning_periods: current.weekly_planning_periods,
      },
      after: {
        weekly_teaching_periods: parsed.data.weekly_teaching_periods,
        weekly_planning_periods: parsed.data.weekly_planning_periods,
      },
    } satisfies Json,
  });

  revalidateWorkloads(parsed.data.id);

  return { ok: true };
}
