import { Blocks, Handshake, Layers, Route, Shapes, type LucideIcon } from "lucide-react";
import type { NavGroupId } from "@/content/types";

const ICONS: Record<NavGroupId, LucideIcon> = {
  studio: Shapes,
  services: Blocks,
  process: Route,
  solutions: Layers,
  cooperation: Handshake,
};

export function NavGroupIcon({ id, className }: { id: NavGroupId; className?: string }) {
  const Icon = ICONS[id];
  return <Icon aria-hidden className={className} strokeWidth={1.8} />;
}
