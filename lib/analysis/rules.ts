import { type GraphData, type GraphNode, NodeType, EdgeType } from "../graph/types"

export interface AnalysisIssue {
    id: string
    title: string
    description: string
    severity: "low" | "medium" | "high" | "critical"
    affectedNodeIds: string[]
    suggestion: string
}

export function analyzeArchitecture(graph: GraphData): AnalysisIssue[] {
    const issues: AnalysisIssue[] = []
    
    issues.push(...detectSecurityRisks(graph))
    issues.push(...detectSPOF(graph))
    issues.push(...analyzeScalability(graph))
    issues.push(...analyzeCost(graph))

    return issues
}

function detectSecurityRisks(graph: GraphData): AnalysisIssue[] {
    const issues: AnalysisIssue[] = []
    
    // Rule 1: Database exposed publicly
    for (const node of graph.nodes) {
        if (node.type === NodeType.Database) {
            // Find incoming edges
            const incoming = graph.edges.filter(e => e.target === node.id)
            for (const edge of incoming) {
                const source = graph.nodes.find(n => n.id === edge.source)
                if (source?.type === NodeType.LoadBalancer || source?.type === NodeType.External) {
                    issues.push({
                        id: `sec-db-public-${node.id}`,
                        title: "Database Exposed Publicly",
                        description: `Database '${node.name}' receives traffic directly from ${source.name} (${source.type}).`,
                        severity: "critical",
                        affectedNodeIds: [node.id, source.id],
                        suggestion: "Place the database behind a backend service. Only services should access the database."
                    })
                }
            }
        }
    }

    // Rule 2: Unencrypted HTTP
    for (const node of graph.nodes) {
        if (node.metadata?.ports?.includes("80") || node.metadata?.ports?.includes("80:80")) {
             issues.push({
                id: `sec-http-${node.id}`,
                title: "Insecure HTTP Port",
                description: `Service '${node.name}' is listening on port 80 (HTTP).`,
                severity: "medium",
                affectedNodeIds: [node.id],
                suggestion: "Use HTTPS (port 443) and terminate TLS at the load balancer or ingress."
            })
        }
    }

    return issues
}

function detectSPOF(graph: GraphData): AnalysisIssue[] {
    const issues: AnalysisIssue[] = []
    
    // Rule: Single Instance Database
    for (const node of graph.nodes) {
        if (node.type === NodeType.Database) {
             if (!node.metadata?.replicas || node.metadata.replicas < 2) {
                 // Check if it implies cluster in name
                 if (!node.name.toLowerCase().includes("cluster")) {
                      issues.push({
                        id: `spof-db-${node.id}`,
                        title: "Single Point of Failure (Database)",
                        description: `Database '${node.name}' appears to be a single instance.`,
                        severity: "high",
                        affectedNodeIds: [node.id],
                        suggestion: "Configure replication or use a managed database service with high availability."
                    })
                 }
             }
        }
    }

    return issues
}

function analyzeScalability(graph: GraphData): AnalysisIssue[] {
    const issues: AnalysisIssue[] = []
    
    // Rule: Service connected to DB without Cache
    for (const node of graph.nodes) {
        if (node.type === NodeType.Service) {
             const outgoing = graph.edges.filter(e => e.source === node.id)
             const hasDbConnection = outgoing.some(e => {
                 const target = graph.nodes.find(n => n.id === e.target)
                 return target?.type === NodeType.Database
             })
             const hasCacheConnection = outgoing.some(e => {
                 const target = graph.nodes.find(n => n.id === e.target)
                 return target?.type === NodeType.Cache
             })

             if (hasDbConnection && !hasCacheConnection) {
                 issues.push({
                    id: `scale-no-cache-${node.id}`,
                    title: "Missing Cache Layer",
                    description: `Service '${node.name}' connects to a database but has no split caching layer.`,
                    severity: "low",
                    affectedNodeIds: [node.id],
                    suggestion: "Consider adding Redis or Memcached to reduce database load."
                })
             }
        }
    }
    return issues
}

function analyzeCost(graph: GraphData): AnalysisIssue[] {
     const issues: AnalysisIssue[] = []
     return issues
}
