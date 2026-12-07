"use client";

import { ThemeEditor } from "./ThemeEditor";

export function ThemeForm({
  city,
  draftTheme,
  publishedTheme,
  globalTheme,
  canPublish = true,
}: {
  city: { id: string; name: string };
  draftTheme: unknown;
  publishedTheme: unknown;
  globalTheme: unknown;
  canPublish?: boolean;
}) {
  return (
    <ThemeEditor
      city={city}
      draftTheme={draftTheme}
      publishedTheme={publishedTheme}
      globalTheme={globalTheme}
      canPublish={canPublish}
    />
  );
}
