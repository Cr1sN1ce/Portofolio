"use client";
import { logout } from "@/app/admin/auth-actions";

export function StudioLogout({ children }: { children: React.ReactNode }) {
  return (
    <form
      action={logout}
      onSubmit={() => {
        try {
          for (const key of Object.keys(sessionStorage))
            if (key.startsWith("n1ce-draft:") || key === "studio-commit") sessionStorage.removeItem(key);
        } catch {
          /* Storage may be unavailable. Sign-out still has to run. */
        }
      }}
    >
      {children}
    </form>
  );
}
