import { sample, simulate } from "./coding.js";
export const programs = {
  "C++":
    "#include <iostream>\n#include <queue>\n#include <vector>\nusing namespace std;\n\nint main() {\n    int n, m, k;\n    if (!(cin >> n >> m >> k)) return 0;\n    vector<vector<int>> adj(n + 1);\n    for (int i = 0; i < m; ++i) {\n        int u, v;\n        cin >> u >> v;\n        adj[u].push_back(v);\n        adj[v].push_back(u);\n    }\n\n    vector<int> dist(n + 1, -1);\n    queue<int> q;\n    // Seed every source before visiting any neighbor.\n    for (int i = 0; i < k; ++i) {\n        int s;\n        cin >> s;\n        if (dist[s] != -1) continue;\n        dist[s] = 0;\n        q.push(s);\n    }\n\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        for (int v : adj[u]) {\n            if (dist[v] != -1) continue;\n            dist[v] = dist[u] + 1;\n            q.push(v);\n        }\n    }\n    for (int v = 1; v <= n; ++v)\n        cout << dist[v] << (v == n ? '\\n' : ' ');\n}",
  Python:
    "import sys\nfrom collections import deque\n\ndata = iter(map(int, sys.stdin.buffer.read().split()))\nn, m, k = next(data), next(data), next(data)\nadj = [[] for _ in range(n + 1)]\nfor _ in range(m):\n    u, v = next(data), next(data)\n    adj[u].append(v)\n    adj[v].append(u)\n\ndist = [-1] * (n + 1)\nq = deque()\n# Seed every source before expanding the first layer.\nfor _ in range(k):\n    s = next(data)\n    if dist[s] == -1:\n        dist[s] = 0\n        q.append(s)\n\nwhile q:\n    u = q.popleft()\n    for v in adj[u]:\n        if dist[v] == -1:\n            dist[v] = dist[u] + 1\n            q.append(v)\n\nprint(*dist[1:])",
  JavaScript:
    'const data = require("node:fs").readFileSync(0, "utf8")\n  .trim().split(/\\s+/).map(Number);\nconst [n, m, k] = data;\nlet i = 3;\nconst adj = Array.from({length: n + 1}, () => []);\nfor (let e = 0; e < m; e++) {\n  const u = data[i++], v = data[i++];\n  adj[u].push(v);\n  adj[v].push(u);\n}\nconst dist = Array(n + 1).fill(-1);\nconst q = [];\nfor (let j = 0; j < k; j++) {\n  const s = data[i++];\n  if (dist[s] !== -1) continue;\n  dist[s] = 0;\n  q.push(s);\n}\n// A head pointer avoids shifting the entire array.\nfor (let head = 0; head < q.length; head++) {\n  const u = q[head];\n  for (const v of adj[u]) {\n    if (dist[v] !== -1) continue;\n    dist[v] = dist[u] + 1;\n    q.push(v);\n  }\n}\nconsole.log(dist.slice(1).join(" "));',
  Java: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n        int n = in.nextInt(), m = in.nextInt(), k = in.nextInt();\n        List<List<Integer>> adj = new ArrayList<>();\n        for (int i = 0; i <= n; i++) adj.add(new ArrayList<>());\n        for (int i = 0; i < m; i++) {\n            int u = in.nextInt(), v = in.nextInt();\n            adj.get(u).add(v);\n            adj.get(v).add(u);\n        }\n        int[] dist = new int[n + 1];\n        Arrays.fill(dist, -1);\n        Queue<Integer> q = new ArrayDeque<>();\n        for (int i = 0; i < k; i++) {\n            int s = in.nextInt();\n            if (dist[s] != -1) continue;\n            dist[s] = 0;\n            q.add(s);\n        }\n        while (!q.isEmpty()) {\n            int u = q.remove();\n            for (int v : adj.get(u)) {\n                if (dist[v] != -1) continue;\n                dist[v] = dist[u] + 1;\n                q.add(v);\n            }\n        }\n        StringJoiner out = new StringJoiner(" ");\n        for (int i = 1; i <= n; i++) out.add(String.valueOf(dist[i]));\n        System.out.println(out);\n    }\n}',
};
export function bfsExample(language) {
  return {
    language,
    builtin: true,
    title: "Multi-source BFS",
    code: programs[language],
    idea: "Find the distance to the nearest source in an undirected, unweighted graph. Enqueue all sources at distance zero before starting BFS. The queue expands in layers, so the first visit gives the shortest distance.",
    format:
      "Read n m k, then m undirected edges, then k sources. Vertices are numbered 1 to n. Print each distance in vertex order, using −1 for unreachable vertices.",
    input: sample,
    output: simulate(sample).at(-1).dist.join(" "),
    steps: [
      "Start with 1 and 5 in the queue.",
      "Visit 1 and 5. Vertices 2, 4 and 6 get distance 1.",
      "Vertex 3 is two edges from either source. Vertex 7 is isolated.",
    ],
    complexity:
      "Time O(n + m + k), space O(n + m) including the graph, assuming k ≤ n.",
    pitfall:
      "Mark a vertex when you enqueue it. Otherwise equal-length paths may add it more than once.",
  };
}
