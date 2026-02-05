"use client"

import { useState } from "react"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import { History, Undo, Redo, Clock } from "lucide-react"
import { useDiagram } from "@/contexts/diagram-context"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"

export function HistoryTimeline() {
    const { diagramHistory, loadDiagram } = useDiagram()
    const [previewIndex, setPreviewIndex] = useState<number | null>(null)

    const maxIndex = diagramHistory.length - 1
    
    const handleValueChange = (values: number[]) => {
        const index = values[0]
        setPreviewIndex(index)
        // Live preview? Or wait for commit?
        // Live preview might be heavy if we reload diagram constantly.
        // But for "Slider" feel, ideally it updates.
        // Let's debounce or just load.
        if (diagramHistory[index]) {
            loadDiagram(diagramHistory[index].xml, true)
        }
    }

    if (diagramHistory.length < 2) return null

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button variant="outline" size="icon" className="h-8 w-8">
                    <Clock className="h-4 w-4" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80" align="end">
                <div className="grid gap-4">
                    <div className="space-y-2">
                        <h4 className="font-medium leading-none">History Timeline</h4>
                        <p className="text-sm text-muted-foreground">
                            {diagramHistory.length} snapshots available
                        </p>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="text-xs text-muted-foreground">Oldest</span>
                        <Slider
                            defaultValue={maxIndex}
                            max={maxIndex}
                            step={1}
                            className="flex-1"
                            onValueChange={handleValueChange}
                        />
                        <span className="text-xs text-muted-foreground">Latest</span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-muted-foreground">
                        <span>Current: {previewIndex !== null ? previewIndex + 1 : maxIndex + 1}</span>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    )
}
