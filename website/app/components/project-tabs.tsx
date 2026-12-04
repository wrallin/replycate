"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Icon } from "./icons";

const tabs = [
  { segment: null, label: "Materials", icon: "file" },
  { segment: "settings", label: "Settings", icon: "settings" },
  { segment: "new", label: "Debug", icon: "bug" },
  { segment: "connect", label: "Connect", icon: "connect" },
  { segment: "production", label: "Production Chats", icon: "chat" },
] as const;

export function ProjectTabs({ projectId }: { projectId: number }) {
  const path = `/projects/${projectId}`;
  const segment = useSelectedLayoutSegment();
  const inDebug = segment === "chats" || segment === "tests";
  const activeTab = inDebug ? "new" : segment;
  const current = inDebug ? "location" : "page";
  return (
    <nav className="project-tabs" aria-label="Project sections">
      {tabs.map((tab) => (
        <Link key={tab.label} href={tab.segment ? `${path}/${tab.segment}` : path}
          aria-current={activeTab === tab.segment ? current : undefined}>
          <Icon name={tab.icon} size={17} /> {tab.label}
        </Link>
      ))}
    </nav>
  );
}
