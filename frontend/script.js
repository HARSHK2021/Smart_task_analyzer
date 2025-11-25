const API_BASE = "http://127.0.0.1:8000/api/tasks/";

let tasks = [];
let taskIdCounter = 1;

// Cache key for localStorage
const CACHE_KEY = "smart_tasks_v1";

// DOM elements
const taskForm = document.getElementById("taskForm");
const tasksTableBody = document.querySelector("#tasksTable tbody");
const strategySelect = document.getElementById("strategy");
const analyzeBtn = document.getElementById("analyzeBtn");
const strategyDesc = document.getElementById("strategy-desc");
const topTasksList = document.getElementById("topTasks");

// Strategy descriptions
const strategyMap = {
  "smart_balance": "Balances urgency, importance, effort, and dependencies.",
  "fastest_wins": "Quick wins favored; prefers lower estimated hours.",
  "high_impact": "High importance tasks dominate the scores.",
  "deadline_driven": "Due date/urgency heavily weighted."
};
strategyDesc.textContent = strategyMap[strategySelect.value];
strategySelect.addEventListener("change", (e) => {
  strategyDesc.textContent = strategyMap[strategySelect.value];
});

// Local Storage Caching
function saveTasksToCache() {
  localStorage.setItem(CACHE_KEY, JSON.stringify(tasks));
}
function loadTasksFromCache() {
  const cached = localStorage.getItem(CACHE_KEY);
  if (cached) {
    try {
      tasks = JSON.parse(cached);
      if (tasks.length > 0) {
        const maxId = Math.max(...tasks.map(t => parseInt((t.id || "T0").replace("T","")) || 0));
        taskIdCounter = maxId + 1;
      }
    } catch (err) { tasks = []; }
  }
}
loadTasksFromCache();

// Task Form Handler
taskForm.addEventListener("submit", e => {
  e.preventDefault();

  const title = e.target.title.value.trim();
  const due_date = e.target.due_date.value;
  const estimated_hours = parseFloat(e.target.estimated_hours.value);
  const importance = parseInt(e.target.importance.value);
  const dependenciesStr = e.target.dependencies.value.trim();
  const dependencies = dependenciesStr
    ? dependenciesStr.split(",").map(d => d.trim())
    : [];

  if (!title || !due_date || !estimated_hours || !importance) {
    alert("Please fill all required fields.");
    return;
  }

  const newTask = {
    id: "T" + taskIdCounter++,
    title,
    due_date,
    estimated_hours,
    importance,
    dependencies,
  };
  tasks.push(newTask);
  saveTasksToCache();
  renderTasks(tasks);

  e.target.reset();
  document.getElementById("title").focus();
});

// Delete a single task
function deleteTask(index) {
  tasks.splice(index, 1);
  saveTasksToCache();
  renderTasks(tasks);
}

// Render Top 3 Recommended Tasks
function renderTopTasks(taskList) {
  topTasksList.innerHTML = "";
  const sorted = [...taskList]
    .filter(t => typeof t.score === "number")
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (sorted.length === 0) {
    topTasksList.innerHTML = `<li>No recommendations yet. Analyze first!</li>`;
    return;
  }
  sorted.forEach((task, idx) => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="material-icons">star</span> <b>#${idx+1}</b> ${task.title} <span style="font-size:0.85em;">(${task.priority_label})</span>`;
    topTasksList.appendChild(li);
  });
}

// Render Tasks Table
function renderTasks(taskList) {
  tasksTableBody.innerHTML = "";
  taskList.forEach((task, i) => {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${task.id || ""}</td>
      <td>${task.title}</td>
      <td>${task.due_date}</td>
      <td>${task.estimated_hours}</td>
      <td>${task.importance}</td>
      <td>${(task.dependencies || []).join(", ") || "None"}</td>
      <td>${typeof task.score === "number" ? task.score.toFixed(3) : ""}</td>
      <td class="priority-${task.priority_label || ""}">${task.priority_label || ""}</td>
      <td>${task.explanation || ""}</td>
      <td><span class="material-icons" title="Delete Task" onclick="deleteTask(${i})">delete</span></td>
    `;
    tasksTableBody.appendChild(tr);
  });
  renderTopTasks(taskList);
  renderDependencyGraph(taskList);
}

// Analyze Button Handler
analyzeBtn.addEventListener("click", async () => {
  if (tasks.length === 0) {
    alert("Add some tasks first.");
    return;
  }
  const strategy = strategySelect.value;
  const payload = { tasks, strategy };

  try {
    const response = await fetch(API_BASE + "analyze/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      alert("Error analyzing tasks: " + response.status);
      return;
    }
    const data = await response.json();
    tasks = data.tasks;
    saveTasksToCache();
    renderTasks(tasks);
  } catch (err) {
    alert("Failed to fetch: " + err.message);
  }
});

// Dependency Graph Visualization
function renderDependencyGraph(tasks) {
  let elements = [];
  // Ensure each task is only one node, and only draw edges to valid existing IDs.
  const taskIDs = new Set(tasks.map(t => t.id));
  tasks.forEach(task => {
    elements.push({
      data: { id: task.id, label: `${task.title} (${task.id})` }
    });
    (task.dependencies || []).forEach(dep => {
      if (taskIDs.has(dep)) {
        elements.push({
          data: { source: dep, target: task.id }
        });
      }
    });
  });

  if (window.cy) window.cy.destroy();

  window.cy = cytoscape({
    container: document.getElementById('cy'),
    elements,
    style: [
      {
        selector: 'node',
        style: {
          'background-color': '#5468ff',
          'label': 'data(label)',
          'color': '#fff',
          'font-size': '15px',
          'text-valign': 'center',
          'text-halign': 'center',
          'width': '36px',
          'height': '36px',
          'border-width': 3,
          'border-color': '#8eb6ff'
        }
      },
      {
        selector: 'edge',
        style: {
          'width': 3,
          'line-color': '#ffe882',
          'target-arrow-color': '#ffe882',
          'target-arrow-shape': 'triangle',
          'arrow-scale': 1.5,
          'curve-style': 'bezier',
        }
      }
    ],
    layout: {
      name: 'breadthfirst',
      directed: true,
      padding: 18,
      spacingFactor: 1.2,
    }
  });
}

// On load, render everything
renderTasks(tasks);

// Expose for icon delete
window.deleteTask = deleteTask;
