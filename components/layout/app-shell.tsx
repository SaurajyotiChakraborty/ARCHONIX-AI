"use client"

import { useState } from "react"
import { Sidebar } from "./sidebar"
import { Navbar } from "./navbar"

interface AppShellProps {
    children: React.ReactNode // The main canvas content
    chatPanel: React.ReactNode // The chat content to put in sidebar
}

export function AppShell({ children, chatPanel }: AppShellProps) {
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

    return (
        <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
            <Sidebar 
                isCollapsed={isSidebarCollapsed} 
                toggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            >
                {chatPanel}
            </Sidebar>

            <div className="flex-1 flex flex-col min-w-0">
                <Navbar />
                <main className="flex-1 relative overflow-hidden">
                    {children}
                </main>
            </div>
        </div>
    )
}
