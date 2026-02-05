import yaml from "js-yaml"
import { v4 as uuidv4 } from "uuid"
import { type GraphData, type GraphNode, NodeType, type GraphEdge, EdgeType } from "../graph/types"

interface K8sObject {
    apiVersion: string
    kind: string
    metadata: {
        name: string
        labels?: Record<string, string>
        [key: string]: any
    }
    spec?: any
}

export function parseK8sYaml(content: string): GraphData {
    const graph: GraphData = {
        nodes: [],
        edges: [],
    }

    let documents: K8sObject[] = []
    try {
        documents = yaml.loadAll(content) as K8sObject[]
    } catch (e) {
        throw new Error("Invalid Kubernetes YAML")
    }

    const serviceMap = new Map<string, string>() // Service Name -> Node ID
    const deploymentMap = new Map<string, K8sObject>() // match labels
    const labelMap = new Map<string, string[]>() // "key=value" -> [NodeIDs]

    // Pass 1: Create Nodes
    for (const doc of documents) {
        if (!doc || !doc.kind) continue

        const id = uuidv4()
        const name = doc.metadata.name
        
        let type = NodeType.Unknown
        let metadata: any = {}
        let resources: any = {}

        if (doc.kind === "Deployment" || doc.kind === "StatefulSet" || doc.kind === "DaemonSet") {
            const containers = doc.spec?.template?.spec?.containers || []
            const image = containers[0]?.image || ""
            type = inferNodeType(image || name)
            metadata = {
                image,
                replicas: doc.spec?.replicas || 1,
            }
            deploymentMap.set(name, doc)
            
            // Index labels for service matching
            if (doc.spec?.template?.metadata?.labels) {
                for (const [k, v] of Object.entries(doc.spec.template.metadata.labels)) {
                    const labelKey = `${k}=${v}`
                    if (!labelMap.has(labelKey)) labelMap.set(labelKey, [])
                    labelMap.get(labelKey)?.push(id)
                }
            }

            graph.nodes.push({ id, name, type, metadata, resources })

        } else if (doc.kind === "Service") {
            // Service is an abstract node or an edge? 
            // Better to represent as a LoadBalancer node pointing to the deployment
            type = NodeType.LoadBalancer
            serviceMap.set(name, id) // Map service name to this LB node ID
            
            graph.nodes.push({ id, name: `${name}-svc`, type, metadata })
            
            // Link Service to Deployment via Selector
            const selector = doc.spec?.selector
            if (selector) {
                for (const [k, v] of Object.entries(selector)) {
                    const labelKey = `${k}=${v}`
                    const targets = labelMap.get(labelKey) || []
                    
                     // We will link them in Pass 2 or just here if possible
                     // Wait, we need to process Services AFTER Deployments to define edges?
                     // Pass 1 iterates all. So we might miss targets if they appear later in file.
                     // But loadAll loads everything.
                }
            }
        } else if (doc.kind === "Ingress") {
             type = NodeType.LoadBalancer // Or specific External/Ingress type
             graph.nodes.push({ id, name, type })
        } else if (doc.kind === "PersistentVolumeClaim") {
            type = NodeType.Storage
             graph.nodes.push({ id, name, type })
        }
    }

    // Pass 2: Create Edges (Service -> Deployment, Ingress -> Service)
    for (const doc of documents) {
        if (!doc || !doc.kind) continue
        
        // Find the node ID we created for this doc
        // This is inefficient, but okay for MVP. We should have stored map of doc->id.
        const sourceNode = graph.nodes.find(n => n.name === doc.metadata.name || n.name === `${doc.metadata.name}-svc`)
        if (!sourceNode) continue

        if (doc.kind === "Service") {
            const selector = doc.spec?.selector
            if (selector) {
                for (const [k, v] of Object.entries(selector)) {
                    const labelKey = `${k}=${v}`
                    const targets = labelMap.get(labelKey) || []
                    for (const targetId of targets) {
                        graph.edges.push({
                            id: uuidv4(),
                            source: sourceNode.id,
                            target: targetId,
                            type: EdgeType.Network, // Service routes usage
                            label: "selects"
                        })
                    }
                }
            }
        } else if (doc.kind === "Ingress") {
             const rules = doc.spec?.rules || []
             for (const rule of rules) {
                 const paths = rule.http?.paths || []
                 for (const path of paths) {
                     const svcName = path.backend?.service?.name || path.backend?.serviceName
                     if (svcName) {
                         const targetId = serviceMap.get(svcName)
                         if (targetId) {
                              graph.edges.push({
                                id: uuidv4(),
                                source: sourceNode.id,
                                target: targetId,
                                type: EdgeType.Request,
                                label: rule.host || "/"
                            })
                         }
                     }
                 }
             }
        }
    }
    
    return graph
}

function inferNodeType(imageOrName: string): NodeType {
    const s = imageOrName.toLowerCase()
    if (s.includes("postgres") || s.includes("mysql") || s.includes("mongo") || s.includes("redis")) return NodeType.Database
    if (s.includes("nginx") || s.includes("traefik")) return NodeType.LoadBalancer
    return NodeType.Service
}
