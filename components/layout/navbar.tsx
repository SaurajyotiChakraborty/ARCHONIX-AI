"use client"

import { Button } from "@/components/ui/button"
import { UploadCloud, Activity, Play, Share2 } from "lucide-react"
import { GenericImportDialog } from "@/components/infra-import-dialog"
import { AnalysisPanel } from "@/components/analysis-panel"
import { SimulationPanel } from "@/components/simulation-panel"

export function Navbar() {
    return (
        <header className="h-[60px] w-full border-b border-border/50 bg-card/50 backdrop-blur-xl flex items-center justify-between px-6">
            <div className="flex items-center gap-4">
                {/* Breadcrumbs or Title could go here */}
                {/* <span className="text-sm text-muted-foreground">Project / Untitled Diagram</span> */}
            </div>

            <div className="flex items-center gap-2">
                <HistoryTimelineWrapper />
                <div className="h-6 w-px bg-border/50 mx-2" />
                <SimulationPanel />
                <AnalysisPanel />
                <GenericImportDialog />
                <Button variant="default" size="sm" className="gap-2 bg-primary/80 hover:bg-primary ml-2">
                    <Share2 className="h-4 w-4" />
                    Share
                </Button>
            </div>
        </header>
    )
}

// Wrapper to avoid circular deps or client/server issues if component not ready
import { HistoryTimeline } from "@/components/history-timeline"
function HistoryTimelineWrapper() {
    return <HistoryTimeline />
}
