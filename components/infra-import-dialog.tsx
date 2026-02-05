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
import { Textarea } from "@/components/ui/textarea"
import { UploadCloud } from "lucide-react"
import { parseDockerCompose } from "@/lib/parsers/docker-compose"
import { parseK8sYaml } from "@/lib/parsers/k8s"
import { graphToXml } from "@/lib/graph/converter"
import { useDiagram } from "@/contexts/diagram-context"
import { toast } from "sonner"

export function GenericImportDialog() {
    const [open, setOpen] = useState(false)
    const [content, setContent] = useState("")
    const { loadDiagram, setGraphData } = useDiagram()

    const handleImport = () => {
        try {
            // 1. Direct XML Import (Draw.io / MXFile)
            if (content.trim().startsWith("<") || content.includes("<mxfile")) {
                const error = loadDiagram(content)
                if (error) throw new Error(error)
                toast.success("Diagram imported successfully")
                setOpen(false)
                return
            }

            let graph
            // 2. K8s YAML
            if (content.includes("apiVersion:") && content.includes("kind:")) {
                graph = parseK8sYaml(content)
            } 
            // 3. Docker Compose
            else if (content.includes("services:") && (content.includes("version:") || content.includes("image:"))) {
                graph = parseDockerCompose(content)
            } else {
                throw new Error("Unknown format. Please input valid XML, Docker Compose, or K8s YAML. For natural language generation, please use the AI Chat.")
            }
            
            setGraphData(graph)
            
            // Convert to XML and Load
            const xml = graphToXml(graph)
            loadDiagram(xml)
            
            toast.success("Architecture imported successfully")
            setOpen(false)
        } catch (error) {
            console.error(error)
            toast.error("Failed to import: " + (error as Error).message)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2">
                    <UploadCloud className="h-4 w-4" />
                    Import
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] bg-card/95 backdrop-blur-xl border-border/50">
                <DialogHeader>
                    <DialogTitle>Import Diagram / Infrastructure</DialogTitle>
                    <DialogDescription>
                        Paste Docker Compose, Kubernetes YAML, or Draw.io XML.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <Textarea
                        placeholder="Paste code or XML here..."
                        className="h-[300px] font-mono text-sm bg-background/50"
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                    />
                </div>
                <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button onClick={handleImport}>Import</Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
