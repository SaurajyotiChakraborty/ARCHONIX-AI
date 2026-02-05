import dagre from "dagre"
import { type GraphData, type GraphNode, NodeType, type GraphEdge, EdgeType } from "./types"

// Map internal types to Draw.io styles
const STYLE_MAP: Record<NodeType, string> = {
    [NodeType.Service]: "rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;arcSize=10;",
    [NodeType.Database]: "shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#d5e8d4;strokeColor=#82b366;",
    [NodeType.Cache]: "shape=hexagon;perimeter=hexagonPerimeter2;whiteSpace=wrap;html=1;fixedSize=1;fillColor=#ffe6cc;strokeColor=#d79b00;",
    [NodeType.LoadBalancer]: "shape=mxgraph.ios7.icons.server;whiteSpace=wrap;html=1;fillColor=#e1d5e7;strokeColor=#9673a6;",
    [NodeType.Storage]: "shape=internalStorage;whiteSpace=wrap;html=1;backgroundOutline=1;dx=20;dy=20;fillColor=#f5f5f5;strokeColor=#666666;",
    [NodeType.External]: "ellipse;shape=cloud;whiteSpace=wrap;html=1;fillColor=#f8cecc;strokeColor=#b85450;",
    [NodeType.Queue]: "shape=trapezoid;perimeter=trapezoidPerimeter;whiteSpace=wrap;html=1;fixedSize=1;fillColor=#e1d5e7;strokeColor=#9673a6;",
    [NodeType.Unknown]: "rounded=0;whiteSpace=wrap;html=1;",
}

const EDGE_STYLE = "edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;"

export function graphToXml(graph: GraphData): string {
    // 1. Compute Layout using Dagre
    const g = new dagre.graphlib.Graph()
    g.setGraph({ rankdir: "LR", nodesep: 70, ranksep: 100 })
    g.setDefaultEdgeLabel(() => ({}))

    // Add nodes to dagre
    for (const node of graph.nodes) {
        // Approximate dimensions based on type
        const width = node.type === NodeType.Database ? 60 : 120
        const height = node.type === NodeType.Database ? 80 : 60
        g.setNode(node.id, { width, height })
    }

    // Add edges to dagre
    for (const edge of graph.edges) {
        g.setEdge(edge.source, edge.target)
    }

    // Run layout
    dagre.layout(g)

    // 2. Generate XML
    let xml = `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>`

    // Create Nodes
    for (const node of graph.nodes) {
        const layoutNode = g.node(node.id)
        const style = STYLE_MAP[node.type] || STYLE_MAP[NodeType.Unknown]
        const width = layoutNode.width
        const height = layoutNode.height
        const x = layoutNode.x - width / 2
        const y = layoutNode.y - height / 2
        
        // Escape special chars in label
        const label = escapeHtml(node.name)

        xml += `<mxCell id="${node.id}" value="${label}" style="${style}" vertex="1" parent="1">`
        xml += `<mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/>`
        xml += `</mxCell>`
        
        // Add metadata as object data (Draw.io supports this via a separate mechanism, 
        // but for now we'll stick to visual nodes. Later we can add data via userObject).
    }

    // Create Edges
    for (const edge of graph.edges) {
        const sourceLayout = g.node(edge.source)
        const targetLayout = g.node(edge.target)
        
        if (!sourceLayout || !targetLayout) continue;

        const style = EDGE_STYLE
        xml += `<mxCell id="${edge.id}" value="${edge.label || ''}" style="${style}" edge="1" parent="1" source="${edge.source}" target="${edge.target}">`
        xml += `<mxGeometry relative="1" as="geometry"/>`
        xml += `</mxCell>`
    }

    xml += `</root></mxGraphModel>`

    // Wrap in standard mxfile structure
    return `<mxfile><diagram name="Architecture">${xml}</diagram></mxfile>`
}

function escapeHtml(unsafe: string): string {
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

function unescapeHtml(safe: string): string {
    return safe
         .replace(/&amp;/g, "&")
         .replace(/&lt;/g, "<")
         .replace(/&gt;/g, ">")
         .replace(/&quot;/g, '"')
         .replace(/&#039;/g, "'");
}

export function parseXmlToGraph(xml: string): GraphData {
    // Basic browser check
    if (typeof window === "undefined") {
        return { nodes: [], edges: [] }
    }

    try {
        const parser = new DOMParser()
        const doc = parser.parseFromString(xml, "text/xml")
        const cells = doc.querySelectorAll("mxCell")
        
        const nodes: GraphNode[] = []
        const edges: GraphEdge[] = []

        cells.forEach(cell => {
            const id = cell.getAttribute("id")
            const value = cell.getAttribute("value") || ""
            const style = cell.getAttribute("style") || ""
            const source = cell.getAttribute("source")
            const target = cell.getAttribute("target")
            const vertex = cell.getAttribute("vertex") === "1"
            const edge = cell.getAttribute("edge") === "1"

            if (!id || id === "0" || id === "1") return

            if (vertex) {
                // Heuristics for node type
                let type: NodeType = NodeType.Service // Default
                const s = style.toLowerCase()
                
                if (s.includes("database") || s.includes("cylinder") || s.includes("datastore")) type = NodeType.Database
                else if (s.includes("cache") || s.includes("redis")) type = NodeType.Cache
                else if (s.includes("server") || s.includes("compute")) type = NodeType.Service
                else if (s.includes("loadbalancer") || s.includes("balance")) type = NodeType.LoadBalancer
                else if (s.includes("storage") || s.includes("bucket")) type = NodeType.Storage
                else if (s.includes("queue") || s.includes("mq")) type = NodeType.Queue
                else if (s.includes("cloud") || s.includes("internet")) type = NodeType.External

                nodes.push({ 
                    id, 
                    name: unescapeHtml(value).replace(/<[^>]*>/g, "") || `Node ${id}`, // Strip HTML from labels
                    type 
                })
            } else if (edge && source && target) {
                edges.push({ 
                    id, 
                    source, 
                    target, 
                    type: EdgeType.Request, // Default type
                    label: unescapeHtml(value).replace(/<[^>]*>/g, "") 
                })
            }
        })

        return { nodes, edges }
    } catch (e) {
        console.error("Failed to parse XML to Graph", e)
        return { nodes: [], edges: [] }
    }
}
