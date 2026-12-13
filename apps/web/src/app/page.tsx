import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getSessionUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";

export default async function Home() {
  await connection();

  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const session = await getSessionUser();

  redirect(session ? "/dashboard" : "/login");
}
