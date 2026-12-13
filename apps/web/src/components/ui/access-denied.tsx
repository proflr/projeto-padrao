import { ShieldX } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

export function AccessDenied() {
  return (
    <Card className="mx-auto mt-10 max-w-lg">
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <ShieldX className="h-6 w-6" aria-hidden />
        </span>
        <h2 className="text-lg font-semibold text-slate-900">Acesso restrito</h2>
        <p className="max-w-sm text-sm text-slate-500">
          Seu perfil não possui permissão para acessar esta área. Fale com a
          administração da plataforma caso precise deste acesso.
        </p>
      </CardContent>
    </Card>
  );
}
