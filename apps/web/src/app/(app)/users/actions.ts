"use server";

import type { ActionResult } from "@/lib/action-result";
import { createUser, updateUserAccess } from "@/lib/services/users";
import type { CreateUserInput } from "@/lib/validation/auth";

export async function createUserAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return createUser({
    full_name: String(formData.get("full_name") ?? ""),
    email: String(formData.get("email") ?? ""),
    role: String(formData.get("role") ?? "teacher") as CreateUserInput["role"],
    password: String(formData.get("password") ?? ""),
  });
}

export async function updateUserAccessAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return updateUserAccess({
    user_id: String(formData.get("user_id") ?? ""),
    role: String(formData.get("role") ?? "teacher") as CreateUserInput["role"],
    status: String(formData.get("status") ?? "active") as "active" | "inactive",
  });
}
