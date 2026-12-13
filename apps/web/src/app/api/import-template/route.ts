import { NextResponse } from "next/server";

import { getAuthorizedSession } from "@/lib/auth/session";
import { buildImportTemplate } from "@/lib/exports/schedule-workbook";

/** Baixa o modelo XLSX de importação. */
export async function GET() {
  const authorization = await getAuthorizedSession("import.manage");

  if (!authorization.ok) {
    return NextResponse.json(
      { error: authorization.error },
      { status: 401 },
    );
  }

  const buffer = await buildImportTemplate();

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "content-type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition":
        'attachment; filename="horaria-modelo-importacao.xlsx"',
      "cache-control": "no-store",
    },
  });
}
