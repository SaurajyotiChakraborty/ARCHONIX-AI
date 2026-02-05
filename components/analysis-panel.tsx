"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Activity, AlertTriangle, ShieldAlert, Zap } from "lucide-react"
import { parseXmlToGraph } from "@/lib/graph/converter"
import { useDiagram } from "@/contexts/diagram-context"
import { analyzeArchitecture, type AnalysisIssue } from "@/lib/analysis/rules"
import { cn } from "@/lib/utils"

export function AnalysisPanel() {
    const { graphData, setGraphData, chartXML } = useDiagram()
    const [issues, setIssues] = useState<AnalysisIssue[]>([])
    const [isOpen, setIsOpen] = useState(false)

    const runAnalysis = (data = graphData) => {
        if (!data) return
        const findings = analyzeArchitecture(data)
        setIssues(findings)
    }

    const getIcon = (severity: string) => {
        switch (severity) {
            case "critical": return <ShieldAlert className="h-4 w-4 text-red-500" />
            case "high": return <AlertTriangle className="h-4 w-4 text-orange-500" />
            case "medium": return <AlertTriangle className="h-4 w-4 text-yellow-500" />
            default: return <Zap className="h-4 w-4 text-blue-500" />
        }
    }

    const getSeverityColor = (severity: string) => {
        switch (severity) {
            case "critical": return "border-l-red-500 bg-red-500/10"
            case "high": return "border-l-orange-500 bg-orange-500/10"
            case "medium": return "border-l-yellow-500 bg-yellow-500/10"
            default: return "border-l-blue-500 bg-blue-500/10"
        }
    }
    
    // ...

    return (
        <Dialog open={isOpen} onOpenChange={(open) => {
            setIsOpen(open)
            if (open) {
                let data = graphData
                // Always re-parse to capture latest changes
                if (chartXML) {
                    const parsed = parseXmlToGraph(chartXML)
                    if (parsed.nodes.length > 0) {
                         setGraphData(parsed)
                         data = parsed
                    }
                }
                runAnalysis(data)
            }
        }}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2">
                    <Activity className="h-4 w-4" />
                    Analyze
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] h-[80vh] flex flex-col bg-card/95 backdrop-blur-xl border-border/50">
                <DialogHeader>
                    <DialogTitle>Architecture Analysis</DialogTitle>
                    <DialogDescription>
                        AI-detected risks, bottlenecks, and security exposures.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 min-h-0 mt-4">
                    {!graphData ? (
                        <div className="text-center text-muted-foreground py-8">
                            No infrastructure data found. Import a file first.
                        </div>
                    ) : issues.length === 0 ? (
                        <div className="text-center text-muted-foreground py-8">
                            No issues detected. Good job!
                        </div>
                    ) : (
                        <ScrollArea className="h-full pr-4">
                            <div className="space-y-4">
                                {issues.map((issue) => (
                                    <div 
                                        key={issue.id} 
                                        className={cn(
                                            "flex items-start gap-3 p-4 rounded-lg border border-l-4",
                                            getSeverityColor(issue.severity)
                                        )}
                                    >
                                        <div className="mt-0.5">{getIcon(issue.severity)}</div>
                                        <div className="flex-1 space-y-1">
                                            <div className="flex items-center justify-between">
                                                <h4 className="text-sm font-semibold">{issue.title}</h4>
                                                <span className="text-[10px] uppercase font-bold tracking-wider opacity-70">
                                                    {issue.severity}
                                                </span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {issue.description}
                                            </p>
                                            <div className="mt-2 text-xs font-medium bg-background/50 p-2 rounded">
                                                Suggestion: {issue.suggestion}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}
