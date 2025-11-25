from datetime import date
from collections import defaultdict, deque

class TaskNode:
    def __init__(self, raw):
        self.raw = raw
        self.id = raw.get("id") or raw["title"]
        self.dependencies = raw.get("dependencies") or []
        self.urgency = 0.0
        self.effort = 0.0
        self.importance = float(raw.get("importance", 5))
        self.dependency_influence = 0.0
        self.score = 0.0
        self.priority_label = "Medium"
        self.explanation = ""
        self.has_cycle = False

def compute_urgency(due_date: date, today: date) -> float:
    delta_days = (due_date - today).days
    if delta_days < 0:
        return 2.0 + min(5.0, abs(delta_days) * 0.2)
    if delta_days == 0:
        return 2.0
    return max(0.2, 2.0 / (delta_days + 1))

def compute_effort_score(estimated_hours: float) -> float:
    hours = max(0.1, min(estimated_hours, 40.0))
    return 1.5 / hours

def build_dependency_graph(tasks):
    graph = defaultdict(list)
    indegree = defaultdict(int)
    id_to_node = {}

    for t in tasks:
        node = TaskNode(t)
        id_to_node[node.id] = node

    for node in id_to_node.values():
        for dep_id in node.dependencies:
            if dep_id in id_to_node:
                graph[dep_id].append(node.id)
                indegree[node.id] += 1

    return id_to_node, graph, indegree

def detect_cycles(id_to_node, graph, indegree):
    q = deque([nid for nid, deg in indegree.items() if deg == 0])
    visited = set(q)

    while q:
        curr = q.popleft()
        for nxt in graph.get(curr, []):
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                visited.add(nxt)
                q.append(nxt)

    all_ids = set(id_to_node.keys())
    cycle_nodes = all_ids - visited
    for nid in cycle_nodes:
        id_to_node[nid].has_cycle = True

    return cycle_nodes

def compute_dependency_influence(id_to_node, graph):
    dependents_count = {nid: 0 for nid in id_to_node.keys()}
    for src, targets in graph.items():
        for t in targets:
            dependents_count[src] += 1

    max_count = max(dependents_count.values()) if dependents_count else 1
    for nid, node in id_to_node.items():
        node.dependency_influence = dependents_count[nid] / max_count if max_count else 0.0

def score_fastest_wins(node: TaskNode) -> float:
    return 0.6 * node.effort + 0.2 * node.urgency + 0.2 * (node.importance / 10.0)

def score_high_impact(node: TaskNode) -> float:
    return 0.7 * (node.importance / 10.0) + 0.3 * node.urgency

def score_deadline_driven(node: TaskNode) -> float:
    return 0.8 * node.urgency + 0.2 * (node.importance / 10.0)

def score_smart_balance(node: TaskNode) -> float:
    return (
        0.35 * node.urgency
        + 0.35 * (node.importance / 10.0)
        + 0.15 * node.effort
        + 0.15 * node.dependency_influence
    )

def label_priority(score: float) -> str:
    if score >= 1.2:
        return "High"
    if score >= 0.6:
        return "Medium"
    return "Low"

def build_explanation(node: TaskNode, strategy: str) -> str:
    parts = []

    parts.append(f"Importance {int(node.importance)}/10.")
    if node.urgency > 1.5:
        parts.append("Highly time-sensitive or overdue.")
    elif node.urgency > 0.8:
        parts.append("Due soon.")
    else:
        parts.append("Not very time-sensitive.")

    if node.effort > 0.4:
        parts.append("Quick to complete (low effort).")
    else:
        parts.append("Requires significant effort.")

    if node.dependency_influence > 0.5:
        parts.append("Unblocks many other tasks.")
    elif node.dependency_influence > 0:
        parts.append("Unblocks at least one other task.")

    if node.has_cycle:
        parts.append("Warning: involved in a circular dependency.")

    if strategy == "fastest_wins":
        parts.append("Prioritized mainly as a quick win.")
    elif strategy == "high_impact":
        parts.append("Prioritized mainly for high impact.")
    elif strategy == "deadline_driven":
        parts.append("Prioritized mainly due to its deadline.")
    else:
        parts.append("Prioritized by balancing impact, urgency, effort, and dependencies.")

    return " ".join(parts)

def analyze_tasks(raw_tasks, strategy: str):
    today = date.today()
    id_to_node, graph, indegree = build_dependency_graph(raw_tasks)
    cycle_nodes = detect_cycles(id_to_node, graph, indegree)
    compute_dependency_influence(id_to_node, graph)

    strategy_map = {
        "fastest_wins": score_fastest_wins,
        "high_impact": score_high_impact,
        "deadline_driven": score_deadline_driven,
        "smart_balance": score_smart_balance,
    }
    scorer = strategy_map.get(strategy, score_smart_balance)

    results = []
    for node in id_to_node.values():
        due_date = node.raw["due_date"]
        est_hours = float(node.raw.get("estimated_hours", 2.0))

        node.urgency = compute_urgency(due_date, today)
        node.effort = compute_effort_score(est_hours)
        node.score = scorer(node)
        node.priority_label = label_priority(node.score)
        node.explanation = build_explanation(node, strategy)

        result = {
            **node.raw,
            "id": node.id,
            "score": round(node.score, 3),
            "priority_label": node.priority_label,
            "explanation": node.explanation,
        }
        if node.has_cycle:
            result["cycle_warning"] = True
        results.append(result)

    results.sort(key=lambda x: x["score"], reverse=True)
    return results, list(cycle_nodes)
