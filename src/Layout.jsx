import React from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  LayoutDashboard,
  Upload,
  Network,
  Database,
  FileText,
  Shield,
  Activity,
  Brain,
  Briefcase,
  ClipboardList,
  Bell,
  Target,
  BookOpen,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen
} from "lucide-react";
import CaseSwitcher from "@/components/cases/CaseSwitcher";
import { useTheme } from "@/lib/ThemeContext";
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

const navigationItems = [
  {
    title: "Dashboard",
    url: createPageUrl("Dashboard"),
    icon: LayoutDashboard,
  },
  {
    title: "Cases",
    url: createPageUrl("Cases"),
    icon: Briefcase,
  },
  {
    title: "Case Workspace",
    url: "/workspace",
    icon: Target,
  },
  {
    title: "Upload & Process",
    url: createPageUrl("Upload"),
    icon: Upload,
  },
  {
    title: "Documents",
    url: createPageUrl("Documents"),
    icon: FileText,
  },
  {
    title: "Entities",
    url: createPageUrl("Entities"),
    icon: Database,
  },
  {
    title: "Intelligence Graph",
    url: createPageUrl("Graph"),
    icon: Network,
  },
  {
    title: "Correlation Analysis",
    url: createPageUrl("Analysis"),
    icon: Brain,
  },
  {
    title: "Case Report",
    url: createPageUrl("Report"),
    icon: ClipboardList,
  },
  {
    title: "Intel Products",
    url: "/products",
    icon: BookOpen,
  },
  {
    title: "Watchlists",
    url: "/watchlists",
    icon: Bell,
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
                <p className="text-xs text-slate-500">Correlation Engine</p>
              </div>
            </div>
            <div className="group-data-[collapsible=icon]:hidden">
              <CaseSwitcher />
            </div>
          </SidebarHeader>

          <SidebarContent className="p-2 group-data-[collapsible=icon]:p-1">
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 py-2">
                Navigation
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navigationItems.map((item) => {
                    const isActive = location.pathname === item.url;
                    return (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          asChild
                          tooltip={item.title}
                          className={`hover:bg-blue-50 hover:text-blue-700 transition-all duration-200 rounded-lg mb-1 ${
                            isActive ? 'bg-blue-50 text-blue-700 font-medium shadow-sm' : ''
                          }`}
                        >
                          <Link to={item.url} className="flex items-center gap-3 px-3 py-2.5">
                            <item.icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                            <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup className="mt-6 group-data-[collapsible=icon]:hidden">
              <SidebarGroupLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
                System Status
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="px-3 py-2 space-y-3">
                  <div className="flex items-center gap-2 text-sm">
                    <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-slate-600">All Systems Operational</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Activity className="w-4 h-4 text-slate-400" />
                    <span className="text-slate-600">Processing Queue:</span>
                    <span className="ml-auto font-semibold text-slate-900">0</span>
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="p-0">
            <SidebarTools />
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-slate-200 px-6 py-4 lg:hidden">
            <div className="flex items-center gap-4">
              <SidebarTrigger className="hover:bg-slate-100 p-2 rounded-lg transition-colors duration-200" />
              <h1 className="text-xl font-bold text-slate-900">ThreatIntel</h1>
            </div>
          </header>

          <div className="flex-1 overflow-auto">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}