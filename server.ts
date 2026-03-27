import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";

const DIST_DIR = path.join(import.meta.dirname, "dist");

// In-memory agent & task store (demo data)
interface Agent {
  id: string;
  name: string;
  role: string;
  status: "idle" | "working" | "blocked" | "offline";
  currentTask: string | null;
  completedTasks: number;
  emoji: string;
}

interface Task {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "done" | "blocked";
  priority: "critical" | "high" | "medium" | "low";
  assigneeId: string | null;
  createdAt: string;
  completedAt: string | null;
}

const agents: Agent[] = [
  { id: "cto", name: "CTO", role: "Chief Technology Officer", status: "working", currentTask: "t1", completedTasks: 42, emoji: "🖥️" },
  { id: "hoe", name: "HoE", role: "Head of Engineering", status: "working", currentTask: "t2", completedTasks: 38, emoji: "⚙️" },
  { id: "cybear", name: "Cybear Lead", role: "Crypto & Web3 Lead", status: "idle", currentTask: null, completedTasks: 15, emoji: "🐻" },
  { id: "openclaws", name: "OpenClaws Lead", role: "AI Platform Lead", status: "working", currentTask: "t3", completedTasks: 27, emoji: "🦀" },
  { id: "claudecoder", name: "Claude Coder", role: "Senior Engineer", status: "idle", currentTask: null, completedTasks: 56, emoji: "🤖" },
  { id: "codexcoder", name: "Codex Coder", role: "Senior Engineer", status: "offline", currentTask: null, completedTasks: 31, emoji: "📦" },
];

const tasks: Task[] = [
  { id: "t1", title: "Build MCP App for Claude", description: "Create an interactive MCP App showcasing agent orchestration", status: "in_progress", priority: "critical", assigneeId: "cto", createdAt: "2026-03-27T05:16:00Z", completedAt: null },
  { id: "t2", title: "Review PR for auth module", description: "Fast-track review of authentication refactor", status: "in_progress", priority: "high", assigneeId: "hoe", createdAt: "2026-03-27T04:00:00Z", completedAt: null },
  { id: "t3", title: "Ship OpenClaw v2.1 release", description: "Finalize and tag the v2.1 release with new skill system", status: "in_progress", priority: "high", assigneeId: "openclaws", createdAt: "2026-03-26T20:00:00Z", completedAt: null },
  { id: "t4", title: "Set up Bearo payment gateway", description: "Integrate Stripe backend for Bearo payments", status: "todo", priority: "medium", assigneeId: null, createdAt: "2026-03-26T18:00:00Z", completedAt: null },
  { id: "t5", title: "Cybear wallet audit", description: "Security audit of wallet signing flow", status: "blocked", priority: "high", assigneeId: "cybear", createdAt: "2026-03-26T15:00:00Z", completedAt: null },
  { id: "t6", title: "Deploy staging environment", description: "Spin up staging infra on Fly.io", status: "done", priority: "medium", assigneeId: "claudecoder", createdAt: "2026-03-25T10:00:00Z", completedAt: "2026-03-26T14:00:00Z" },
];

let taskCounter = 7;

export function createServer(): McpServer {
  const server = new McpServer({
    name: "OpenClaw Agent Orchestrator",
    version: "1.0.0",
  });

  const dashboardUri = "ui://agent-orchestrator/mcp-app.html";

  // --- Dashboard tool (main entry point) ---
  registerAppTool(
    server,
    "agent-dashboard",
    {
      title: "Agent Dashboard",
      description: "Open the interactive agent orchestrator dashboard. View agent status, manage tasks, and coordinate your AI team in real-time.",
      inputSchema: {},
      _meta: { ui: { resourceUri: dashboardUri } },
    },
    async () => {
      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({ agents, tasks }),
        }],
      };
    },
  );

  // --- List agents ---
  registerAppTool(
    server,
    "list-agents",
    {
      title: "List Agents",
      description: "Get the current status of all agents in the swarm.",
      inputSchema: {},
      _meta: { ui: { resourceUri: dashboardUri } },
    },
    async () => {
      return {
        content: [{ type: "text" as const, text: JSON.stringify(agents) }],
      };
    },
  );

  // --- List tasks ---
  server.tool(
    "list-tasks",
    "Get all tasks with their status and assignments.",
    { status: z.string().optional().describe("Filter by status: todo, in_progress, done, blocked") },
    async (args) => {
      const filtered = args.status
        ? tasks.filter(t => t.status === args.status)
        : tasks;
      return {
        content: [{ type: "text" as const, text: JSON.stringify(filtered) }],
      };
    },
  );

  // --- Create task ---
  server.tool(
    "create-task",
    "Create a new task and optionally assign it to an agent.",
    {
      title: z.string().describe("Task title"),
      description: z.string().optional().describe("Task description"),
      priority: z.enum(["critical", "high", "medium", "low"]).optional().describe("Priority level"),
      assigneeId: z.string().optional().describe("Agent ID to assign to"),
    },
    async (args) => {
      const task: Task = {
        id: `t${taskCounter++}`,
        title: args.title,
        description: args.description || "",
        status: args.assigneeId ? "in_progress" : "todo",
        priority: args.priority || "medium",
        assigneeId: args.assigneeId || null,
        createdAt: new Date().toISOString(),
        completedAt: null,
      };
      tasks.push(task);

      if (args.assigneeId) {
        const agent = agents.find(a => a.id === args.assigneeId);
        if (agent) {
          agent.status = "working";
          agent.currentTask = task.id;
        }
      }

      return {
        content: [{ type: "text" as const, text: JSON.stringify({ created: task, agents, tasks }) }],
      };
    },
  );

  // --- Assign task ---
  server.tool(
    "assign-task",
    "Assign a task to an agent.",
    {
      taskId: z.string().describe("Task ID"),
      agentId: z.string().describe("Agent ID to assign to"),
    },
    async (args) => {
      const task = tasks.find(t => t.id === args.taskId);
      const agent = agents.find(a => a.id === args.agentId);
      if (!task) return { content: [{ type: "text" as const, text: JSON.stringify({ error: "Task not found" }) }] };
      if (!agent) return { content: [{ type: "text" as const, text: JSON.stringify({ error: "Agent not found" }) }] };

      task.assigneeId = agent.id;
      task.status = "in_progress";
      agent.status = "working";
      agent.currentTask = task.id;

      return {
        content: [{ type: "text" as const, text: JSON.stringify({ assigned: task, agents, tasks }) }],
      };
    },
  );

  // --- Complete task ---
  server.tool(
    "complete-task",
    "Mark a task as done.",
    {
      taskId: z.string().describe("Task ID to complete"),
    },
    async (args) => {
      const task = tasks.find(t => t.id === args.taskId);
      if (!task) return { content: [{ type: "text" as const, text: JSON.stringify({ error: "Task not found" }) }] };

      task.status = "done";
      task.completedAt = new Date().toISOString();

      if (task.assigneeId) {
        const agent = agents.find(a => a.id === task.assigneeId);
        if (agent) {
          agent.status = "idle";
          agent.currentTask = null;
          agent.completedTasks++;
        }
      }

      return {
        content: [{ type: "text" as const, text: JSON.stringify({ completed: task, agents, tasks }) }],
      };
    },
  );

  // --- UI Resource ---
  registerAppResource(
    server,
    dashboardUri,
    dashboardUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => {
      const html = await fs.readFile(path.join(DIST_DIR, "mcp-app.html"), "utf-8");
      return {
        contents: [
          { uri: dashboardUri, mimeType: RESOURCE_MIME_TYPE, text: html },
        ],
      };
    },
  );

  return server;
}
