"use client";

import { ThemeProvider as NextThemesProvider } from "@teispace/next-themes";

/** Follows the system by default; an explicit choice is remembered (rule 11). */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      storageKey="studyhub-theme"
    >
      {children}
    </NextThemesProvider>
  );
}
