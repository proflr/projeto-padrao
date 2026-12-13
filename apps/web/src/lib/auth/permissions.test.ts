import { describe, expect, it } from "vitest";

import {
  can,
  ROLE_CAPABILITIES,
  USER_ROLES,
  type Capability,
} from "@/lib/auth/permissions";

describe("permissões por papel", () => {
  it("dá ao administrador todas as capacidades", () => {
    const allCapabilities = new Set<Capability>(
      Object.values(ROLE_CAPABILITIES).flat(),
    );

    for (const capability of allCapabilities) {
      expect(can("admin", capability)).toBe(true);
    }
  });

  it("permite à coordenação gerenciar a escola, mas não usuários", () => {
    expect(can("coordination", "school.manage")).toBe(true);
    expect(can("coordination", "schedule.manage")).toBe(true);
    expect(can("coordination", "settings.manage")).toBe(true);
    expect(can("coordination", "availability.review")).toBe(true);
    expect(can("coordination", "users.view")).toBe(true);
    expect(can("coordination", "users.manage")).toBe(false);
  });

  it("restringe o professor ao próprio portal e disponibilidade", () => {
    expect(can("teacher", "availability.submit")).toBe(true);
    expect(can("teacher", "schedule.view.own")).toBe(true);
    expect(can("teacher", "schedule.view")).toBe(false);
    expect(can("teacher", "settings.manage")).toBe(false);
    expect(can("teacher", "users.view")).toBe(false);
    expect(can("teacher", "ai.use")).toBe(false);
  });

  it("mantém a gestão em modo somente leitura", () => {
    expect(can("management", "schedule.view")).toBe(true);
    expect(can("management", "reports.view")).toBe(true);
    expect(can("management", "export.manage")).toBe(true);
    expect(can("management", "schedule.manage")).toBe(false);
    expect(can("management", "settings.manage")).toBe(false);
    expect(can("management", "users.manage")).toBe(false);
    expect(can("management", "availability.review")).toBe(false);
  });

  it("garante acesso ao dashboard para todos os papéis", () => {
    for (const role of USER_ROLES) {
      expect(can(role, "dashboard.view")).toBe(true);
    }
  });

  it("não repete capacidades na matriz", () => {
    for (const role of USER_ROLES) {
      const capabilities = ROLE_CAPABILITIES[role];
      expect(new Set(capabilities).size).toBe(capabilities.length);
    }
  });
});
