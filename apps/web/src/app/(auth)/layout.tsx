import { connection } from "next/server";

import { Logo } from "@/components/brand/logo";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  await connection();

  return (
    <div className="flex min-h-screen">
      <aside className="relative hidden w-[46%] max-w-[620px] flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-950 via-slate-950 to-slate-900" />
        <div className="bg-grid absolute inset-0 opacity-60" />
        <div className="absolute -right-24 top-24 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="absolute -left-16 bottom-10 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />

        <div className="relative">
          <Logo tone="light" />
        </div>

        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            Regras claras, disponibilidades organizadas e horários que fazem
            sentido.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            A coordenação define as regras, os professores informam suas
            disponibilidades e a plataforma calcula, valida e versiona cada
            grade.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            {[
              "Carga horária contada em períodos de 50 minutos",
              "Planejamento docente separado da grade das turmas",
              "Simulação e aprovação antes de publicar alterações",
              "Permissões por papel e trilha de auditoria",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">
          Horaria · Plataforma inteligente de horários escolares
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
