import { standardBfs, multi } from "./coding.js";
export function lessonVariant(item) {
  const task = item.title + " " + (item.exercise || "");
  if (
    multi(task) &&
    /fire/i.test(task) &&
    /grid/i.test(task) &&
    /0.{0,30}open.{0,30}1.{0,30}wall.{0,30}2.{0,35}fire/i.test(task) &&
    /distance matrix/i.test(task) &&
    !/diagonal|eight directions/i.test(task)
  )
    return "fire";
  if (
    standardBfs(task) &&
    !item.code &&
    !/single.source|varying|weights|times?|boundaries|simulation/i.test(task)
  )
    return "graph";
  return "custom";
}
export const fireExample = {
  language: "C++",
  builtin: true,
  grid: true,
  title: "Multi-source BFS · Fire spread",
  idea: "Put every fire source in one queue at minute 0. Each minute, fire spreads to adjacent open cells above, below, left and right. A wall blocks the spread.",
  code: "#include <algorithm>\n#include <iostream>\n#include <queue>\n#include <utility>\n#include <vector>\nusing namespace std;\n\nint main() {\n    int n, m;\n    if (!(cin >> n >> m) || n <= 0 || m <= 0) return 0;\n    vector<vector<int>> grid(n, vector<int>(m));\n    vector<vector<int>> dist(n, vector<int>(m, -1));\n    queue<pair<int, int>> q;\n\n    // Start every fire at minute zero.\n    for (int r = 0; r < n; ++r) {\n        for (int c = 0; c < m; ++c) {\n            cin >> grid[r][c];\n            if (grid[r][c] == 2) {\n                dist[r][c] = 0;\n                q.push({r, c});\n            }\n        }\n    }\n\n    const int dr[] = {-1, 1, 0, 0};\n    const int dc[] = {0, 0, -1, 1};\n    int minutes = 0;\n    while (!q.empty()) {\n        auto [r, c] = q.front();\n        q.pop();\n        for (int i = 0; i < 4; ++i) {\n            int x = r + dr[i], y = c + dc[i];\n            if (x < 0 || x >= n || y < 0 || y >= m) continue;\n            if (grid[x][y] != 0 || dist[x][y] != -1) continue;\n            dist[x][y] = dist[r][c] + 1;\n            minutes = max(minutes, dist[x][y]);\n            q.push({x, y});\n        }\n    }\n\n    // Only reachable empty cells contribute to the time.\n    cout << minutes << '\\n';\n    for (const auto& row : dist) {\n        for (int c = 0; c < m; ++c)\n            cout << row[c] << (c + 1 == m ? '\\n' : ' ');\n    }\n}",
  format:
    "Enter N and M, followed by the grid. Use 0 for open space, 1 for a wall and 2 for fire. Print the time to reach every reachable open cell, then the distance matrix. Walls and unreachable cells both print −1. If no open cell is reached, the time is 0.",
  input: "3 3\n2 0 0\n0 1 0\n0 0 2",
  output: "2\n0 1 2\n1 -1 1\n2 1 0",
  steps: [
    "Minute 0 · Seed the top-left and bottom-right corners.",
    "Minute 1 · Their four open neighbors catch fire. The center wall stays blocked.",
    "Minute 2 · The remaining two corners are reached. The largest distance is 2.",
  ],
  complexity:
    "O(N × M) time and space. Each reachable cell enters the queue once.",
  pitfall: "Keep walls out of the queue. Only enqueue unvisited open cells.",
};
