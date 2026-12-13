import Link from "next/link";
import { redirect } from "next/navigation";

import { ForgotPasswordForm } from "@/app/(auth)/forgot-password/forgot-password-form";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = {
  title: "Recuperar senha",
};

export default async function ForgotPasswordPage() {
  const session = await getSessionUser();
  if (session) redirect("/dashboard");

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Recuperar acesso
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Informe o e-mail cadastrado para receber o link de redefinição.
        </p>
      </div>

      <ForgotPasswordForm />

      <p className="mt-6 text-sm">
        <Link
          href="/login"
          className="font-medium text-brand-700 hover:text-brand-800"
        >
          Voltar para o acesso
        </Link>
      </p>
    </div>
  );
}
