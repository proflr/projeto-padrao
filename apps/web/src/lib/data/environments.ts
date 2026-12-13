import "server-only";

import type { DataResult } from "@/lib/data/profiles";
import { createClient } from "@/lib/supabase/server";
import type {
  EnvironmentBlockRow,
  EnvironmentRow,
} from "@/lib/types/database";

export type EnvironmentWithLinks = EnvironmentRow & {
  discipline_ids: string[];
  teacher_ids: string[];
  class_ids: string[];
  blocks: EnvironmentBlockRow[];
};

function mergeEnvironments(
  environments: EnvironmentRow[],
  links: {
    disciplines: { environment_id: string; discipline_id: string }[];
    teachers: { environment_id: string; teacher_id: string }[];
    classes: { environment_id: string; class_id: string }[];
    blocks: EnvironmentBlockRow[];
  },
): EnvironmentWithLinks[] {
  const disciplines = new Map<string, string[]>();
  const teachers = new Map<string, string[]>();
  const classes = new Map<string, string[]>();
  const blocks = new Map<string, EnvironmentBlockRow[]>();

  for (const link of links.disciplines) {
    const list = disciplines.get(link.environment_id) ?? [];
    list.push(link.discipline_id);
    disciplines.set(link.environment_id, list);
  }

  for (const link of links.teachers) {
    const list = teachers.get(link.environment_id) ?? [];
    list.push(link.teacher_id);
    teachers.set(link.environment_id, list);
  }

  for (const link of links.classes) {
    const list = classes.get(link.environment_id) ?? [];
    list.push(link.class_id);
    classes.set(link.environment_id, list);
  }

  for (const block of links.blocks) {
    const list = blocks.get(block.environment_id) ?? [];
    list.push(block);
    blocks.set(block.environment_id, list);
  }

  return environments.map((environment) => ({
    ...environment,
    discipline_ids: disciplines.get(environment.id) ?? [],
    teacher_ids: teachers.get(environment.id) ?? [],
    class_ids: classes.get(environment.id) ?? [],
    blocks: (blocks.get(environment.id) ?? []).sort(
      (a, b) => a.weekday - b.weekday || a.period - b.period,
    ),
  }));
}

async function loadLinks() {
  const supabase = await createClient();

  const [disciplines, teachers, classes, blocks] = await Promise.all([
    supabase.from("environment_disciplines").select("*"),
    supabase.from("environment_teachers").select("*"),
    supabase.from("environment_classes").select("*"),
    supabase.from("environment_blocks").select("*"),
  ]);

  return {
    disciplines: disciplines.data ?? [],
    teachers: teachers.data ?? [],
    classes: classes.data ?? [],
    blocks: blocks.data ?? [],
    error:
      disciplines.error ??
      teachers.error ??
      classes.error ??
      blocks.error ??
      null,
  };
}

export async function listEnvironments(): Promise<
  DataResult<EnvironmentWithLinks[]>
> {
  const supabase = await createClient();

  const [environmentsResult, links] = await Promise.all([
    supabase
      .from("environments")
      .select("*")
      .order("name", { ascending: true }),
    loadLinks(),
  ]);

  if (environmentsResult.error) {
    console.error(
      "Erro ao listar ambientes:",
      environmentsResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar os ambientes." };
  }

  if (links.error) {
    console.error(
      "Erro ao carregar vínculos dos ambientes:",
      links.error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar os vínculos dos ambientes.",
    };
  }

  return {
    data: mergeEnvironments(environmentsResult.data ?? [], links),
    error: null,
  };
}

export async function getEnvironment(
  id: string,
): Promise<DataResult<EnvironmentWithLinks | null>> {
  const supabase = await createClient();

  const { data: environment, error } = await supabase
    .from("environments")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Erro ao carregar ambiente:", error.message);
    return { data: null, error: "Não foi possível carregar o ambiente." };
  }

  if (!environment) {
    return { data: null, error: null };
  }

  const links = await loadLinks();

  if (links.error) {
    console.error(
      "Erro ao carregar vínculos do ambiente:",
      links.error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar os vínculos do ambiente.",
    };
  }

  const [merged] = mergeEnvironments([environment], {
    disciplines: links.disciplines.filter(
      (link) => link.environment_id === id,
    ),
    teachers: links.teachers.filter((link) => link.environment_id === id),
    classes: links.classes.filter((link) => link.environment_id === id),
    blocks: links.blocks.filter((link) => link.environment_id === id),
  });

  return { data: merged, error: null };
}
