import type { ReactNode } from "react";

export type AdminIconName = "users" | "companies" | "divisions" | "plus" | "search" | "edit" | "delete" | "history" | "x";

export function AdminIcon({ name }: { name: AdminIconName }) {
  const paths: Record<AdminIconName, ReactNode> = {
    users: <path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM16 11a4 4 0 0 1 0-8M22 20v-2a4 4 0 0 0-3-3.87" />,
    companies: <path d="M4 21V4h11v17M15 9h5v12M8 8h3M8 12h3M8 16h3M2 21h20" />,
    divisions: <path d="M12 3v6M6 21v-5h12v5M4 9h16v7H4zM8 12h8" />,
    plus: <path d="M12 5v14M5 12h14" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    edit: <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />,
    delete: <path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v5M14 11v5" />,
    history: <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" />,
    x: <path d="M18 6L6 18M6 6l12 12" />,
  };
  return <svg className="admin-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

interface AdminPageHeaderProps {
  icon: Extract<AdminIconName, "users" | "companies" | "divisions">;
  eyebrow: string;
  title: string;
  description: string;
  count: number;
  countLabel: string;
  actionLabel: string;
  actionActiveLabel?: string;
  actionActive?: boolean;
  onAction: () => void;
}

export default function AdminPageHeader({ icon, eyebrow, title, description, count, countLabel, actionLabel, actionActiveLabel = "Close form", actionActive, onAction }: AdminPageHeaderProps) {
  return (
    <section className="admin-hero">
      <div className="admin-hero-icon"><AdminIcon name={icon} /></div>
      <div className="admin-hero-copy"><p>{eyebrow}</p><h1>{title}</h1><span>{description}</span></div>
      <div className="admin-hero-side">
        <div className="admin-hero-count"><strong>{count}</strong><span>{countLabel}</span></div>
        <button type="button" className={`admin-primary-button${actionActive ? " is-close" : ""}`} onClick={onAction}><AdminIcon name={actionActive ? "x" : "plus"} />{actionActive ? actionActiveLabel : actionLabel}</button>
      </div>
    </section>
  );
}
