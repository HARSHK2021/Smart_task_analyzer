const API_BASE = "http://127.0.0.1:8000/api/tasks/";

let tasks = [];
let taskIdCounter = 1;

const taskForm = document.getElementById("taskForm");
const tasksTableBody = document.querySelector("#tasksTable tbody");
const strategySelect = document.getElementById("strategy");
const analyzeBtn = document.getElementById("analyzeBtn");
const strategyDesc = document.getElementById("strategy-desc");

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

// Task form handler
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
  renderTasks(tasks);

  taskForm.reset();
});

// Render the tasks table
function renderTasks(taskList) {
  tasksTableBody.innerHTML = "";
  taskList.forEach(task => {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${task.id || ""}</td>
      <td>${task.title}</td>
      <td>${task.due_date}</td>
      <td>${task.estimated_hours}</td>
      <td>${task.importance}</td>
      <td>${(task.dependencies || []).join(", ") || "None"}</td>
      <td>${task.score !== undefined ? task.score.toFixed(3) : ""}</td>
      <td class="priority-${task.priority_label || ""}">${task.priority_label || ""}</td>
      <td>${task.explanation || ""}</td>
    `;

    tasksTableBody.appendChild(tr);
  });
  renderDependencyGraph(taskList);
}

// Analyze button click handler
analyzeBtn.addEventListener("click", async () => {
  if (tasks.length === 0) {
    alert("Add some tasks first.");
    return;
  }
  const strategy = strategySelect.value;

  const payload = {
    tasks,
    strategy,
  };

  try {
    const response = await fetch(API_BASE + "analyze/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      alert("Error analyzing tasks: " + response.status);
      return;
    }
    const data = await response.json();
    tasks = data.tasks;
    renderTasks(tasks);
  } catch (err) {
    alert("Failed to fetch: " + err.message);
  }
});

// --- Dependency Graph Visualization (Cytoscape.js) ---
function renderDependencyGraph(tasks) {
  let elements = [];
  tasks.forEach(task => {
    elements.push({
      data: { id: task.id, label: task.title, score: task.score || 0 }
    });
    (task.dependencies || []).forEach(dep => {
      elements.push({
        data: { source: dep, target: task.id }
      });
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
          'font-size': '16px',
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
          'line-color': '#ffcf87',
          'target-arrow-color': '#ffcf87',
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

// Initial render (empty)
renderTasks(tasks);
