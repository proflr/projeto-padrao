"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button type="button" onClick={() => window.print()} size="sm">
      <Printer className="h-3.5 w-3.5" aria-hidden />
      Imprimir
    </Button>
  );
}
