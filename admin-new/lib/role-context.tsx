"use client";

import type { AdminRole } from "@/lib/types/content";
import { createContext, useContext, useState } from "react";

interface AdminRoleUser {
  id: string;
  role: AdminRole;
}

interface RoleContextType {
  role: AdminRole;
  user: AdminRoleUser | null;
  isLoading: boolean;
  setRole: (role: AdminRole) => void;
  refreshSession: () => Promise<void>;
}

const RoleContext = createContext<RoleContextType | null>(null);

export function RoleProvider({
  initialRole = "ADMIN",
  initialUser,
  children,
}: {
  initialRole?: AdminRole;
  initialUser: AdminRoleUser;
  children: React.ReactNode;
}) {
  const [role, setRole] = useState<AdminRole>(initialRole);
  const [user, setUser] = useState<AdminRoleUser | null>(initialUser);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  async function getUser() {
    try {
      setIsLoading(true);
      const res = await fetch("/api/me");

      if (!res.ok) {
        throw new Error("Failed to fetch session");
      }

      const data = await res.json();

      if (data?.user?.id) {
        if (
          data.user.role === "ADMIN" ||
          data.user.role === "CONTENT_MANAGER"
        ) {
          setRole(data.user.role);
          setUser({ id: data.user.id, role: data.user.role });
        } else {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <RoleContext.Provider
      value={{
        role,
        user,
        isLoading,
        setRole,
        refreshSession: getUser,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useRole must be used within RoleProvider");
  return ctx;
}
