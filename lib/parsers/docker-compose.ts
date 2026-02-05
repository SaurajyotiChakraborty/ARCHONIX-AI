import yaml from "js-yaml"
import { v4 as uuidv4 } from "uuid"
import { type GraphData, type GraphNode, NodeType, type GraphEdge, EdgeType } from "../graph/types"

interface DockerCompose {
    version?: string
    services?: Record<string, DockerService>
    volumes?: Record<string, any>
    networks?: Record<string, any>
}

interface DockerService {
    image?: string
    ports?: string[]
    environment?: string[] | Record<string, string>
    depends_on?: string[] | Record<string, any>
    volumes?: string[]
    networks?: string[]
    deploy?: {
        resources?: {
            limits?: {
                cpus?: string
                memory?: string
            }
        }
    }
}

export function parseDockerCompose(content: string): GraphData {
    let parsed: DockerCompose
    try {
        parsed = yaml.load(content) as DockerCompose
    } catch (e) {
        throw new Error("Invalid Docker Compose YAML")
    }

    const graph: GraphData = {
        nodes: [],
        edges: [],
    }

    if (!parsed.services) return graph

    const serviceToId = new Map<string, string>()

    // 1. Create Nodes for Services
    for (const [serviceName, service] of Object.entries(parsed.services)) {
        const id = uuidv4()
        serviceToId.set(serviceName, id)

        const type = inferNodeType(service.image || serviceName)
        
        const envVars = Array.isArray(service.environment) 
            ? service.environment.reduce((acc, curr) => {
                const [k, v] = curr.split("=")
                acc[k] = v || ""
                return acc
            }, {} as Record<string, string>)
            : (service.environment as Record<string, string>)

        const node: GraphNode = {
            id,
            name: serviceName,
            type,
            metadata: {
                image: service.image,
                ports: service.ports,
                envVars,
                replicas: 1, // Default
            },
            resources: {
                cpu: service.deploy?.resources?.limits?.cpus,
                memory: service.deploy?.resources?.limits?.memory,
            }
        }
        graph.nodes.push(node)
    }

    // 2. Create Nodes for Volumes (Explicit Top-level Volumes)
    if (parsed.volumes) {
        for (const volName of Object.keys(parsed.volumes)) {
            const id = uuidv4()
            serviceToId.set(volName, id) // Treat volume names as addressable
            graph.nodes.push({
                id,
                name: volName,
                type: NodeType.Storage,
            })
        }
    }

    // 3. Create Edges
    for (const [serviceName, service] of Object.entries(parsed.services)) {
        const sourceId = serviceToId.get(serviceName)!

        // depends_on edges
        if (service.depends_on) {
            const deps = Array.isArray(service.depends_on) 
                ? service.depends_on 
                : Object.keys(service.depends_on)
            
            for (const dep of deps) {
                const targetId = serviceToId.get(dep)
                if (targetId) {
                    graph.edges.push({
                        id: uuidv4(),
                        source: sourceId,
                        target: targetId,
                        type: EdgeType.Dependency,
                        label: "depends_on"
                    })
                }
            }
        }

        // Volume edges
        if (service.volumes) {
            for (const vol of service.volumes) {
                // Determine if it's a named volume or host path
                const [volSource] = vol.split(":")
                // Check if it matches a top-level volume
                if (parsed.volumes && parsed.volumes[volSource]) {
                    const targetId = serviceToId.get(volSource)
                    if (targetId) {
                        graph.edges.push({
                            id: uuidv4(),
                            source: sourceId,
                            target: targetId,
                            type: EdgeType.Data,
                            label: "mounts"
                        })
                    }
                }
            }
        }
    }

    return graph
}

function inferNodeType(imageOrName: string): NodeType {
    const s = imageOrName.toLowerCase()
    
    if (s.includes("postgres") || s.includes("mysql") || s.includes("mongo") || s.includes("cassandra") || s.includes("db")) {
        return NodeType.Database
    }
    if (s.includes("redis") || s.includes("memcached")) {
        return NodeType.Cache
    }
    if (s.includes("nginx") || s.includes("haproxy") || s.includes("traefik")) {
        return NodeType.LoadBalancer
    }
    if (s.includes("rabbitmq") || s.includes("kafka") || s.includes("sqs")) {
        return NodeType.Queue
    }
    return NodeType.Service
}
