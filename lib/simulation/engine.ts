import { type GraphData, type GraphNode, type GraphEdge } from "../graph/types"

export class SimulationEngine {
    private graph: GraphData

    constructor(graph: GraphData) {
        this.graph = graph
    }

    /**
     * Find all simple paths between start and end node
     * (Currently returns shortest path using BFS)
     */
    findPaths(startNodeId: string, endNodeId: string, maxDepth = 10): string[][] {

        // 🔧 FIX 1: avoid calling bfs() twice
        const shortestPath = this.bfs(startNodeId, endNodeId)
        if (!shortestPath) return []

        return [shortestPath]
    }

    private bfs(start: string, end: string): string[] | null {
        const queue: { id: string, path: string[] }[] = [
            { id: start, path: [start] }
        ]

        const visited = new Set<string>([start])

        while (queue.length > 0) {
            const { id, path } = queue.shift()!

            if (id === end) return path

            // 🔧 FIX 2: no logic change, but safe + readable
            const outgoing = this.graph.edges.filter(
                (e) => e.source === id
            )

            for (const edge of outgoing) {
                if (!visited.has(edge.target)) {
                    visited.add(edge.target)
                    queue.push({
                        id: edge.target,
                        path: [...path, edge.target],
                    })
                }
            }
        }

        return null
    }

    /**
     * Convert Node ID sequence to Edge ID sequence
     */
    getPathEdges(nodePath: string[]): string[] {
        const edgeIds: string[] = []

        for (let i = 0; i < nodePath.length - 1; i++) {
            const u = nodePath[i]
            const v = nodePath[i + 1]

            const edge = this.graph.edges.find(
                (e) => e.source === u && e.target === v
            )

            if (edge) edgeIds.push(edge.id)
        }

        return edgeIds
    }
}
