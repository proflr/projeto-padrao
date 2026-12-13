import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bot,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  DoorOpen,
  FileSpreadsheet,
  Gauge,
  GitCompareArrows,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  LockKeyhole,
  Puzzle,
  Settings,
  ShieldCheck,
  Sparkles,
  Table2,
  TriangleAlert,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = {
  title: "Módulos e roadmap",
};

const STAGES = [
  {
    stage: "Etapa 1",
    title: "Fundação",
    status: "Concluída",
    tone: "success" as const,
    icon: ShieldCheck,
    description:
      "Estrutura Next.js, autenticação Supabase, perfis, permissões, RLS, configurações e auditoria.",
    modules: ["Autenticação e sessão", "Usuários e permissões", "Configurações", "Dashboard da fundação", "Trilha de auditoria"],
  },
  {
    stage: "Etapa 2",
    title: "Gestão escolar",
    status: "Em andamento",
    tone: "brand" as const,
    icon: GraduationCap,
    description:
      "Cadastros reais de professores, turmas, disciplinas, cargas horárias e ambientes.",
    modules: ["Professores ✓", "Disciplinas ✓", "Turmas ✓", "Cargas horárias ✓", "Ambientes escolares ✓", "Reservas de ambientes ✓"],
  },
  {
    stage: "Etapa 3",
    title: "Disponibilidades",
    status: "Em andamento",
    tone: "brand" as const,
    icon: CalendarCheck,
    description:
      "Portal do professor para enviar disponibilidades, preferências e restrições, com análise da coordenação.",
    modules: ["Portal do professor ✓", "Grade de disponibilidades ✓", "Preferências e restrições ✓", "Aprovação da coordenação ✓"],
  },
  {
    stage: "Etapa 4",
    title: "Planejamentos",
    status: "Em andamento",
    tone: "brand" as const,
    icon: ListChecks,
    description:
      "Categorias de planejamento, regras de carga horária e distribuição institucional de referência.",
    modules: ["Categorias de planejamento ✓", "Regras de dias e períodos ✓", "Configuração 40h de referência", "Separação regência/planejamento ✓"],
  },
  {
    stage: "Etapa 5",
    title: "Motor matemático",
    status: "Em andamento",
    tone: "brand" as const,
    icon: Puzzle,
    description:
      "Otimização com OR-Tools CP-SAT: restrições obrigatórias primeiro, preferências depois.",
    modules: ["Modelagem CP-SAT ✓", "Restrições obrigatórias ✓", "Preferências ✓", "Objetivos ✓", "Testes de viabilidade ✓"],
  },
  {
    stage: "Etapa 6",
    title: "Montagem e grades",
    status: "Em andamento",
    tone: "brand" as const,
    icon: Table2,
    description:
      "Interface de montagem, grades por turma e professor, edição manual validada e detector de conflitos.",
    modules: ["Montagem de horários ✓", "Grade por turma ✓", "Grade por professor ✓", "Conflitos", "Ajuste manual assistido ✓"],
  },
  {
    stage: "Etapa 7",
    title: "Simulação e versões",
    status: "Em andamento",
    tone: "brand" as const,
    icon: GitCompareArrows,
    description:
      "Simulação em cópia, comparação, aprovação, histórico e restauração de versões.",
    modules: ["Simulação de alterações ✓", "Comparação de grades ✓", "Aprovação ✓", "Histórico de versões ✓", "Restauração ✓"],
  },
  {
    stage: "Etapa 8",
    title: "Inteligência artificial",
    status: "Em andamento",
    tone: "brand" as const,
    icon: Bot,
    description:
      "Assistente em português que consulta dados reais e solicita operações autorizadas ao backend.",
    modules: ["Assistente conversacional ✓", "Ferramentas autorizadas ✓", "Integração com o motor ✓", "Explicação de resultados ✓"],
  },
  {
    stage: "Etapa 9",
    title: "Dados e exportação",
    status: "Em andamento",
    tone: "brand" as const,
    icon: FileSpreadsheet,
    description:
      "Importação XLSX com validação, exportação XLSX/PDF real e impressão com prévia.",
    modules: ["Importação de dados ✓", "Exportação de horários ✓", "Relatórios ✓", "Impressão ✓"],
  },
  {
    stage: "Etapa 10",
    title: "Finalização",
    status: "Planejada",
    tone: "neutral" as const,
    icon: Gauge,
    description:
      "Testes integrados, segurança, desempenho, documentação final e implantação.",
    modules: ["Testes integrados", "Segurança", "Desempenho", "Implantação"],
  },
];

