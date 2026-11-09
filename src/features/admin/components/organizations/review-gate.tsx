"use client";

import { useMockPreview } from "@/features/organization/mock/use-mock-preview";
import type { ReactNode } from "react";
import { AdminGate } from "../admin-gate";

// TODO(backend): replace this with AdminGate in the page when use-mock-preview.ts is deleted.
export function ReviewGate({ children }: { children: ReactNode }) {
  const { as } = useMockPreview();
  return as === "SYSTEM_ADMIN" ? children : <AdminGate>{children}</AdminGate>;
}
