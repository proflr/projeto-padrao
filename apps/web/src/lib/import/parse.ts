import ExcelJS from "exceljs";

import type { RawRow, RawWorkbook } from "@/lib/import/types";

const MAX_ROWS_PER_SHEET = 2000;

const SHEET_ALIASES: Record<keyof RawWorkbook, string[]> = {
  disciplines: ["disciplinas", "disciplina"],
  teachers: ["professores", "professor"],
  classes: ["turmas", "turma"],
  grades: ["grade das turmas", "grade da turma", "grade", "grades"],
  environments: ["ambientes", "ambiente"],
};

export function normalizeHeader(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function sheetKey(name: string): keyof RawWorkbook | null {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  for (const [key, aliases] of Object.entries(SHEET_ALIASES)) {
    if (aliases.includes(normalized)) {
      return key as keyof RawWorkbook;
    }
  }

  return null;
}

function readSheet(worksheet: ExcelJS.Worksheet): RawRow[] {
  const headerRow = worksheet.getRow(1);
  const headers: string[] = [];
  const columnCount = worksheet.columnCount;

  for (let column = 1; column <= columnCount; column += 1) {
    headers.push(normalizeHeader(headerRow.getCell(column).text));
  }

  const rows: RawRow[] = [];
  const lastRow = Math.min(worksheet.rowCount, MAX_ROWS_PER_SHEET + 1);

  for (let index = 2; index <= lastRow; index += 1) {
    const row = worksheet.getRow(index);
    const record: RawRow = {};

    headers.forEach((header, columnIndex) => {
      if (!header) return;
      record[header] = row.getCell(columnIndex + 1).text.trim();
    });

    if (Object.values(record).some((value) => value !== "")) {
      rows.push(record);
    }
  }

  return rows;
}

/**
 * Lê o arquivo XLSX em memória. Nenhuma linha é gravada aqui: o resultado é
 * apenas texto normalizado por aba, pronto para a validação.
 */
export async function parseWorkbook(buffer: Buffer): Promise<RawWorkbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);

  const result: RawWorkbook = {
    disciplines: [],
    teachers: [],
    classes: [],
    grades: [],
    environments: [],
  };

  workbook.eachSheet((worksheet) => {
    const key = sheetKey(worksheet.name);
    if (!key) return;
    result[key] = readSheet(worksheet);
  });

  return result;
}
