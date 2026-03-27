# 🦀 OpenClaw Agent Orchestrator — MCP App

An interactive MCP App that renders an AI agent orchestration dashboard directly inside Claude. Manage your agent swarm, create tasks, monitor progress, and coordinate workflows — all without leaving the conversation.

![Built with MCP Apps](https://img.shields.io/badge/MCP_Apps-v1.0-6c63ff)
![License](https://img.shields.io/badge/license-MIT-green)

## What It Does

- **Real-time Agent Dashboard** — See which agents are working, idle, blocked, or offline at a glance
- **Interactive Task Board** — Create, assign, and complete tasks with live status updates
- **Agent Coordination** — Assign tasks to agents directly from the UI
- **Priority Management** — Visual priority indicators (critical → low) for task triage
- **Filter & Search** — Filter tasks by status to focus on what matters

## Quick Start

### With Claude Desktop or any MCP host (stdio)

```json
{
  "mcpServers": {
    "openclaw-orchestrator": {
      "command": "npx",
      "args": ["-y", "@bearifiedco/openclaw-agent-orchestrator", "--stdio"]
    }
  }
}
```

### With HTTP transport

```bash
npm install
npm start
# Server runs at http://localhost:3001/mcp
```

Then ask Claude: **"Open the agent dashboard"** or **"Show me my agents"**

## Development

```bash
git clone https://github.com/bearifiedco/openclaw-mcp-app.git
cd openclaw-mcp-app
npm install
npm start
```

## Architecture

```
┌─────────────────────────────────────┐
│           Claude / MCP Host          │
│                                     │
│  ┌───────────────────────────────┐  │
│  │   OpenClaw Orchestrator UI    │  │
│  │   (sandboxed iframe)         │  │
│  │                               │  │
│  │  ┌─────────┐ ┌────────────┐  │  │
│  │  │ Agents  │ │ Task Board │  │  │
│  │  │ Grid    │ │ + Filters  │  │  │
│  │  └─────────┘ └────────────┘  │  │
│  │  ┌──────────────────────┐    │  │
│  │  │ Create Task Form     │    │  │
│  │  └──────────────────────┘    │  │
│  └──────────┬────────────────────┘  │
│             │ postMessage            │
│             ▼                        │
│  ┌──────────────────────────────┐   │
│  │  MCP Server (tools + data)   │   │
│  └──────────────────────────────┘   │
└─────────────────────────────────────┘
```

## Tools

| Tool | Description |
|------|-------------|
| `agent-dashboard` | Open the interactive orchestrator dashboard |
| `list-agents` | Get all agent statuses |
| `list-tasks` | Get tasks (with optional status filter) |
| `create-task` | Create a new task with priority and assignment |
| `assign-task` | Assign a task to an agent |
| `complete-task` | Mark a task as done |

## Built By

[BearifiedCo](https://bearifiedco.com) · Powered by [OpenClaw](https://github.com/openclaw/openclaw)

## License

MIT
