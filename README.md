# 🌿 NUTRICORE — AI Smart Diet Planner

A beautiful, production-ready AI-powered diet planner with glassmorphism UI, personalized meal plans, grocery lists, and smart reminders.

---

## 🚀 Quick Start

### 1. Install Requirements
```bash
cd nutricore
pip install -r requirements.txt
```

### 2. Run the App
```bash
python app.py
```

### 3. Open in Browser
Visit: **http://127.0.0.1:5000**

---

## 📁 Project Structure

```
nutricore/
├── app.py              # Flask backend — routes, BMR/TDEE, meal generator
├── meals.json          # Dataset of 30 meals
├── database.db         # SQLite DB (auto-created on first run)
├── requirements.txt    # Python dependencies
├── README.md
├── templates/
│   ├── index.html      # Input form page
│   └── dashboard.html  # Dashboard page
└── static/
    ├── css/
    │   ├── main.css        # Global styles + glassmorphism
    │   └── dashboard.css   # Dashboard-specific styles
    └── js/
        ├── main.js         # Form logic + API call
        └── dashboard.js    # Dashboard rendering
```

---

## 🎯 Features

| Feature | Description |
|---|---|
| **AI Meal Planning** | 7-day personalized meal plan based on your profile |
| **BMR/TDEE Calculator** | Harris-Benedict formula |
| **Grocery List** | Auto-generated, categorized, with checkboxes |
| **Smart Reminders** | Simulated meal-time notifications |
| **Dashboard** | Stats, calorie tracker, progress bar |
| **30+ Meals** | Veg / Non-veg / Vegan options |

---

## 🎨 Design

- Glassmorphism UI with pastel blue theme
- Responsive (mobile-friendly)
- Smooth animations
- Apple Health / Calm app aesthetic

---

## 🔧 Tech Stack

- **Frontend**: HTML5, CSS3, Vanilla JS
- **Backend**: Python Flask
- **Database**: SQLite
- **Fonts**: Plus Jakarta Sans (Google Fonts)
