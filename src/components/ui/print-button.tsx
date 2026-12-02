"use client";

import { buttonClasses } from "@/components/ui/button";

/** Opens the browser's print dialog, where "Save as PDF" is one of the options. */
export function PrintButton({ children = "Print or save as PDF" }: { children?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClasses("primary")}>
      {children}
    </button>
  );
}
