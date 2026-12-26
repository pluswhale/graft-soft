import { FlaskConical, Library, MessageSquareText, TicketCheck, type LucideIcon } from "lucide-react";

export const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Chat", icon: MessageSquareText },
  { href: "/knowledge", label: "Knowledge Base", icon: Library },
  { href: "/tickets", label: "Tickets", icon: TicketCheck },
  { href: "/evals", label: "Evals", icon: FlaskConical },
];
