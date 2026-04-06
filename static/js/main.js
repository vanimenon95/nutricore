let planData = null;
let currentStep = 1;
const totalSteps = 5;

// ── Step Navigation ──────────────────────────────────────────────────────────
function goStep(n) {
  document.getElementById(`step${currentStep}`).classList.remove('active');
  document.querySelectorAll('.pstep').forEach((s, i) => {
    s.classList.remove('active', 'done');
    if (i + 1 < n) s.classList.add('done');
    if (i + 1 === n) s.classList.add('active');
  });
  currentStep = n;
  document.getElementById(`step${n}`).classList.add('active');
  document.getElementById('progressFill').style.width = `${(n / totalSteps) * 100}%`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Live BMI Preview ─────────────────────────────────────────────────────────
['weight', 'height'].forEach(id => {
  document.getElementById(id)?.addEventListener('input', updateBMIPreview);
});
function updateBMIPreview() {
  const w = parseFloat(document.getElementById('weight').value);
  const h = parseFloat(document.getElementById('height').value);
  if (w && h && h > 50) {
    const bmi = (w / Math.pow(h / 100, 2)).toFixed(1);
    const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal ✓' : bmi < 30 ? 'Overweight' : 'Obese';
    const col = bmi < 18.5 ? '#60a5fa' : bmi < 25 ? '#4ade80' : bmi < 30 ? '#fb923c' : '#f87171';
    document.getElementById('liveBmi').textContent = bmi;
    document.getElementById('liveBmi').style.color = col;
    document.getElementById('liveBmiCat').textContent = cat;
    document.getElementById('bmiPreview').style.display = 'flex';
  }
}

// ── Generate Plan ────────────────────────────────────────────────────────────
async function generatePlan() {
  const payload = collectFormData();
  if (!payload) return;

  const overlay = document.getElementById('loadingOverlay');
  overlay.classList.add('active');

  const steps = ['ls1','ls2','ls3','ls4','ls5'];
  let idx = 0;
  const loadingInterval = setInterval(() => {
    if (idx < steps.length) {
      if (idx > 0) document.getElementById(steps[idx-1]).classList.remove('active');
      document.getElementById(steps[idx]).classList.add('active');
      idx++;
    }
  }, 700);

  try {
    const res = await fetch('/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    clearInterval(loadingInterval);
    overlay.classList.remove('active');
    if (data.success) {
      planData = data;
      renderDashboard(data);
    } else {
      alert('Error: ' + (data.error || 'Something went wrong'));
    }
  } catch(e) {
    clearInterval(loadingInterval);
    overlay.classList.remove('active');
    alert('Network error: ' + e.message);
  }
}

function collectFormData() {
  const age = document.getElementById('age').value;
  const weight = document.getElementById('weight').value;
  const height = document.getElementById('height').value;
  if (!age || !weight || !height) { alert('Please fill in your body stats.'); return null; }

  const getRadio = (name) => {
    const el = document.querySelector(`input[name="${name}"]:checked`);
    return el ? el.value : null;
  };
  const getCheckboxes = (name) => Array.from(document.querySelectorAll(`input[name="${name}"]:checked`)).map(e => e.value).filter(v => v !== 'none' && v !== 'none_a');

  return {
    age: parseInt(age), weight: parseFloat(weight), height: parseFloat(height),
    gender: getRadio('gender') || 'male',
    diet_type: getRadio('diet_type') || 'non_veg',
    goal: getRadio('goal') || 'maintain',
    mood: getRadio('mood') || 'energetic',
    activity_level: getRadio('activity_level') || 'moderate',
    budget: getRadio('budget') || 'any',
    effort: getRadio('effort') || 'any',
    cuisine_pref: getRadio('cuisine_pref') || 'any',
    water_intake: parseFloat(document.getElementById('water_intake').value) || 0,
    sleep_hours: parseFloat(document.getElementById('sleep_hours').value) || 7,
    health_conditions: getCheckboxes('health'),
    allergies: getCheckboxes('allergy')
  };
}

// ── Render Dashboard ──────────────────────────────────────────────────────────
function renderDashboard(data) {
  document.querySelector('.form-container').style.display = 'none';
  const dash = document.getElementById('dashboard');
  dash.style.display = 'block';
  const s = data.stats;
  const ba = s.body_analysis;

  // Stats Bar
  document.getElementById('statsBar').innerHTML = `
    <div class="stat-item"><div class="stat-label">BMR</div><div class="stat-value">${s.bmr}<span class="stat-unit"> kcal</span></div></div>
    <div class="stat-item"><div class="stat-label">TDEE</div><div class="stat-value">${s.tdee}<span class="stat-unit"> kcal</span></div></div>
    <div class="stat-item"><div class="stat-label">Target</div><div class="stat-value">${s.target_calories}<span class="stat-unit"> kcal</span></div></div>
    <div class="stat-item"><div class="stat-label">BMI</div><div class="stat-value" style="color:${bmiColor(ba.bmi)}">${ba.bmi}</div></div>
    <div class="stat-item"><div class="stat-label">Body Fat ~</div><div class="stat-value">${ba.estimated_body_fat}<span class="stat-unit">%</span></div></div>
    <div class="stat-item"><div class="stat-label">Water Goal</div><div class="stat-value">${ba.daily_water_target}<span class="stat-unit">L</span></div></div>
  `;

  // Body Analysis
  const pct = Math.min(((ba.bmi - 10) / 30) * 100, 100).toFixed(1);
  document.getElementById('bodyAnalysisCard').innerHTML = `
    <h2>🧬 Your Body Analysis</h2>
    <div class="analysis-grid">
      <div class="analysis-item"><div class="analysis-item-label">BMI Status</div><div class="analysis-item-value" style="color:${bmiColor(ba.bmi)}">${ba.bmi_category}</div></div>
      <div class="analysis-item"><div class="analysis-item-label">Ideal Weight</div><div class="analysis-item-value">${ba.ideal_weight_range}</div></div>
      <div class="analysis-item"><div class="analysis-item-label">Lean Body Mass</div><div class="analysis-item-value">${ba.lean_body_mass} kg</div></div>
      <div class="analysis-item"><div class="analysis-item-label">Est. Body Fat</div><div class="analysis-item-value">${ba.estimated_body_fat}%</div></div>
      <div class="analysis-item"><div class="analysis-item-label">Daily Water</div><div class="analysis-item-value">${ba.daily_water_target} L</div></div>
      <div class="analysis-item"><div class="analysis-item-label">Protein Range</div><div class="analysis-item-value">${ba.protein_target_range}</div></div>
    </div>
    <div class="bmi-bar-wrap">
      <div class="section-sublabel">BMI Scale</div>
      <div class="bmi-bar-track">
        <div class="bmi-bar-fill" style="width:100%"></div>
        <div class="bmi-pointer" style="left:${pct}%"></div>
      </div>
      <div class="bmi-labels"><span>10 — Underweight</span><span>18.5 — Normal</span><span>25 — Overweight</span><span>30 — Obese</span><span>40+</span></div>
    </div>
    ${ba.insights.length ? `<div class="section-sublabel">Personalised Insights</div>
    <ul class="insights-list">${ba.insights.map(i => `<li>${i}</li>`).join('')}</ul>` : ''}
  `;

  // Wellness Tips
  if (s.wellness_tips && s.wellness_tips.length) {
    const wc = document.getElementById('wellnessTips');
    wc.style.display = 'block';
    wc.innerHTML = `<h2>💡 Wellness Tips for You</h2><div class="tips-list">${s.wellness_tips.map(t => `<div class="tip-item">${t}</div>`).join('')}</div>`;
  }

  // Macros
  const m = s.macros;
  const totalMacroG = m.protein + m.carbs + m.fat;
  const pCal = m.protein * 4, cCal = m.carbs * 4, fCal = m.fat * 9;

  document.getElementById('macroCard').innerHTML = `
    <h2>🎯 Daily Macro Targets</h2>
    <div class="macro-grid">
      ${macroRing('Protein', m.protein, 'g', pCal, '#f472b6', 'protein-color', 'protein-stroke', totalMacroG)}
      ${macroRing('Carbs', m.carbs, 'g', cCal, '#fbbf24', 'carb-color', 'carb-stroke', totalMacroG)}
      ${macroRing('Fat', m.fat, 'g', fCal, '#60a5fa', 'fat-color', 'fat-stroke', totalMacroG)}
    </div>
  `;
  animateMacroRings(m, totalMacroG);

  // Meal Plan
  renderMealPlan(data.meal_plan);

  // Grocery
  renderGrocery(data.grocery_list);

  dash.scrollIntoView({ behavior: 'smooth' });
}

function bmiColor(bmi) {
  return bmi < 18.5 ? '#60a5fa' : bmi < 25 ? '#4ade80' : bmi < 30 ? '#fb923c' : '#f87171';
}

function macroRing(name, g, unit, kcal, color, colorClass, strokeClass, total) {
  const circ = 2 * Math.PI * 30;
  const offset = circ * (1 - g / (total || 1));
  return `
    <div class="macro-item">
      <div class="macro-ring">
        <svg width="80" height="80" viewBox="0 0 80 80">
          <circle class="macro-ring-bg" cx="40" cy="40" r="30"/>
          <circle class="${strokeClass} macro-ring-fill" cx="40" cy="40" r="30"
            stroke-dasharray="${circ}" stroke-dashoffset="${circ}"
            data-target="${offset}"/>
        </svg>
        <div class="macro-ring-label">
          <span class="macro-ring-g ${colorClass}">${g}</span>
          <span class="macro-ring-unit">${unit}</span>
        </div>
      </div>
      <div class="macro-name ${colorClass}">${name}</div>
      <div class="macro-cal">${kcal} kcal</div>
    </div>
  `;
}

function animateMacroRings(m, total) {
  requestAnimationFrame(() => {
    document.querySelectorAll('.macro-ring-fill').forEach(circle => {
      const target = parseFloat(circle.getAttribute('data-target'));
      setTimeout(() => { circle.style.strokeDashoffset = target; }, 100);
    });
  });
}

function renderMealPlan(plan) {
  const section = document.getElementById('mealPlanSection');
  const tabs = plan.map((d, i) => `<div class="day-tab ${i===0?'active':''}" onclick="switchDay(${i})">${d.day.slice(0,3)}</div>`).join('');
  const cards = plan.map((d, i) => `
    <div class="day-card glass-card ${i===0?'active':''}" id="dayCard${i}">
      <div class="day-stats-row">
        <div class="day-stat"><strong>${d.total_calories}</strong> Total kcal</div>
        <div class="day-stat"><strong>${d.total_protein || '–'}g</strong> Protein</div>
        <div class="day-stat"><strong>${d.total_carbs || '–'}g</strong> Carbs</div>
        <div class="day-stat"><strong>${d.total_fat || '–'}g</strong> Fat</div>
      </div>
      <div class="meals-grid">
        ${mealCard(d.breakfast, 'breakfast')}
        ${mealCard(d.lunch, 'lunch')}
        ${mealCard(d.dinner, 'dinner')}
        ${mealCard(d.snack, 'snack')}
      </div>
    </div>
  `).join('');

  section.innerHTML = `
    <div class="meal-plan-header">
      <h2>🍽️ Your 7-Day Meal Plan</h2>
    </div>
    <div class="day-tabs">${tabs}</div>
    ${cards}
    <button class="regen-btn" onclick="location.reload()">🔄 Generate a New Plan</button>
  `;
}

function mealCard(meal, type) {
  const icons = { breakfast: '🌅', lunch: '☀️', dinner: '🌙', snack: '🍎' };
  const budgetLabel = { very_low: '₹ Budget', low: '₹₹ Affordable', medium: '₹₹₹ Moderate', high: '₹₹₹₹ Premium' };
  const effortLabel = { easy: '⚡ Easy', medium: '🍳 Medium', hard: '👨‍🍳 Advanced' };
  const tags = (meal.tags || []).slice(0, 2);
  return `
    <div class="meal-card" onclick="openRecipe(${JSON.stringify(meal).replace(/"/g, '&quot;')})">
      <div class="meal-card-header">
        <span class="meal-type-badge badge-${type}">${icons[type]} ${type}</span>
        <div class="meal-name">${meal.name}</div>
        <div class="meal-meta">${tags.map(t => `<span class="meal-tag">${t}</span>`).join('')}</div>
      </div>
      <div class="meal-card-body">
        <div class="meal-cals">${meal.calories} <span>kcal</span></div>
        <div class="meal-macros">
          ${meal.protein ? `<span class="mmacro"><strong style="color:#f472b6">${meal.protein}g</strong> protein</span>` : ''}
          ${meal.carbs ? `<span class="mmacro"><strong style="color:#fbbf24">${meal.carbs}g</strong> carbs</span>` : ''}
          ${meal.fat ? `<span class="mmacro"><strong style="color:#60a5fa">${meal.fat}g</strong> fat</span>` : ''}
        </div>
        <div class="meal-badges">
          <span class="budget-badge budget-${meal.budget}">${budgetLabel[meal.budget] || ''}</span>
          <span class="effort-badge effort-${meal.effort}">${effortLabel[meal.effort] || ''}</span>
        </div>
        <div class="meal-meta" style="margin-top:6px"><span class="meal-tag">⏱ ${meal.prep_time}</span></div>
        <button class="btn-recipe">📖 View Recipe</button>
      </div>
    </div>
  `;
}

function switchDay(i) {
  document.querySelectorAll('.day-tab').forEach((t, idx) => t.classList.toggle('active', idx === i));
  document.querySelectorAll('.day-card').forEach((c, idx) => c.classList.toggle('active', idx === i));
}

// ── Recipe Modal ──────────────────────────────────────────────────────────────
function openRecipe(meal) {
  const modal = document.getElementById('recipeModal') || createModal();
  const macroRow = `
    <div class="modal-macro-row">
      <div class="modal-macro-item"><div class="mv" style="color:#f472b6">${meal.protein || '?'}g</div><div class="mn">Protein</div></div>
      <div class="modal-macro-item"><div class="mv" style="color:#fbbf24">${meal.carbs || '?'}g</div><div class="mn">Carbs</div></div>
      <div class="modal-macro-item"><div class="mv" style="color:#60a5fa">${meal.fat || '?'}g</div><div class="mn">Fat</div></div>
      <div class="modal-macro-item"><div class="mv" style="color:#4ade80">${meal.fiber || '?'}g</div><div class="mn">Fiber</div></div>
      <div class="modal-macro-item"><div class="mv">${meal.calories}</div><div class="mn">kcal</div></div>
    </div>
  `;
  modal.querySelector('.modal-box').innerHTML = `
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div class="meal-type-badge badge-${meal.type}" style="margin-bottom:8px">${meal.type}</div>
    <div class="modal-title">${meal.name}</div>
    <div class="modal-subtitle">⏱ ${meal.prep_time} &nbsp;|&nbsp; 💰 ${meal.budget} budget &nbsp;|&nbsp; 🍳 ${meal.effort} effort</div>
    ${macroRow}
    <div class="modal-section-title">🛒 Ingredients</div>
    <div class="ingredients-list">
      ${(meal.ingredients || []).map(i => `<div class="ingredient-row"><span>${i.item}</span><span class="ingredient-qty">${i.qty}</span></div>`).join('')}
    </div>
    <div class="modal-section-title">📋 Recipe Steps</div>
    <div class="recipe-steps">${meal.recipe || 'Recipe steps coming soon.'}</div>
    ${meal.tips ? `<div class="modal-section-title">💡 Tips & Tricks</div><div class="tips-box">${meal.tips}</div>` : ''}
  `;
  modal.classList.add('active');
}

function createModal() {
  const m = document.createElement('div');
  m.id = 'recipeModal';
  m.className = 'modal-overlay';
  m.innerHTML = '<div class="modal-box"></div>';
  m.addEventListener('click', e => { if (e.target === m) closeModal(); });
  document.body.appendChild(m);
  return m;
}

function closeModal() {
  const m = document.getElementById('recipeModal');
  if (m) m.classList.remove('active');
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

// ── Grocery List ──────────────────────────────────────────────────────────────
function renderGrocery(list) {
  const icons = { Proteins: '🥩', Vegetables: '🥦', Grains: '🌾', Dairy: '🥛', Others: '🧂' };
  const html = Object.entries(list).map(([cat, items]) => {
    if (!items.length) return '';
    return `
      <div class="grocery-section">
        <h3>${icons[cat] || '📦'} ${cat} (${items.length})</h3>
        ${items.map((item, idx) => `
          <div class="grocery-item" id="gitem-${cat}-${idx}" onclick="toggleGrocery('${cat}','${idx}')">
            <div class="grocery-check">✓</div>
            <span class="grocery-item-name">${item.item}</span>
            <span class="grocery-item-qty">${item.qty}</span>
          </div>
        `).join('')}
      </div>
    `;
  }).join('');
  document.getElementById('groceryCard').innerHTML = `
    <h2>🛒 Weekly Grocery List</h2>
    <div class="grocery-sections">${html}</div>
  `;
}

function toggleGrocery(cat, idx) {
  document.getElementById(`gitem-${cat}-${idx}`).classList.toggle('checked');
}
