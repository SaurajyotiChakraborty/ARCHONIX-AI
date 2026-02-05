"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
// import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet" // We might need Sheet for mobile
import { Menu, MessageSquare, Settings, History, ChevronLeft, ChevronRight } from "lucide-react"

interface SidebarProps extends React.HTMLAttributes<HTMLDivElement> {
    isCollapsed: boolean
    toggleCollapse: () => void
    children?: React.ReactNode
}

export function Sidebar({ className, isCollapsed, toggleCollapse, children }: SidebarProps) {
    return (
        <aside
            className={cn(
                "relative flex flex-col h-full bg-card/50 backdrop-blur-xl border-r border-border/50 transition-all duration-300 ease-in-out",
                isCollapsed ? "w-[60px]" : "w-[350px]",
                className
            )}
        >
            <div className="flex items-center justify-between p-4 border-b border-border/50 h-[60px]">
                {!isCollapsed && (
                    <span className="font-bold text-lg tracking-wider text-primary truncate">
                        ARCHONIX AI
                    </span>
                )}
                <Button variant="ghost" size="icon" onClick={toggleCollapse} className="ml-auto">
                    {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                </Button>
            </div>

            <div className="flex-1 overflow-hidden relative">
                {/* 
                  If collapsed, we might barely show icons.
                  If expanded, we show the full Chat Interface passed as children.
                */}
                <div className={cn("h-full transition-opacity duration-300", isCollapsed ? "opacity-0 invisible" : "opacity-100 visible")}>
                     {children}
                </div>
                
                {isCollapsed && (
                     <div className="absolute inset-0 flex flex-col items-center pt-4 gap-4">
                        <Button variant="ghost" size="icon" title="Chat">
                            <MessageSquare className="h-5 w-5" />
                        </Button>
                     </div>
                )}
            </div>
        </aside>
    )
}
