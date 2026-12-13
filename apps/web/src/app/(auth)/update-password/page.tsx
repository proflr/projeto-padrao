import { redirect } from "next/navigation";

import { UpdatePasswordForm } from "@/app/(auth)/update-password/update-password-form";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = {
  title: "Redefinir senha",
};

export default async function UpdatePasswordPage() {
  const session = await getSessionUser();

  if (!session) {
    redirect("/login?error=link-invalido");
  }

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Definir nova senha
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Escolha uma senha forte para proteger sua conta.
        </p>
      </div>

      <UpdatePasswordForm />
    </div>
  );
}
