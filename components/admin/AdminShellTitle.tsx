"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

interface AdminShellTitleContextValue {
  title: string;
  setTitle: (title: string) => void;
}

const AdminShellTitleContext =
  createContext<AdminShellTitleContextValue | null>(null);

function useAdminShellTitle() {
  const context = useContext(AdminShellTitleContext);
  if (!context) {
    throw new Error("Admin shell title must be used within AdminShell.");
  }
  return context;
}

export function AdminShellTitleProvider({
  initialTitle,
  children,
}: {
  initialTitle: string;
  children: React.ReactNode;
}) {
  const [title, setTitle] = useState(initialTitle);
  const value = useMemo(() => ({ title, setTitle }), [title]);

  return (
    <AdminShellTitleContext.Provider value={value}>
      {children}
    </AdminShellTitleContext.Provider>
  );
}

export function AdminShellTitleDisplay() {
  const { title } = useAdminShellTitle();
  return <h1 className="mt-1 text-xl font-semibold tracking-tight">{title}</h1>;
}

export function AdminShellTitle({ title }: { title: string }) {
  const { setTitle } = useAdminShellTitle();

  useEffect(() => {
    setTitle(title);
  }, [setTitle, title]);

  return null;
}
