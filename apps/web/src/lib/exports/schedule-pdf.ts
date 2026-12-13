import PDFDocument from "pdfkit";

import type { ScheduleVersionDetail } from "@/lib/data/schedule";
import type { ExportScope } from "@/lib/exports/schedule-workbook";
import { SCHEDULE_STATUS_LABELS } from "@/lib/schedule-status";
import type {
  ScheduleEntryRow,
  SchoolSettingsRow,
} from "@/lib/types/database";
import { WEEKDAY_SHORT_LABELS } from "@/lib/utils";

function scopeEntries(
  detail: ScheduleVersionDetail,
  scope: ExportScope,
): ScheduleEntryRow[] {
  if (scope.kind === "class") {
    return detail.entries.filter(
      (entry) => entry.kind === "lesson" && entry.class_id === scope.id,
    );
  }

  if (scope.kind === "teacher") {
    return detail.entries.filter((entry) => entry.teacher_id === scope.id);
  }

  return detail.entries;
}

function groupEntries({
  detail,
  entries,
  view,
}: {
  detail: ScheduleVersionDetail;
  entries: ScheduleEntryRow[];
  view: "class" | "teacher";
}) {
  const groups = new Map<string, ScheduleEntryRow[]>();

  for (const entry of entries) {
    const key = view === "class" ? entry.class_id : entry.teacher_id;
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  }

  return [...groups.entries()]
    .map(([key, list]) => ({
      key,
      label:
        view === "class"
          ? (detail.classes.find((item) => item.id === key)?.name ?? "Turma")
          : (detail.teachers.find((item) => item.id === key)?.full_name ??
            "Professor"),
      entries: list,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

function entryLines(
  detail: ScheduleVersionDetail,
  entry: ScheduleEntryRow,
  view: "class" | "teacher",
): string[] {
  if (entry.kind === "planning") {
    const category = detail.planningCategories.find(
      (item) => item.id === entry.planning_category_id,
    );
    return ["PLANEJAMENTO", category?.name ?? "Geral"];
  }

  const discipline = detail.disciplines.find(
    (item) => item.id === entry.discipline_id,
  );
  const teacher = detail.teachers.find((item) => item.id === entry.teacher_id);
  const schoolClass = detail.classes.find((item) => item.id === entry.class_id);
  const environment = detail.environments.find(
    (item) => item.id === entry.environment_id,
  );

  return [
    discipline?.short_name ?? discipline?.name ?? "Disciplina",
    view === "class"
      ? (teacher?.full_name ?? "Sem professor")
      : (schoolClass?.name ?? "Sem turma"),
    ...(environment ? [environment.name] : []),
  ];
}

/**
 * Gera o PDF real das grades, pronto para impressão (A4 paisagem).
 */
export async function buildSchedulePdf({
  detail,
  settings,
  scope,
}: {
  detail: ScheduleVersionDetail;
  settings: SchoolSettingsRow | null;
  scope: ExportScope;
}): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: 28,
    info: {
      Title: `Horaria — ${detail.version.name}`,
      Author: "Horaria",
    },
  });

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const weekdays = settings?.active_weekdays ?? [1, 2, 3, 4, 5];
  const periods = settings?.periods_per_day ?? 9;
  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  const bottom = () => doc.page.height - doc.page.margins.bottom;

  const ensureSpace = (height: number) => {
    if (doc.y + height > bottom()) {
      doc.addPage();
    }
  };

  const drawGrid = ({
    title,
    entries,
    view,
  }: {
    title: string;
    entries: ScheduleEntryRow[];
    view: "class" | "teacher";
  }) => {
    const labelWidth = 46;
    const columnWidth = (width - labelWidth) / weekdays.length;
    const headerHeight = 16;
    const rowHeight = 40;

    ensureSpace(50 + headerHeight + rowHeight * 2);

    doc
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#0f172a")
      .text(title, left, doc.y, { width });
    doc.moveDown(0.3);

    const drawHeader = () => {
      const y = doc.y;
      doc
        .rect(left, y, width, headerHeight)
        .fill("#334155");
      doc
        .font("Helvetica-Bold")
        .fontSize(7)
        .fillColor("#ffffff")
        .text("Período", left + 3, y + 5, { width: labelWidth - 6 });
      weekdays.forEach((day, index) => {
        doc.text(
          WEEKDAY_SHORT_LABELS[day] ?? String(day),
          left + labelWidth + columnWidth * index + 3,
          y + 5,
          { width: columnWidth - 6, align: "center" },
        );
      });
      doc.y = y + headerHeight;
    };

    drawHeader();

    const bySlot = new Map(
      entries.map((entry) => [`${entry.weekday}-${entry.period}`, entry]),
    );

    for (let period = 1; period <= periods; period += 1) {
      if (doc.y + rowHeight > bottom()) {
        doc.addPage();
        drawHeader();
      }

      const y = doc.y;

      doc
        .rect(left, y, width, rowHeight)
        .stroke("#e2e8f0");

      doc
        .font("Helvetica-Bold")
        .fontSize(7)
        .fillColor("#64748b")
        .text(String(period), left, y + rowHeight / 2 - 4, {
          width: labelWidth,
          align: "center",
        });

      weekdays.forEach((day, index) => {
        const x = left + labelWidth + columnWidth * index;

        if (index > 0) {
          doc
            .moveTo(x, y)
            .lineTo(x, y + rowHeight)
            .stroke("#e2e8f0");
        }

        const entry = bySlot.get(`${day}-${period}`);

        if (!entry) {
          doc
            .font("Helvetica")
            .fontSize(6)
            .fillColor("#cbd5e1")
            .text("livre", x + 3, y + 16, { width: columnWidth - 6 });
          return;
        }

        const lines = entryLines(detail, entry, view);
        doc
          .font("Helvetica-Bold")
          .fontSize(6.5)
          .fillColor("#0f172a")
          .text(lines[0], x + 3, y + 4, {
            width: columnWidth - 6,
            height: 9,
            ellipsis: true,
            lineBreak: false,
          });
        doc
          .font("Helvetica")
          .fontSize(5.5)
          .fillColor("#475569")
          .text(lines[1] ?? "", x + 3, y + 14, {
            width: columnWidth - 6,
            height: 8,
            ellipsis: true,
            lineBreak: false,
          });
        if (lines[2]) {
          doc
            .font("Helvetica")
            .fontSize(5.5)
            .fillColor("#0284c7")
            .text(lines[2], x + 3, y + 23, {
              width: columnWidth - 6,
              height: 8,
              ellipsis: true,
              lineBreak: false,
            });
        }
      });

      doc.y = y + rowHeight;
    }

    doc.y += 14;
  };

  // Cabeçalho
  doc
    .font("Helvetica-Bold")
    .fontSize(16)
    .fillColor("#0f172a")
    .text(settings?.school_name ?? "Horaria", left, doc.y, { width });
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#64748b")
    .text(
      `${detail.version.name} · ${SCHEDULE_STATUS_LABELS[detail.version.status]} · gerado em ${new Date().toLocaleString("pt-BR")}`,
      left,
      doc.y + 2,
      { width },
    );
  doc.moveDown(0.8);

  const entries = scopeEntries(detail, scope);

  if (scope.kind !== "teacher") {
    const groups = groupEntries({
      detail,
      entries: entries.filter((entry) => entry.kind === "lesson"),
      view: "class",
    });

    for (const group of groups) {
      drawGrid({ title: `Turma · ${group.label}`, entries: group.entries, view: "class" });
    }
  }

  if (scope.kind !== "class") {
    const groups = groupEntries({ detail, entries, view: "teacher" });

    for (const group of groups) {
      drawGrid({
        title: `Professor · ${group.label}`,
        entries: group.entries,
        view: "teacher",
      });
    }
  }

  doc.end();

  return finished;
}
