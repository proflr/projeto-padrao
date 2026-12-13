import { NextResponse, type NextRequest } from "next/server";

import { can } from "@/lib/auth/permissions";
import { getAuthorizedSession } from "@/lib/auth/session";
import { getApprovedScheduleVersion, getScheduleVersion } from "@/lib/data/schedule";
import { getSchoolSettings } from "@/lib/data/settings";
import { listTeachers } from "@/lib/data/teachers";
import { buildSchedulePdf } from "@/lib/exports/schedule-pdf";
import {
  buildScheduleWorkbook,
  type ExportScope,
  type TeacherLoad,
} from "@/lib/exports/schedule-workbook";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function slug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/**
 * Exporta uma versão de horário em XLSX ou PDF.
 *
 * /api/export?format=xlsx&version=current&scope=all
 * /api/export?format=pdf&version=<id>&scope=class&id=<classId>
 */
export async function GET(request: NextRequest) {
  const authorization = await getAuthorizedSession("export.manage");

  if (!authorization.ok) {
    return NextResponse.json(
      { error: authorization.error },
      { status: 401 },
    );
  }

  const params = request.nextUrl.searchParams;
  const format = params.get("format") === "pdf" ? "pdf" : "xlsx";
  const scopeParam = params.get("scope");
  const entityId = params.get("id") ?? "";
  const versionParam = params.get("version") ?? "";

  let versionId = versionParam;

  if (!UUID_PATTERN.test(versionId)) {
    const approved = await getApprovedScheduleVersion();

    if (approved.error || !approved.data) {
      return NextResponse.json(
        { error: approved.error ?? "Nenhuma versão aprovada para exportar." },
        { status: 404 },
      );
    }

    versionId = approved.data.id;
  }

  const [detail, settings] = await Promise.all([
    getScheduleVersion(versionId),
    getSchoolSettings(),
  ]);

  if (detail.error || !detail.data) {
    return NextResponse.json(
      { error: detail.error ?? "Versão não encontrada." },
      { status: 404 },
    );
  }

  const scope: ExportScope =
    (scopeParam === "class" || scopeParam === "teacher") &&
    UUID_PATTERN.test(entityId)
      ? { kind: scopeParam, id: entityId }
      : { kind: "all" };

  const loads = new Map<string, TeacherLoad>();

  if (can(authorization.session.profile.role, "school.manage")) {
    const teachers = await listTeachers();
    for (const teacher of teachers.data ?? []) {
      loads.set(teacher.id, {
        teaching: teacher.weekly_teaching_periods,
        planning: teacher.weekly_planning_periods,
      });
    }
  }

  const baseName = `horaria-${slug(detail.data.version.name) || "versao"}${
    scope.kind === "all" ? "" : `-${scope.kind}`
  }`;

  if (format === "pdf") {
    const buffer = await buildSchedulePdf({
      detail: detail.data,
      settings: settings.data,
      scope,
    });

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${baseName}.pdf"`,
        "cache-control": "no-store",
      },
    });
  }

  const buffer = await buildScheduleWorkbook({
    detail: detail.data,
    settings: settings.data,
    scope,
    loads,
  });

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "content-type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${baseName}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
