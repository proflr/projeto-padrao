import { z } from "zod";

import type { AgentTool, ToolResult } from "@/lib/ai/types";
import {
  getScheduleContext,
  getScheduleVersion,
  listScheduleVersions,
} from "@/lib/data/schedule";
import {
  detectContextConflicts,
  detectVersionConflicts,
} from "@/lib/schedule/conflicts";
import {
  generateSchedule,
  improveSchedule,
  moveScheduleEntry,
  startScheduleSimulation,
} from "@/lib/services/schedule";
import { WEEKDAY_SHORT_LABELS } from "@/lib/utils";

function defineTool<S extends z.ZodType>({
  definition,
  schema,
  execute,
}: {
  definition: AgentTool["definition"];
  schema: S;
  execute: (input: z.infer<S>) => Promise<ToolResult>;
}): AgentTool {
  return {
    definition,
    execute: async (input) => {
      const parsed = schema.safeParse(input ?? {});

      if (!parsed.success) {
        return {
          ok: false,
          error: `Argumentos inválidos: ${parsed.error.issues
            .map((issue) => `${issue.path.join(".") || "entrada"}: ${issue.message}`)
            .join("; ")}`,
        };
      }

      return execute(parsed.data);
    },
  };
}

const noArguments = {
  type: "object",
  properties: {},
  additionalProperties: false,
} as const;

const versionIdSchema = z.object({
  version_id: z.uuid("Informe o id da versão."),
});

function slot(weekday: number, period: number) {
  return `${WEEKDAY_SHORT_LABELS[weekday] ?? weekday} ${period}º`;
}

/**
 * Ferramentas autorizadas do assistente. Nenhuma aprova a grade oficial: isso
 * continua sendo decisão humana na tela da versão.
 */
