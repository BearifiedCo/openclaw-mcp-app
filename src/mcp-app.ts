import { App } from "@modelcontextprotocol/ext-apps";

// Types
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

interface DashboardData {
  agents: Agent[];
  tasks: Task[];
}

// State
let agents: Agent[] = [];
let tasks: Task[] = [];
let activeFilter = "all";

// DOM elements
const statsBar = document.getElementById("stats-bar")!;
const agentsGrid = document.getElementById("agents-grid")!;
const taskFilters = document.getElementById("task-filters")!;
const taskList = document.getElementById("task-list")!;
const newTitle = document.getElementById("new-title") as HTMLInputElement;
const newDesc = document.getElementById("new-desc") as HTMLInputElement;
const newPriority = document.getElementById("new-priority") as HTMLSelectElement;
const newAssignee = document.getElementById("new-assignee") as HTMLSelectElement;
const createBtn = document.getElementById("create-btn")!;

// Create MCP App
const app = new App({ name: "OpenClaw Agent Orchestrator", version: "1.0.0" });

// Parse tool results
function parseData(result: { content?: Array<{ type: string; text?: string }> }): DashboardData | null {
  const text = result.content?.find(c => c.type === "text")?.text;
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    // Handle wrapped responses (created, assigned, completed)
    if (parsed.agents && parsed.tasks) return parsed;
    if (parsed.created) return { agents: parsed.agents, tasks: parsed.tasks };
    if (parsed.assigned) return { agents: parsed.agents, tasks: parsed.tasks };
    if (parsed.completed) return { agents: parsed.agents, tasks: parsed.tasks };
    return null;
  } catch {
    return null;
  }
}

// Render stats
function renderStats() {
  const working = agents.filter(a => a.status === "working").length;
  const inProgress = tasks.filter(t => t.status === "in_progress").length;
  const completed = tasks.filter(t => t.status === "done").length;
  const blocked = tasks.filter(t => t.status === "blocked").length;

  statsBar.innerHTML = `
    <div class="stat-card">
      <div class="value" style="color: var(--green);">${working}</div>
      <div class="label">Agents Active</div>
    </div>
    <div class="stat-card">
      <div class="value" style="color: var(--blue);">${inProgress}</div>
      <div class="label">In Progress</div>
    </div>
    <div class="stat-card">
      <div class="value" style="color: var(--yellow);">${completed}</div>
      <div class="label">Completed</div>
    </div>
    <div class="stat-card">
      <div class="value" style="color: ${blocked > 0 ? 'var(--red)' : 'var(--text-dim)'};">${blocked}</div>
      <div class="label">Blocked</div>
    </div>
  `;
}

// Render agent cards
function renderAgents() {
  agentsGrid.innerHTML = agents.map(agent => {
    const task = agent.currentTask ? tasks.find(t => t.id === agent.currentTask) : null;
    return `
      <div class="agent-card" data-agent-id="${agent.id}">
        <div class="agent-header">
          <span class="agent-emoji">${agent.emoji}</span>
          <div>
            <div class="agent-name">${agent.name}</div>
            <div class="agent-role">${agent.role}</div>
          </div>
          <span class="status-dot ${agent.status}" title="${agent.status}"></span>
        </div>
        ${task ? `<div style="font-size: 0.75em; color: var(--accent); margin-top: 4px;">▸ ${task.title}</div>` : ''}
        <div class="agent-stats">
          <span>${agent.completedTasks} tasks done</span>
          <span>${agent.status}</span>
        </div>
      </div>
    `;
  }).join("");
}

// Render filters
function renderFilters() {
  const counts: Record<string, number> = {
    all: tasks.length,
    in_progress: tasks.filter(t => t.status === "in_progress").length,
    todo: tasks.filter(t => t.status === "todo").length,
    blocked: tasks.filter(t => t.status === "blocked").length,
    done: tasks.filter(t => t.status === "done").length,
  };

  taskFilters.innerHTML = Object.entries(counts).map(([key, count]) => `
    <button class="filter-btn ${activeFilter === key ? 'active' : ''}" data-filter="${key}">
      ${key === "all" ? "All" : key === "in_progress" ? "In Progress" : key.charAt(0).toUpperCase() + key.slice(1)} (${count})
    </button>
  `).join("");

  taskFilters.querySelectorAll(".filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      activeFilter = (btn as HTMLElement).dataset.filter!;
      renderFilters();
      renderTasks();
    });
  });
}

