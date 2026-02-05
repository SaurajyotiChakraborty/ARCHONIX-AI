"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Play, Pause, RotateCcw, Zap } from "lucide-react"
import { parseXmlToGraph } from "@/lib/graph/converter"
import { toast } from "sonner"
import { useDiagram } from "@/contexts/diagram-context"
import { SimulationEngine } from "@/lib/simulation/engine"

export function SimulationPanel() {
    const { graphData, setGraphData, chartXML, loadDiagram } = useDiagram()
    const [startNode, setStartNode] = useState<string>("")
    const [endNode, setEndNode] = useState<string>("")
    const [isPlaying, setIsPlaying] = useState(false)
    const [currentStep, setCurrentStep] = useState(0)
    const [path, setPath] = useState<string[]>([]) // Edge IDs
    const [engine, setEngine] = useState<SimulationEngine | null>(null)
    const originalXmlRef = useRef<string | null>(null)
    const currentXmlRef = useRef<string | null>(null) // Track accumulated changes
    const [isOpen, setIsOpen] = useState(false)
    const [loopEnabled, setLoopEnabled] = useState(false) // NEW: Loop toggle

    useEffect(() => {
        if (graphData) {
            setEngine(new SimulationEngine(graphData))
        }
    }, [graphData])

    // Helper to strip simulation styles from XML
    const cleanupSimulationStyles = (xml: string) => {
        try {
            const parser = new DOMParser()
            const doc = parser.parseFromString(xml, "application/xml")
            
            // Find all cells (edges and nodes)
            const cells = doc.querySelectorAll('mxCell[style]')
            
            let changed = false
            cells.forEach(cell => {
                let style = cell.getAttribute("style") || ""
                const originalStyle = style
                
                // Remove simulation-specific styles
                style = style.replace(/;strokeColor=#FF0000;strokeWidth=6/g, "")
                             .replace(/;strokeColor=#00FFFF;strokeWidth=4;dashed=1;flowAnimation=1;/g, "")
                             .replace(/;strokeColor=#FF0000;strokeWidth=4;dashed=1;flowAnimation=1;/g, "")
                             .replace(/flowAnimation=1;/g, "")
                             .replace(/;;+/g, ";") // Clean up double semicolons
                
                if (style !== originalStyle) {
                    cell.setAttribute("style", style)
                    changed = true
                }
            })
            
            if (changed) {
                const serializer = new XMLSerializer()
                return serializer.serializeToString(doc)
            }
        } catch (e) {
            console.error("Failed to cleanup XML", e)
        }
        return xml
    }

    const handleOpenChange = (open: boolean) => {
        if (open) {
            setIsOpen(true)
            
            // 1. Sanitize XML (remove any stuck highlights)
            const cleanXml = cleanupSimulationStyles(chartXML)
            originalXmlRef.current = cleanXml
            currentXmlRef.current = null
            
            // 2. If we found stuck highlights, reset the diagram immediately
            if (cleanXml !== chartXML) {
                 loadDiagram(cleanXml, true)
                 toast.info("Cleaned up previous simulation state")
            }
            
            // Always parse latest XML to ensure graphData matches current diagram state
            if (cleanXml) {
                console.log("[Simulation] Parsing latest XML...")
                const parsed = parseXmlToGraph(cleanXml)
                if (parsed.nodes.length > 0) {
                     setGraphData(parsed)
                     toast.success("Diagram synced")
                } else {
                     console.warn("[Simulation] Parsed 0 nodes from XML")
                }
            }
        } else {
            setIsOpen(false)
            handleReset()
        }
    }

    const calculatePath = () => {
        console.log("[Simulation] Calculating path...", { startNode, endNode, engineReady: !!engine })
        
        // Explicitly reset visuals before starting new run
        if (currentXmlRef.current && originalXmlRef.current) {
             loadDiagram(originalXmlRef.current, true)
             currentXmlRef.current = null
        }
        
        if (!engine || !startNode || !endNode) {
            toast.error("Simulation engine not ready or nodes not selected")
            return
        }

        const nodePaths = engine.findPaths(startNode, endNode)
        console.log("[Simulation] Paths found:", nodePaths)
        
        if (nodePaths.length > 0) {
            const edgeIds = engine.getPathEdges(nodePaths[0])
            console.log("[Simulation] Edge IDs for path:", edgeIds)
            toast.success(`Path found: ${edgeIds.length} steps`)
            setPath(edgeIds)
            // Start at -1 so that when the interval kicks in, it goes to 0 and triggers the effect
            setCurrentStep(-1)
            setIsPlaying(true) // Auto-play
            
            // Manually trigger the first highlight immediately
            setTimeout(() => {
                setCurrentStep(0)
            }, 100)
        } else {
             console.warn("[Simulation] No path found")
             toast.error("No path found between selected nodes")
        }
    }
    
    // ...

    const handlePlay = () => {
        if (path.length === 0) {
             calculatePath()
        } else {
             setIsPlaying(true)
        }
        
        // Close the dialog to show full diagram view
        setIsOpen(false)
        toast.info("Simulation running. Watch the diagram for animated flow.")
    }
    
    const handlePause = () => setIsPlaying(false)
    
    const highlightStep = (edgePath: string[], step: number) => {
        console.log("[Highlight] Called with step:", step, "edgeId:", edgePath[step])
        
        if (!graphData) {
            console.warn("[Highlight] No graphData available")
            return
        }
        if (edgePath.length === 0) {
            console.warn("[Highlight] Empty edge path")
            return
        }
        
        // For cumulative highlighting, we need to start fresh or build on what we have
        let xmlSource = currentXmlRef.current || originalXmlRef.current || chartXML
        
        const edgeId = edgePath[step]
        if (!edgeId) {
            console.warn("[Highlight] No edgeId at step", step)
            return
        }

        console.log("[Highlight] Looking for edge:", edgeId, "in XML")

        try {
            const parser = new DOMParser()
            const doc = parser.parseFromString(xmlSource, "application/xml")
            
            // Try to find the cell
            const cell = doc.querySelector(`mxCell[id="${edgeId}"]`)
            
            console.log("[Highlight] Found cell:", !!cell)
            
            if (cell) {
                // Get existing style
                let style = cell.getAttribute("style") || ""
                console.log("[Highlight] Original style:", style)
                
                // SIMPLE APPROACH: Just change the stroke color and width
                // Remove any existing strokeColor and strokeWidth
                style = style.replace(/strokeColor=[^;]*/g, "")
                                .replace(/strokeWidth=[^;]*/g, "")
                                .replace(/;;+/g, ";") // Clean up double semicolons
                
                // Add BRIGHT RED, THICK stroke
                style = `${style};strokeColor=#FF0000;strokeWidth=6`
                
                cell.setAttribute("style", style)
                
                console.log("[Highlight] New style:", style)
                
                const serializer = new XMLSerializer()
                const newXml = serializer.serializeToString(doc)
                
                // Save accumulated changes
                currentXmlRef.current = newXml
                
                console.log("[Highlight] Calling loadDiagram with modified XML")
                loadDiagram(newXml, true)
                
                console.log("[Highlight] ✓ Successfully highlighted edge", edgeId)
            } else {
                console.error(`[Highlight] ✗ Could not find cell with id "${edgeId}"`)
                
                // Debug: show all available cell IDs
                const allCells = Array.from(doc.querySelectorAll('mxCell'))
                const cellIds = allCells.map(c => c.getAttribute('id')).filter(Boolean)
                console.log("[Highlight] Available cell IDs:", cellIds)
                console.log("[Highlight] Total cells found:", cellIds.length)
                
                // Check if the ID exists with different casing or spacing
                const similarIds = cellIds.filter(id => 
                    id && (id.toLowerCase() === edgeId.toLowerCase() || id.includes(edgeId) || edgeId.includes(id))
                )
                if (similarIds.length > 0) {
                    console.warn("[Highlight] Similar IDs found (possible mismatch):", similarIds)
                }
            }
        } catch (e) {
            console.error("[Highlight] Failed to parse/serialize XML", e)
        }
    }

    const handleReset = useCallback(() => {
        setIsPlaying(false)
        setCurrentStep(0)
        setPath([])
        currentXmlRef.current = null
        if (originalXmlRef.current) {
            loadDiagram(originalXmlRef.current, true)
        }
    }, [loadDiagram])

    // Clean up when nodes change
    useEffect(() => {
        if (path.length > 0) {
            setPath([])
            setCurrentStep(0)
            currentXmlRef.current = null
            if (originalXmlRef.current) {
                loadDiagram(originalXmlRef.current, true)
            }
        }
    }, [startNode, endNode])

    // Auto-disable animation after 20 seconds (unless looping)
    useEffect(() => {
        if (isPlaying && !loopEnabled) {
            const timer = setTimeout(() => {
                handleReset()
                toast.info("Simulation stopped (20s timeout)")
            }, 20000)
            return () => clearTimeout(timer)
        }
    }, [isPlaying, loopEnabled])
    
    // Sync simulation visual state with step
    useEffect(() => {
        console.log("[Visual Sync] Effect triggered - isPlaying:", isPlaying, "path.length:", path.length, "currentStep:", currentStep, "edgeId:", path[currentStep])
        
        if (isPlaying && path.length > 0 && currentStep >= 0 && path[currentStep]) {
            console.log("[Visual Sync] Calling highlightStep")
            highlightStep(path, currentStep)
        } else {
            console.log("[Visual Sync] Skipping - conditions not met")
        }
    }, [currentStep, isPlaying, path])

    // Separate effect to handle loop reset (avoids setState during render)
    const [shouldResetForLoop, setShouldResetForLoop] = useState(false)
    
    useEffect(() => {
        if (shouldResetForLoop && originalXmlRef.current) {
            // Clear accumulated highlighting
            currentXmlRef.current = null
            loadDiagram(originalXmlRef.current, true)
            setShouldResetForLoop(false)
            // Restart animation from step 0
            setTimeout(() => setCurrentStep(0), 100)
        }
    }, [shouldResetForLoop, loadDiagram])

    useEffect(() => {
        let interval: NodeJS.Timeout
        if (isPlaying && path.length > 0) {
            interval = setInterval(() => {
                setCurrentStep(prev => {
                    const next = prev + 1
                    if (next >= path.length) {
                        if (loopEnabled) {
                            // Loop: signal for reset (handled in separate effect)
                            setShouldResetForLoop(true)
                            return -1
                        } else {
                            // No loop: stop playing
                            setIsPlaying(false)
                            toast.success("Simulation complete! Click Simulate again or enable Loop mode.")
                            return prev
                        }
                    }
                    return next
                })
            }, 1000)
        }
        return () => clearInterval(interval)
    }, [isPlaying, path, loopEnabled])
    
    return (
         <Dialog open={isOpen} onOpenChange={handleOpenChange}>
             <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2">
                    <Play className="h-4 w-4" />
                    Simulate
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[400px] bg-card/95 backdrop-blur-xl border-border/50">
                <DialogHeader>
                    <DialogTitle>Flow Simulation</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="flex gap-2 items-center">
                        <span className="text-sm font-medium w-12 text-muted-foreground">From:</span>
                        <Select onValueChange={setStartNode}>
                            <SelectTrigger className="bg-background/50">
                                <SelectValue placeholder="Start Node" />
                            </SelectTrigger>
                            <SelectContent>
                                {graphData?.nodes.map(n => (
                                    <SelectItem key={n.id} value={n.id}>{n.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex gap-2 items-center">
                         <span className="text-sm font-medium w-12 text-muted-foreground">To:</span>
                        <Select onValueChange={setEndNode}>
                            <SelectTrigger className="bg-background/50">
                                <SelectValue placeholder="End Node" />
                            </SelectTrigger>
                            <SelectContent>
                                {graphData?.nodes.map(n => (
                                    <SelectItem key={n.id} value={n.id}>{n.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    
                    {/* Loop Toggle */}
                    <div className="flex items-center gap-2 justify-center mt-4 mb-2">
                        <input 
                            type="checkbox" 
                            id="loop-toggle" 
                            checked={loopEnabled}
                            onChange={(e) => setLoopEnabled(e.target.checked)}
                            className="w-4 h-4 rounded border-muted cursor-pointer"
                        />
                        <label htmlFor="loop-toggle" className="text-sm text-muted-foreground cursor-pointer select-none">
                            Loop animation infinitely
                        </label>
                    </div>
                    
                    <div className="flex justify-center gap-4 mt-4">
                        {!isPlaying ? (
                             <Button onClick={handlePlay} size="icon" className="h-10 w-10 rounded-full bg-primary hover:bg-primary/90"><Play className="h-5 w-5 ml-1"/></Button>
                        ) : (
                             <Button onClick={handlePause} size="icon" variant="secondary" className="h-10 w-10 rounded-full"><Pause className="h-5 w-5"/></Button>
                        )}
                        <Button onClick={handleReset} size="icon" variant="outline" className="h-10 w-10 rounded-full"><RotateCcw className="h-4 w-4"/></Button>
                    </div>
                    
                    <div className="text-center text-sm text-muted-foreground font-mono">
                        Step {path.length > 0 && currentStep >= 0 ? currentStep + 1 : 0} / {Math.max(path.length, 0)}
                    </div>
                </div>
            </DialogContent>
         </Dialog>
    )
}