export function buildAssistantTools(): Record<string, AgentTool> {
  const tools: Record<string, AgentTool> = {
    consultar_escola: defineTool({
      definition: {
        name: "consultar_escola",
        description:
          "Resumo dos cadastros da escola: professores, turmas, disciplinas, ambientes, semana letiva, versão aprovada e turmas com grade aberta. Use antes de afirmar qualquer número.",
        parameters: noArguments,
      },
      schema: z.object({}),
      execute: async () => {
        const [context, versions] = await Promise.all([
          getScheduleContext(),
          listScheduleVersions(5),
        ]);

        if (context.error || !context.data) {
          return {
            ok: false,
            error: context.error ?? "Não foi possível carregar os dados da escola.",
          };
        }

        const activeTeachers = context.data.teachers.filter(
          (teacher) => teacher.status === "active",
        );
        const activeClasses = context.data.classes.filter(
          (schoolClass) => schoolClass.status === "active",
        );
        const approved = (versions.data ?? []).find(
          (version) => version.status === "approved",
        );

        return {
          ok: true,
          summary: `${activeTeachers.length} professor(es), ${activeClasses.length} turma(s), ${context.data.disciplines.length} disciplina(s) e ${context.data.environments.filter((environment) => environment.status === "active").length} ambiente(s) ativo(s).`,
          data: {
            professores_ativos: activeTeachers.length,
            turmas_ativas: activeClasses.length,
            disciplinas: context.data.disciplines.length,
            ambientes_ativos: context.data.environments.filter(
              (environment) => environment.status === "active",
            ).length,
            categorias_planejamento: context.data.planningCategories.length,
            semana: {
              dias: context.data.settings.active_weekdays,
              periodos_por_dia: context.data.settings.periods_per_day,
              minutos_por_aula: context.data.settings.lesson_minutes,
            },
            versao_aprovada: approved
              ? { id: approved.id, nome: approved.name }
              : null,
            turmas_com_grade_aberta: activeClasses
              .filter(
                (schoolClass) =>
                  schoolClass.allocated_periods !== schoolClass.weekly_capacity,
              )
              .map((schoolClass) => ({
                id: schoolClass.id,
                nome: schoolClass.name,
                distribuidos: schoolClass.allocated_periods,
                capacidade: schoolClass.weekly_capacity,
              })),
          },
        };
      },
    }),

    listar_versoes: defineTool({
      definition: {
        name: "listar_versoes",
        description:
          "Lista as versões de horário mais recentes com situação, modalidade e estatísticas. Use para descobrir o id de uma versão.",
        parameters: noArguments,
      },
      schema: z.object({}),
      execute: async () => {
        const versions = await listScheduleVersions(10);

        if (versions.error) {
          return { ok: false, error: versions.error };
        }

        return {
          ok: true,
          summary: `${(versions.data ?? []).length} versão(ões) carregada(s).`,
          data: (versions.data ?? []).map((version) => ({
            id: version.id,
            nome: version.name,
            situacao: version.status,
            modalidade: version.mode,
            motor: version.engine_status,
            estatisticas: version.stats,
            criada_em: version.created_at,
            baseada_em: version.base_version_id,
          })),
        };
      },
    }),

    listar_conflitos: defineTool({
      definition: {
        name: "listar_conflitos",
        description:
          "Detecta conflitos de cadastro e de uma versão de horário. Sem version_id, analisa a versão aprovada em vigor (ou a mais recente).",
        parameters: {
          type: "object",
          properties: {
            version_id: {
              type: "string",
              description: "Id da versão a analisar (opcional).",
            },
          },
          additionalProperties: false,
        },
      },
      schema: z.object({ version_id: z.uuid().optional() }),
      execute: async ({ version_id }) => {
        const [context, versions] = await Promise.all([
          getScheduleContext(),
          listScheduleVersions(50),
        ]);

        if (context.error || !context.data) {
          return {
            ok: false,
            error: context.error ?? "Não foi possível carregar os dados da escola.",
          };
        }

        const list = versions.data ?? [];
        let selected = version_id
          ? (list.find((item) => item.id === version_id) ?? null)
          : (list.find((item) => item.status === "approved") ??
            list[0] ??
            null);

        let detail = selected ? await getScheduleVersion(selected.id) : null;

        // Versão antiga fora da lista recente: ainda pode ser analisada.
        if (version_id && !selected) {
          detail = await getScheduleVersion(version_id);
          selected = detail.data?.version ?? null;
        }

        const conflicts = [
          ...detectContextConflicts(context.data),
          ...(detail?.data
            ? detectVersionConflicts({
                version: detail.data.version,
                entries: detail.data.entries,
                context: context.data,
              })
            : []),
        ];

        const critical = conflicts.filter(
          (item) => item.severity === "critical",
        ).length;
        const warning = conflicts.filter(
          (item) => item.severity === "warning",
        ).length;

        return {
          ok: true,
          summary: `${critical} crítico(s), ${warning} aviso(s) em ${conflicts.length} ocorrência(s).`,
          data: {
            versao_analisada: selected
              ? { id: selected.id, nome: selected.name, situacao: selected.status }
              : null,
            conflitos: conflicts.slice(0, 40).map((conflict) => ({
              gravidade: conflict.severity,
              tipo: conflict.type,
              descricao: conflict.description,
              sugestao: conflict.suggestion,
              turma: conflict.className,
              professor: conflict.teacher,
              disciplina: conflict.discipline,
              ambiente: conflict.environment,
              dia: conflict.weekday,
              periodo: conflict.period,
            })),
            total: conflicts.length,
          },
        };
      },
    }),

    listar_entradas: defineTool({
      definition: {
        name: "listar_entradas",
        description:
          "Lista as aulas e planejamentos de uma versão com ids, para depois mover uma atividade específica.",
        parameters: {
          type: "object",
          properties: {
            version_id: { type: "string", description: "Id da versão." },
            tipo: {
              type: "string",
              enum: ["todas", "aulas", "planejamentos"],
              description: "Filtro opcional.",
            },
          },
          required: ["version_id"],
          additionalProperties: false,
        },
      },
      schema: versionIdSchema.extend({
        tipo: z.enum(["todas", "aulas", "planejamentos"]).default("todas"),
      }),
      execute: async ({ version_id, tipo }) => {
        const detail = await getScheduleVersion(version_id);

        if (detail.error || !detail.data) {
          return {
            ok: false,
            error: detail.error ?? "Versão não encontrada.",
          };
        }

        const { version, entries, classes, disciplines, teachers, environments, planningCategories } =
          detail.data;
        const classesById = new Map(classes.map((item) => [item.id, item]));
        const disciplinesById = new Map(
          disciplines.map((item) => [item.id, item]),
        );
        const teachersById = new Map(teachers.map((item) => [item.id, item]));
        const environmentsById = new Map(
          environments.map((item) => [item.id, item]),
        );
        const categoriesById = new Map(
          planningCategories.map((item) => [item.id, item]),
        );

        const filtered = entries.filter((entry) =>
          tipo === "todas"
            ? true
            : tipo === "aulas"
              ? entry.kind === "lesson"
              : entry.kind === "planning",
        );

        return {
          ok: true,
          summary: `${filtered.length} entrada(s) na versão "${version.name}".`,
          data: {
            versao: {
              id: version.id,
              nome: version.name,
              situacao: version.status,
            },
            total: filtered.length,
            entradas: filtered.slice(0, 120).map((entry) => ({
              id: entry.id,
              tipo: entry.kind,
              turma: entry.class_id
                ? (classesById.get(entry.class_id)?.name ?? null)
                : null,
              disciplina: entry.discipline_id
                ? (disciplinesById.get(entry.discipline_id)?.name ?? null)
                : null,
              professor: entry.teacher_id
                ? (teachersById.get(entry.teacher_id)?.full_name ?? null)
                : null,
              ambiente: entry.environment_id
                ? (environmentsById.get(entry.environment_id)?.name ?? null)
                : null,
              planejamento: entry.planning_category_id
                ? (categoriesById.get(entry.planning_category_id)?.name ?? null)
                : null,
              dia: entry.weekday,
              periodo: entry.period,
              horario: slot(entry.weekday, entry.period),
            })),
          },
        };
      },
    }),

    montar_horarios: defineTool({
      definition: {
        name: "montar_horarios",
        description:
          "Executa o motor CP-SAT e cria uma versão em RASCUNHO. Não aprova nada. Use a modalidade parcial para preservar a versão aprovada atual.",
        parameters: {
          type: "object",
          properties: {
            modalidade: {
              type: "string",
              enum: ["completa", "parcial"],
              description: "Completa gera tudo; parcial preserva a versão aprovada.",
            },
            nome: {
              type: "string",
              description: "Nome da versão (opcional).",
            },
            tempo_limite_segundos: {
              type: "integer",
              minimum: 5,
              maximum: 300,
              description: "Tempo limite do motor (padrão 30).",
            },
          },
          additionalProperties: false,
        },
      },
      schema: z.object({
        modalidade: z.enum(["completa", "parcial"]).default("completa"),
        nome: z.string().trim().max(120).optional(),
        tempo_limite_segundos: z.coerce.number().int().min(5).max(300).default(30),
      }),
      execute: async ({ modalidade, nome, tempo_limite_segundos }) => {
        const result = await generateSchedule({
          name: nome ?? "",
          mode: modalidade === "parcial" ? "partial" : "complete",
          time_limit_seconds: tempo_limite_segundos,
        });

        if (!result.ok) {
          return {
            ok: false,
            error: [
              result.error,
              ...(result.diagnostics ?? []),
            ].join(" "),
          };
        }

        return {
          ok: true,
          summary: "Rascunho de horário criado. Revise e aprove na tela da versão.",
          data: { versao_id: result.versionId },
          versionId: result.versionId,
        };
      },
    }),

    criar_simulacao: defineTool({
      definition: {
        name: "criar_simulacao",
        description:
          "Cria um rascunho de simulação copiando uma versão. A origem permanece intacta até a aprovação humana.",
        parameters: {
          type: "object",
          properties: {
            version_id: {
              type: "string",
              description: "Id da versão de origem.",
            },
          },
          required: ["version_id"],
          additionalProperties: false,
        },
      },
      schema: versionIdSchema,
      execute: async ({ version_id }) => {
        const result = await startScheduleSimulation({ id: version_id });

        if (!result.ok) {
          return { ok: false, error: result.error };
        }

        return {
          ok: true,
          summary: "Simulação criada. Edite, compare e aprove quando estiver de acordo.",
          data: { versao_id: result.data?.id },
          versionId: result.data?.id,
        };
      },
    }),

    mover_atividade: defineTool({
      definition: {
        name: "mover_atividade",
        description:
          "Move uma aula ou planejamento dentro de um RASCUNHO. O banco valida turma, professor, ambiente e disponibilidade. Use listar_entradas para obter o entry_id.",
        parameters: {
          type: "object",
          properties: {
            version_id: { type: "string", description: "Id da versão em rascunho." },
            entry_id: { type: "string", description: "Id da entrada." },
            dia: { type: "integer", minimum: 1, maximum: 7 },
            periodo: { type: "integer", minimum: 1, maximum: 20 },
          },
          required: ["version_id", "entry_id", "dia", "periodo"],
          additionalProperties: false,
        },
      },
      schema: z.object({
        version_id: z.uuid(),
        entry_id: z.uuid(),
        dia: z.coerce.number().int().min(1).max(7),
        periodo: z.coerce.number().int().min(1).max(20),
      }),
      execute: async ({ version_id, entry_id, dia, periodo }) => {
        const result = await moveScheduleEntry({
          version_id,
          entry_id,
          weekday: dia,
          period: periodo,
        });

        if (!result.ok) {
          return { ok: false, error: result.error };
        }

        return {
          ok: true,
          summary: `Atividade movida para ${slot(dia, periodo)}.`,
          data: { versao_id: version_id, entry_id },
          versionId: version_id,
        };
      },
    }),

    resolver_conflitos: defineTool({
      definition: {
        name: "resolver_conflitos",
        description:
          "Cria uma simulação otimizada para resolver os conflitos de um RASCUNHO: preserva as aulas sem conflito e deixa o motor redistribuir as demais. Não aprova.",
        parameters: {
          type: "object",
          properties: {
            version_id: {
              type: "string",
              description: "Id da versão em rascunho com conflitos.",
            },
          },
          required: ["version_id"],
          additionalProperties: false,
        },
      },
      schema: versionIdSchema,
      execute: async ({ version_id }) => {
        const result = await improveSchedule({ id: version_id });

        if (!result.ok) {
          return {
            ok: false,
            error: [
              result.error,
              ...(result.diagnostics ?? []),
            ].join(" "),
          };
        }

        return {
          ok: true,
          summary: `Simulação otimizada criada: ${result.conflictsBefore} conflito(s) antes${
            result.conflictsAfter === null
              ? ""
              : `, ${result.conflictsAfter} depois`
          }. Revise e aprove.`,
          data: {
            versao_id: result.versionId,
            conflitos_antes: result.conflictsBefore,
            conflitos_depois: result.conflictsAfter,
            estatisticas: result.stats,
          },
          versionId: result.versionId,
        };
      },
    }),
  };

  return tools;
}