// Render task list
function renderTasks() {
  const filtered = activeFilter === "all" ? tasks : tasks.filter(t => t.status === activeFilter);

  taskList.innerHTML = filtered.map(task => {
    const agent = task.assigneeId ? agents.find(a => a.id === task.assigneeId) : null;
    const showComplete = task.status !== "done";
    const showAssign = !task.assigneeId;

    return `
      <div class="task-item" data-task-id="${task.id}">
        <div class="priority-indicator ${task.priority}"></div>
        <div class="task-info">
          <div class="task-title">${task.title}</div>
          <div class="task-meta">
            <span>${task.priority}</span>
            ${agent ? `<span>${agent.emoji} ${agent.name}</span>` : '<span>Unassigned</span>'}
          </div>
        </div>
        <span class="task-status ${task.status}">${task.status.replace('_', ' ')}</span>
        <div class="task-actions">
          ${showComplete ? `<button class="action-btn complete" data-action="complete" data-task-id="${task.id}">✓</button>` : ''}
          ${showAssign ? `<button class="action-btn" data-action="assign" data-task-id="${task.id}">→</button>` : ''}
        </div>
      </div>
    `;
  }).join("") || '<div style="text-align:center; color: var(--text-dim); padding: 20px;">No tasks match this filter</div>';

  // Wire action buttons
  taskList.querySelectorAll("[data-action=complete]").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const taskId = (btn as HTMLElement).dataset.taskId!;
      const result = await app.callServerTool({ name: "complete-task", arguments: { taskId } });
      const data = parseData(result);
      if (data) {
        agents = data.agents;
        tasks = data.tasks;
        renderAll();
      }
    });
  });

  taskList.querySelectorAll("[data-action=assign]").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const taskId = (btn as HTMLElement).dataset.taskId!;
      // Pick first idle agent
      const idleAgent = agents.find(a => a.status === "idle");
      if (!idleAgent) return;
      const result = await app.callServerTool({
        name: "assign-task",
        arguments: { taskId, agentId: idleAgent.id },
      });
      const data = parseData(result);
      if (data) {
        agents = data.agents;
        tasks = data.tasks;
        renderAll();
      }
    });
  });
}

// Update assignee dropdown
function updateAssigneeDropdown() {
  newAssignee.innerHTML = '<option value="">Unassigned</option>' +
    agents.map(a => `<option value="${a.id}">${a.emoji} ${a.name}</option>`).join("");
}

// Render everything
function renderAll() {
  renderStats();
  renderAgents();
  renderFilters();
  renderTasks();
  updateAssigneeDropdown();
}

// Handle initial tool result
app.ontoolresult = (result) => {
  const data = parseData(result);
  if (data) {
    agents = data.agents;
    tasks = data.tasks;
    renderAll();
  }
};

// Create task button
createBtn.addEventListener("click", async () => {
  const title = newTitle.value.trim();
  if (!title) return;

  const args: Record<string, string> = { title };
  if (newDesc.value.trim()) args.description = newDesc.value.trim();
  args.priority = newPriority.value;
  if (newAssignee.value) args.assigneeId = newAssignee.value;

  const result = await app.callServerTool({ name: "create-task", arguments: args });
  const data = parseData(result);
  if (data) {
    agents = data.agents;
    tasks = data.tasks;
    renderAll();
    newTitle.value = "";
    newDesc.value = "";
    newPriority.value = "medium";
    newAssignee.value = "";
  }
});

// Enter key on title input
newTitle.addEventListener("keydown", (e) => {
  if (e.key === "Enter") createBtn.click();
});

// Connect to host
app.connect();
