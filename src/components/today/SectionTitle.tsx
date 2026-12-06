import type { ReactNode } from "react";

/** Spec: Anek Bangla 20/28 600, 12px gap to the content below (rf-section-title). */
export function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="rf-section-title">
      {children}
    </h2>
  );
}