export default function ModulesPage() {
  return (
    <>
      <PageHeader
        title="Módulos e roadmap"
        description="Cada etapa só avança após a anterior estar funcional e verificada. O status abaixo reflete o código entregue, não protótipos visuais."
      />

      <div className="grid gap-5">
        {STAGES.map((stage) => {
          const Icon = stage.icon;
          return (
            <Card key={stage.stage}>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <CardTitle>
                      <span className="text-slate-400">{stage.stage} · </span>
                      {stage.title}
                    </CardTitle>
                    <CardDescription>{stage.description}</CardDescription>
                  </div>
                </div>
                <Badge variant={stage.tone}>
                  {stage.status === "Concluída" ? (
                    <CheckCircle2 className="h-3 w-3" aria-hidden />
                  ) : null}
                  {stage.status}
                </Badge>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-wrap gap-1.5">
                  {stage.modules.map((module) => (
                    <li
                      key={module}
                      className="rounded-md border border-slate-100 bg-slate-50/70 px-2 py-1 text-[11px] text-slate-600"
                    >
                      {module}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Já disponível</CardTitle>
          <CardDescription>
            Atalhos para as áreas funcionais entregues até aqui.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              href: "/dashboard",
              icon: LayoutDashboard,
              title: "Dashboard",
              description: "Panorama, checklist e atividade recente.",
            },
            {
              href: "/teachers",
              icon: Users,
              title: "Professores",
              description: "Cadastro, habilitações e carga em períodos.",
            },
            {
              href: "/disciplines",
              icon: BookOpen,
              title: "Disciplinas",
              description: "Componentes curriculares e identificação visual.",
            },
            {
              href: "/classes",
              icon: GraduationCap,
              title: "Turmas",
              description: "Capacidade semanal e grade por disciplina.",
            },
            {
              href: "/workloads",
              icon: Clock,
              title: "Cargas horárias",
              description: "Regência cadastrada contra os períodos atribuídos.",
            },
            {
              href: "/availability",
              icon: CalendarCheck,
              title: "Disponibilidades",
              description: "Semana do professor e análise da coordenação.",
            },
            {
              href: "/environments",
              icon: DoorOpen,
              title: "Ambientes",
              description: "Laboratórios, biblioteca, autorizações e bloqueios.",
            },
            {
              href: "/reservations",
              icon: CalendarDays,
              title: "Reservas de ambientes",
              description: "Agenda semanal e reserva de aulas pelos professores.",
            },
            {
              href: "/planning",
              icon: ListChecks,
              title: "Planejamentos",
              description: "Categorias, cores e regras de dias e períodos.",
            },
            {
              href: "/schedule",
              icon: Sparkles,
              title: "Montagem de horários",
              description: "Motor CP-SAT, grades por turma e professor, aprovação.",
            },
            {
              href: "/conflicts",
              icon: TriangleAlert,
              title: "Conflitos",
              description: "Carga, disponibilidade, ambientes e aulas faltantes.",
            },
            {
              href: "/assistant",
              icon: Bot,
              title: "Assistente de IA",
              description: "Consulta dados, monta rascunhos e resolve conflitos.",
            },
            {
              href: "/import",
              icon: FileSpreadsheet,
              title: "Importar dados",
              description: "Planilha validada antes de gravar, com relatório.",
            },
            {
              href: "/exports",
              icon: ArrowRight,
              title: "Exportar horários",
              description: "XLSX, PDF e impressão por versão.",
            },
            {
              href: "/reports",
              icon: Gauge,
              title: "Relatórios",
              description: "Grade em vigor, carga docente e exportações.",
            },
            {
              href: "/users",
              icon: Users,
              title: "Usuários",
              description: "Contas, papéis e situações de acesso.",
            },
            {
              href: "/settings",
              icon: Settings,
              title: "Configurações",
              description: "Dias letivos, períodos e duração da aula.",
            },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-lg border border-slate-200 p-4 transition hover:border-brand-300 hover:bg-brand-50/40"
            >
              <item.icon className="h-5 w-5 text-slate-400 group-hover:text-brand-600" aria-hidden />
              <p className="mt-2 text-sm font-medium text-slate-800">{item.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
              <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-brand-700">
                Abrir
                <ArrowRight className="h-3 w-3" aria-hidden />
              </span>
            </Link>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Database className="h-3.5 w-3.5" aria-hidden />
          PostgreSQL + RLS
        </span>
        <span className="inline-flex items-center gap-1.5">
          <LockKeyhole className="h-3.5 w-3.5" aria-hidden />
          Permissões por papel
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          Nunca relaxar restrições obrigatórias
        </span>
        <span className="inline-flex items-center gap-1.5">
          <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
          Simulação antes de publicar
        </span>
        <span className="inline-flex items-center gap-1.5">
          <History className="h-3.5 w-3.5" aria-hidden />
          Histórico auditável
        </span>
      </div>
    </>
  );
}
