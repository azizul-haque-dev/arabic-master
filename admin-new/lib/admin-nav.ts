import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Layers,
  GraduationCap,
  Type,
  MessageSquareQuote,
  MessageSquareText,
  MessagesSquare,
  Languages,
  LayoutDashboard,
  UsersRound,
} from "lucide-react";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  implemented: boolean;
}

export const CONTENT_NAV: AdminNavItem[] = [
  { label: "Courses", href: "/admin/courses", icon: BookOpen, implemented: true },
  { label: "Sections", href: "/admin/sections", icon: Layers, implemented: true },
  { label: "Lessons", href: "/admin/lessons", icon: GraduationCap, implemented: true },
  { label: "Words", href: "/admin/words", icon: Type, implemented: true },
  { label: "Short Sentences", href: "/admin/short-sentences", icon: MessageSquareQuote, implemented: true },
  { label: "Sentences", href: "/admin/sentences", icon: MessageSquareText, implemented: true },
  { label: "Conversations", href: "/admin/conversations", icon: MessagesSquare, implemented: true },
  { label: "Arabic Entities", href: "/admin/arabic-entities", icon: Languages, implemented: true },
];

export const WORKSPACE_NAV: AdminNavItem[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, implemented: true },
  { label: "Users", href: "/admin/users", icon: UsersRound, implemented: true },
];
