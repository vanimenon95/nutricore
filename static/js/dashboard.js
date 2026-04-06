// NUTRICORE — dashboard.js

const CATEGORY_ICONS = {
  'Proteins': '🥩',
  'Vegetables': '🥦',
  'Grains': '🌾',
  'Dairy': '🥛',
  'Others': '🫙'
};

const MEAL_EMOJIS = {
  breakfast: '🌅',
  lunch: '☀️',
  dinner: '🌙',
  snack: '🍎'
};

const REMINDER_TIMES = {
  breakfast: '8:00 AM',
  lunch: '1:00 PM',
  snack: '4:30 PM',
  dinner: '7:30 PM'
};

let appData = null;
let activeDay = 0;
let reminderTimers = {};
let reminderEnabled = { breakfast: true, lunch: true, snack: true, dinner: true };

// ─── Init ────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const raw = sessionStorage.getItem('nutricore_data');
  if (!raw) {
    // No data — redirect to home
    setTimeout(() => {
      document.getElementById('loading-overlay').innerHTML = `
        <div class="loading-content">
          <div style="font-size:3rem">🌿</div>
          <p style="font-size:1rem;color:var(--text-dark);font-weight:700;">No plan found</p>
          <button onclick="window.location.href='/'" style="margin-top:12px;padding:10px 24px;background:linear-gradient(135deg,var(--accent),#3A8EC8);border:none;border-radius:12px;color:white;font-family:var(--font);font-size:0.9rem;font-weight:700;cursor:pointer;">Create Your Plan</button>
        </div>`;
    }, 500);
    return;
  }

  appData = JSON.parse(raw);
  setTimeout(() => {
    document.getElementById('loading-overlay').style.display = 'none';
    initDashboard();
  }, 700);
});

function initDashboard() {
  renderStats();
  renderProgress();
  renderTodayMeals();
  renderDaySelector();
  renderMealPlan(0);
  renderGrocery();
  renderReminders();
  scheduleReminderSimulation();
}

// ─── Stats ───────────────────────────────────────────────────────────────────

function renderStats() {
  const s = appData.stats;
  animateCounter('stat-calories', s.target_calories, ' kcal');
  animateCounter('stat-tdee', s.tdee, ' kcal');
  document.getElementById('stat-bmi').textContent = `${s.bmi} (${s.bmi_category})`;
  document.getElementById('stat-goal').textContent = formatLabel(s.goal);
}

function animateCounter(id, target, suffix = '') {
  const el = document.getElementById(id);
  let start = 0;
  const duration = 1000;
  const step = target / (duration / 16);
  const timer = setInterval(() => {
    start = Math.min(start + step, target);
    el.textContent = Math.round(start) + suffix;
    if (start >= target) clearInterval(timer);
  }, 16);
}

// ─── Progress ────────────────────────────────────────────────────────────────

function renderProgress() {
  const s = appData.stats;
  const avgActual = appData.meal_plan.reduce((sum, d) => sum + d.total_calories, 0) / 7;
  const pct = Math.min(100, Math.round((avgActual / s.target_calories) * 100));

  setTimeout(() => {
    document.getElementById('progress-fill').style.width = pct + '%';
    document.getElementById('progress-label').textContent = pct + '% of goal';
  }, 400);

  document.getElementById('meta-bmr').textContent = s.bmr + ' kcal';
  document.getElementById('meta-tdee').textContent = s.tdee + ' kcal';
  document.getElementById('meta-diet').textContent = formatLabel(s.diet_type);
  document.getElementById('meta-mood').textContent = formatLabel(s.mood);
}

// ─── Today's Meals ────────────────────────────────────────────────────────────

function renderTodayMeals() {
  const today = appData.meal_plan[0];
  const container = document.getElementById('today-meals');
  const types = ['breakfast', 'lunch', 'snack', 'dinner'];
  container.innerHTML = types.map(t => `
    <div class="today-meal-item">
      <div class="today-meal-type">${MEAL_EMOJIS[t]} ${t}</div>
      <div class="today-meal-name">${today[t].name}</div>
      <div class="today-meal-cal">🔥 ${today[t].calories} kcal</div>
    </div>
  `).join('');
}

// ─── Day Selector ─────────────────────────────────────────────────────────────

function renderDaySelector() {
  const selector = document.getElementById('day-selector');
  selector.innerHTML = appData.meal_plan.map((d, i) => `
    <button class="day-btn ${i === 0 ? 'active' : ''}" onclick="selectDay(${i}, this)">
      ${d.day.slice(0, 3)}
    </button>
  `).join('');
}

