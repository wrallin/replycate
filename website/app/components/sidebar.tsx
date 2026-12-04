"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { api } from "../../api/client";
import type { Project } from "../../api/types";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { Button } from "./ui/button";

export function Sidebar({ projects }: { projects: Project[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function logout() {
    setSigningOut(true);
    setLogoutError("");
    try {
      const { error } = await api.logout.post();
      if (!error) {
        window.location.replace("/login");
        return;
      }
      throw error;
    } catch {
      setLogoutError("Couldn’t sign out. Please try again.");
      setSigningOut(false);
    }
  }

  const brand = (
    <Link href="/projects" className="workspace-brand" onClick={() => setOpen(false)}>
      <Image src="/brand/replycate.svg" alt="Replycate" width={88} height={55} loading="eager" />
    </Link>
  );

  const links = (
    <div className="sidebar-inner">
      {brand}
      <nav className="sidebar-nav" aria-label="Main navigation">
        <Link href="/projects" className="nav-link" onClick={() => setOpen(false)} aria-current={pathname === "/projects" ? "page" : undefined}>
          <Icon name="grid" size={17} />
          Overview
        </Link>

        {projects.length > 0 && (
          <div className="sidebar-projects">
            <div className="sidebar-section-head">My projects</div>
            {projects.map((project) => {
              const href = `/projects/${project.id}`;
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={project.id}
                  href={href}
                  className="project-shortcut"
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon name="folder" size={15} />
                  <span>{project.name}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>
      <div className="sidebar-footer">
        <Button type="button" variant="plain" className="nav-link logout-button" disabled={signingOut} onClick={logout}>
          <Icon name="logout" size={17} />
          {signingOut ? "Signing out…" : "Sign out"}
        </Button>
        {logoutError && <p className="load-error" role="alert">{logoutError}</p>}
      </div>
    </div>
  );

  return (
    <>
      <aside className="sidebar">{links}</aside>
      <div className="mobile-bar">
        <Button type="button" variant="ghost" size="icon" aria-label="Open navigation" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <Icon name="menu" size={20} />
        </Button>
        {brand}
      </div>
      {open && (
        <Modal title="Navigation" className="drawer" onClose={() => setOpen(false)}>
          {links}
        </Modal>
      )}
    </>
  );
}
