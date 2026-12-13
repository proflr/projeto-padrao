"use server";

import {
  importData,
  type ImportActionResult,
} from "@/lib/services/data-import";

export async function importDataAction(
  formData: FormData,
): Promise<ImportActionResult> {
  return importData(formData);
}