function selectDay(idx, btn) {
  activeDay = idx;
  document.querySelectorAll('.day-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderMealPlan(idx);
}

// ─── Meal Plan ────────────────────────────────────────────────────────────────

function renderMealPlan(dayIdx) {
  const day = appData.meal_plan[dayIdx];
  const container = document.getElementById('meal-display');
  const types = ['breakfast', 'lunch', 'snack', 'dinner'];

  container.innerHTML = types.map(t => {
    const meal = day[t];
    const ings = meal.ingredients.map(i =>
      `<span class="ingredient-tag">${i.item}</span>`
    ).join('');
    return `
      <div class="meal-card glass-card">
        <div class="meal-card-header">
          <span class="meal-type-badge">${MEAL_EMOJIS[t]} ${t}</span>
          <span class="meal-cal-badge">🔥 ${meal.calories} kcal</span>
        </div>
        <div class="meal-name">${meal.name}</div>
        <div class="meal-prep">⏱ ${meal.prep_time}</div>
        <div class="meal-ingredients">${ings}</div>
      </div>`;
  }).join('');
}

// ─── Grocery ─────────────────────────────────────────────────────────────────

function renderGrocery() {
  const gl = appData.grocery_list;
  const container = document.getElementById('grocery-grid');
  let totalItems = 0;

  container.innerHTML = Object.entries(gl).map(([cat, items]) => {
    if (!items.length) return '';
    totalItems += items.length;
    const itemsHtml = items.map((ing, idx) => `
      <div class="grocery-item" id="gitem-${cat}-${idx}" onclick="toggleGrocery('${cat}', ${idx})">
        <div class="grocery-check"></div>
        <span class="grocery-text">${ing.item}</span>
        <span class="grocery-qty">${ing.qty}</span>
      </div>
    `).join('');
    return `
      <div class="grocery-category glass-card">
        <div class="category-header">
          <span class="category-icon">${CATEGORY_ICONS[cat] || '📦'}</span>
          <span class="category-name">${cat}</span>
          <span class="category-count">${items.length}</span>
        </div>
        ${itemsHtml}
      </div>`;
  }).join('');

  document.getElementById('grocery-count').textContent = `${totalItems} items total`;
}

function toggleGrocery(cat, idx) {
  const el = document.getElementById(`gitem-${cat}-${idx}`);
  el.classList.toggle('checked');
  updateGroceryCount();
}

function updateGroceryCount() {
  const total = document.querySelectorAll('.grocery-item').length;
  const checked = document.querySelectorAll('.grocery-item.checked').length;
  document.getElementById('grocery-count').textContent =
    `${checked}/${total} items checked`;
}

function checkAll() {
  document.querySelectorAll('.grocery-item').forEach(el => el.classList.add('checked'));
  updateGroceryCount();
}

function uncheckAll() {
  document.querySelectorAll('.grocery-item').forEach(el => el.classList.remove('checked'));
  updateGroceryCount();
}

// ─── Reminders ────────────────────────────────────────────────────────────────

function renderReminders() {
  const day1 = appData.meal_plan[0];
  ['breakfast', 'lunch', 'snack', 'dinner'].forEach(t => {
    const el = document.getElementById(`rem-${t}`);
    if (el) el.textContent = day1[t].name;
  });
  renderActiveReminders();
}

function toggleReminder(checkbox, mealType) {
  reminderEnabled[mealType] = checkbox.checked;
  renderActiveReminders();
  const msg = checkbox.checked
    ? `✅ ${formatLabel(mealType)} reminder enabled`
    : `🔕 ${formatLabel(mealType)} reminder disabled`;
  showToast(msg);
}

function renderActiveReminders() {
  const container = document.getElementById('active-reminders');
  const entries = [
    { type: 'breakfast', time: '8:00 AM' },
    { type: 'lunch', time: '1:00 PM' },
    { type: 'snack', time: '4:30 PM' },
    { type: 'dinner', time: '7:30 PM' }
  ];
  container.innerHTML = entries.map(e => {
    const on = reminderEnabled[e.type];
    return `
      <div class="active-reminder-item">
        <div class="active-reminder-dot ${on ? '' : 'off'}"></div>
        <span class="active-reminder-text">${MEAL_EMOJIS[e.type]} ${formatLabel(e.type)}</span>
        <span class="active-reminder-time">${e.time} ${on ? '— Active' : '— Paused'}</span>
      </div>`;
  }).join('');
}

// ─── Reminder Simulation ──────────────────────────────────────────────────────

function scheduleReminderSimulation() {
  // Simulate a reminder notification after 4 seconds for demo purposes
  setTimeout(() => {
    const day1 = appData.meal_plan[0];
    showToast(`🍽️ Reminder: Time for ${day1.breakfast.name}!`);
  }, 4000);
}

function showToast(msg, duration = 3000) {
  const toast = document.getElementById('reminder-toast');
  document.getElementById('toast-text').textContent = msg;
  toast.style.display = 'block';
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.style.display = 'none';
  }, duration);
}

// ─── Section Navigation ───────────────────────────────────────────────────────

function showSection(name) {
  document.querySelectorAll('.dash-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  document.getElementById(`section-${name}`).classList.add('active');
  event.target.classList.add('active');
}

// ─── Utils ────────────────────────────────────────────────────────────────────

function formatLabel(str) {
  if (!str) return '';
  return str.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}
