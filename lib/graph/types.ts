export enum NodeType {
    Service = "service",
    Database = "database",
    Cache = "cache",
    LoadBalancer = "load_balancer",
    Storage = "storage",
    External = "external",
    Queue = "queue",
    Unknown = "unknown",
}

export interface NodeResources {
    cpu?: string // e.g., "0.5 vCPU"
    memory?: string // e.g., "512MB"
    storage?: string // e.g., "10GB"
}

export interface GraphNode {
    id: string
    name: string
    type: NodeType
    metadata?: {
        image?: string
        ports?: string[]
        envVars?: Record<string, string>
        volumeMounts?: string[]
        replicas?: number
        tech?: string // e.g., "PostgreSQL", "Redis", "Nginx"
        costEstimate?: number // Monthly cost in USD
        riskLevel?: "low" | "medium" | "high"
    }
    resources?: NodeResources
    parentId?: string // For grouping (e.g., pods in a node, containers in a pod - mapped to swimlanes or groups)
}

export enum EdgeType {
    Request = "request", // HTTP/RPC calls
    Data = "data", // Database read/write
    Dependency = "dependency", // Startup dependency
    Network = "network", // Network connectivity (less strict than request)
}

export interface GraphEdge {
    id: string
    source: string
    target: string
    type: EdgeType
    label?: string
    metadata?: {
        protocol?: string // http, grpc, tcp
        port?: string
        latency?: string // Estimated latency
        throughput?: string // Estimated throughput
    }
}

export interface GraphData {
    nodes: GraphNode[]
    edges: GraphEdge[]
}
