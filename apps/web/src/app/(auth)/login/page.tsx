import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { LoginForm } from "@/app/(auth)/login/login-form";
import { Alert } from "@/components/ui/alert";
import { getSessionUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata = {
  title: "Entrar",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();

  const params = await searchParams;
  const configured = isSupabaseConfigured();

  if (configured) {
    const session = await getSessionUser();
    if (session) redirect("/dashboard");
  }

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Acesse sua conta
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Use as credenciais fornecidas pela coordenação da escola.
        </p>
      </div>

      {!configured ? (
        <Alert tone="warning" title="Configuração pendente" className="mb-5">
          <p>
            Defina <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
            e{" "}
            <code className="font-mono text-xs">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            em <code className="font-mono text-xs">apps/web/.env.local</code> e
            reinicie o servidor para habilitar a autenticação.
          </p>
        </Alert>
      ) : null}

      {params.error ? (
        <Alert tone="danger" className="mb-5">
          {params.error === "conta-inativa"
            ? "Sua conta está inativa. Fale com a administração."
            : "Não foi possível concluir o acesso. Tente novamente."}
        </Alert>
      ) : null}

      <LoginForm />

      <div className="mt-5 flex items-center justify-between text-sm">
        <Link
          href="/forgot-password"
          className="font-medium text-brand-700 hover:text-brand-800"
        >
          Esqueci minha senha
        </Link>
        <span className="text-xs text-slate-400">Acesso restrito à escola</span>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-slate-400">
        Não há cadastro público. Novos usuários são criados por um
        administrador da plataforma.
      </p>
    </div>
  );
}
