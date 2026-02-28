const API_BASE = 'http://localhost:8005/api/v1';

let todos = [];
let allTodos = [];
let editingId = null;
let pendingDeleteId = null;
let currentFilter = 'all';

// ── DOM refs ──
const todoList = document.getElementById('todoList');
const loadingState = document.getElementById('loadingState');
const emptyState = document.getElementById('emptyState');
const taskCount = document.getElementById('taskCount');
const statusDot = document.getElementById('statusDot');
const titleInput = document.getElementById('titleInput');
const descInput = document.getElementById('descInput');
const submitBtn = document.getElementById('submitBtn');
const submitText = document.getElementById('submitText');
const submitSpinner = document.getElementById('submitSpinner');
const formLabel = document.getElementById('formLabel');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const formError = document.getElementById('formError');
const modal = document.getElementById('modal');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const toast = document.getElementById('toast');

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  fetchTodos();

  titleInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); descInput.focus(); }
  });
  descInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
  });

  confirmDeleteBtn.addEventListener('click', confirmDelete);

  modal.addEventListener('click', e => {
    if (e.target === modal) closeModal();
  });
});

// ── API Helpers ──
async function api(endpoint, options = {}) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.message || 'Request failed');
  return data;
}

// ── Fetch All Todos ──
async function fetchTodos() {
  showLoading(true);
  try {
    const data = await api('/todos');
    allTodos = data.data || [];
    setStatus('online');
    applyFilter();
    updateCount();
  } catch (err) {
    setStatus('offline');
    showEmptyState('Could not connect to the server.');
  } finally {
    showLoading(false);
  }
}

// ── Submit (Create or Update) ──
async function handleSubmit() {
  const title = titleInput.value.trim();
  const description = descInput.value.trim();

  if (!title) { showFormError('Title is required.'); return; }
  if (!description) { showFormError('Description is required.'); return; }

  hideFormError();
  setSubmitLoading(true);

  try {
    if (editingId) {
      await api(`/updateTodo/${editingId}`, {
        method: 'PUT',
        body: JSON.stringify({ title, description }),
      });
      showToast('Task updated!', 'success');
      cancelEdit(false);
    } else {
      await api('/createTodo', {
        method: 'POST',
        body: JSON.stringify({ title, description }),
      });
      showToast('Task added!', 'success');
      clearForm();
    }
    await fetchTodos();
  } catch (err) {
    showFormError(err.message || 'Something went wrong.');
  } finally {
    setSubmitLoading(false);
  }
}

// ── Edit ──
function startEdit(todo) {
  editingId = todo._id;
  titleInput.value = todo.title;
  descInput.value = todo.description;
  formLabel.textContent = 'Edit Task';
  submitText.textContent = 'Save Changes';
  cancelEditBtn.classList.remove('hidden');
  hideFormError();
  titleInput.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdit(clearInputs = true) {
  editingId = null;
  if (clearInputs) clearForm();
  formLabel.textContent = 'New Task';
  submitText.textContent = 'Add Task';
  cancelEditBtn.classList.add('hidden');
  hideFormError();
}

// ── Delete ──
function startDelete(id) {
  pendingDeleteId = id;
  modal.classList.remove('hidden');
}

async function confirmDelete() {
  if (!pendingDeleteId) return;
  confirmDeleteBtn.disabled = true;
  confirmDeleteBtn.textContent = 'Deleting…';
  try {
    await api(`/deleteTodo/${pendingDeleteId}`, { method: 'DELETE' });
    showToast('Task deleted.', 'success');
    closeModal();
    await fetchTodos();
  } catch (err) {
    showToast(err.message || 'Delete failed.', 'error');
    closeModal();
  } finally {
    confirmDeleteBtn.disabled = false;
    confirmDeleteBtn.textContent = 'Delete';
    pendingDeleteId = null;
  }
}

function closeModal() {
  modal.classList.add('hidden');
  pendingDeleteId = null;
}

// ── Filter ──
function setFilter(filter, btn) {
  currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  applyFilter();
}

function applyFilter() {
  let list = [...allTodos];
  if (currentFilter === 'recent') {
    list = list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
  } else if (currentFilter === 'updated') {
    list = list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 5);
  }
  todos = list;
  renderTodos();
}

// ── Render ──
function renderTodos() {
  todoList.innerHTML = '';

  if (!todos.length) {
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  todos.forEach((todo, i) => {
    const card = document.createElement('div');
    card.className = 'todo-card';
    card.style.animationDelay = `${i * 40}ms`;

    const created = formatDate(todo.createdAt);
    const updated = formatDate(todo.updatedAt);

    card.innerHTML = `
      <div class="todo-num">${String(i + 1).padStart(2, '0')}</div>
      <div class="todo-body">
        <div class="todo-title">${escHtml(todo.title)}</div>
        <div class="todo-desc">${escHtml(todo.description)}</div>
        <div class="todo-meta">
          <span class="todo-badge">Created ${created}</span>
          ${todo.updatedAt !== todo.createdAt ? `<span class="todo-badge">· Updated ${updated}</span>` : ''}
        </div>
      </div>
      <div class="todo-actions">
        <button class="icon-btn" title="Edit" onclick="startEdit(${JSON.stringify(todo).replace(/"/g, '&quot;')})">✎</button>
        <button class="icon-btn delete" title="Delete" onclick="startDelete('${todo._id}')">✕</button>
      </div>
    `;
    todoList.appendChild(card);
  });
}

// ── Helpers ──
function clearForm() {
  titleInput.value = '';
  descInput.value = '';
}

function setSubmitLoading(loading) {
  submitBtn.disabled = loading;
  submitText.classList.toggle('hidden', loading);
  submitSpinner.classList.toggle('hidden', !loading);
}

function showLoading(show) {
  loadingState.classList.toggle('hidden', !show);
  if (show) todoList.innerHTML = '';
}

function showEmptyState(msg) {
  emptyState.classList.remove('hidden');
  emptyState.querySelector('p').textContent = msg || 'No tasks yet. Add one above!';
}

function showFormError(msg) {
  formError.textContent = msg;
  formError.classList.remove('hidden');
}

function hideFormError() {
  formError.classList.add('hidden');
}

function setStatus(status) {
  statusDot.className = `status-indicator ${status}`;
}

function updateCount() {
  const n = allTodos.length;
  taskCount.textContent = `${n} task${n !== 1 ? 's' : ''}`;
}

let toastTimeout;
function showToast(msg, type = 'success') {
  clearTimeout(toastTimeout);
  toast.textContent = msg;
  toast.className = `toast ${type}`;
  setTimeout(() => toast.classList.add('show'), 10);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 3000);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
