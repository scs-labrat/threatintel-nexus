import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Upload,
  Network,
  Database,
  FileText,
  Shield,
  Briefcase,
  ClipboardList,
  Bell,
  Target,
  BookOpen,
  Brain,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  UserCheck,
  Wallet,
  Link2
} from "lucide-react";
import CaseSwitcher from "@/components/cases/CaseSwitcher";
import { useTheme } from "@/lib/ThemeContext";
import { useCase } from "@/lib/CaseContext";
import { classificationMeta } from "@/lib/caseMeta";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

// The sidebar follows the analyst cycle rather than the data model: each group
// is a stage of the investigation, and every page sits in the stage it serves.
const navGroups = [
  {
    label: "Situation",
    items: [{ title: "Case Overview", url: "/", icon: LayoutDashboard }],
  },
  {
    label: "01 · Direction & Requirements",
    items: [
      { title: "Case Workspace", url: "/workspace", icon: Target },
      { title: "Cases", url: "/cases", icon: Briefcase },
    ],
  },
  {
    label: "02 · Collection & Intake",
    items: [
      { title: "Intake", url: "/upload", icon: Upload },
      { title: "Collection", url: "/documents", icon: FileText },
      { title: "SOCMINT", url: "/socmint", icon: Users },
      { title: "HUMINT", url: "/humint", icon: UserCheck },
    ],
  },
  {
    label: "03 · Processing & Enrichment",
    items: [{ title: "Indicators", url: "/entities", icon: Database }],
  },
  {
    label: "04 · Analysis & Pivoting",
    items: [
      { title: "Pivot Graph", url: "/graph", icon: Network },
      { title: "Correlate Sources", url: "/correlate", icon: Link2 },
      { title: "Crypto Tracing", url: "/crypto", icon: Wallet },
      { title: "Correlation & Campaigns", url: "/analysis", icon: Brain },
    ],
  },
  {
    label: "05 · Production & Dissemination",
    items: [
      { title: "Case Assessment", url: "/report", icon: ClipboardList },
      { title: "Intelligence Products", url: "/products", icon: BookOpen },
    ],
  },
  {
    label: "06 · Monitoring & Feedback",
    items: [{ title: "Watchlists & Alerts", url: "/watchlists", icon: Bell }],
  },
];

function SidebarTools() {
  const { state, toggleSidebar } = useSidebar();
  const { theme, setTheme } = useTheme();
  const collapsed = state === "collapsed";

  return (
    <div className="flex items-center gap-1 border-t border-slate-200 p-2 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1.5 group-data-[collapsible=icon]:p-1">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        className="!h-8 !w-8 shrink-0 text-slate-500 hover:text-blue-700"
      >
        {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleSidebar}
        title={collapsed ? "Expand sidebar" : "Collapse to icons"}
        className="!h-8 !w-8 shrink-0 text-slate-500 hover:text-blue-700"
      >
        {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
      </Button>
    </div>
  );
}

function HandlingCard() {
  const { activeCase } = useCase();
  if (!activeCase) return null;

  const classification = classificationMeta(activeCase.classification);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Handling</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-sm font-medium text-slate-800">{activeCase.name}</span>
        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${classification.badge}`}>
          {classification.label}
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-500">
        Every export, product and exchange from this case carries this marking.
      </p>
    </div>
  );
}

export default function Layout({ children }) {
  const location = useLocation();

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-gradient-to-br from-slate-50 to-slate-100">
        <Sidebar collapsible="icon" className="border-r border-slate-200 bg-white">
          <SidebarHeader className="border-b border-slate-200 p-4 group-data-[collapsible=icon]:p-1.5">
            <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
              <div className="w-10 h-10 shrink-0 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-lg group-data-[collapsible=icon]:w-7 group-data-[collapsible=icon]:h-7 group-data-[collapsible=icon]:rounded-lg">
                <Shield className="w-6 h-6 text-white group-data-[collapsible=icon]:w-4 group-data-[collapsible=icon]:h-4" />
              </div>
              <div className="group-data-[collapsible=icon]:hidden">
                <h2 className="font-bold text-lg text-slate-900 leading-tight">ThreatIntel</h2>
                <p className="text-xs text-slate-500">Nexus · OSINT &amp; hunt</p>
              </div>
            </div>
            <div className="group-data-[collapsible=icon]:hidden">
              <CaseSwitcher />
            </div>
          </SidebarHeader>

          <SidebarContent className="p-2 group-data-[collapsible=icon]:p-1">
            {navGroups.map((group, groupIndex) => (
              <SidebarGroup key={group.label} className={groupIndex > 0 ? "mt-4" : ""}>
                <SidebarGroupLabel className="px-2 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.label}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {group.items.map((item) => {
                      const isActive = location.pathname === item.url;
                      return (
                        <SidebarMenuItem key={item.title}>
                          <SidebarMenuButton
                            asChild
                            tooltip={item.title}
                            className={`mb-1 rounded-lg transition-all duration-200 hover:bg-blue-50 hover:text-blue-700 ${
                              isActive ? "bg-blue-50 font-medium text-blue-700 shadow-sm" : ""
                            }`}
                          >
                            <Link to={item.url} className="flex items-center gap-3 px-3 py-2.5">
                              <item.icon
                                className={`w-4 h-4 shrink-0 ${isActive ? "text-blue-600" : "text-slate-400"}`}
                              />
                              <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}

            <div className="mt-6 px-1 group-data-[collapsible=icon]:hidden">
              <HandlingCard />
            </div>
          </SidebarContent>

          <SidebarFooter className="p-0">
            <SidebarTools />
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-slate-200 px-6 py-4 lg:hidden">
            <div className="flex items-center gap-4">
              <SidebarTrigger className="hover:bg-slate-100 p-2 rounded-lg transition-colors duration-200" />
              <h1 className="text-xl font-bold text-slate-900">ThreatIntel Nexus</h1>
            </div>
          </header>

          <div className="flex-1 overflow-auto">{children}</div>
        </main>
      </div>
    </SidebarProvider>
  );
}