from flask import Flask, render_template, request, jsonify, session
import json
import random
import sqlite3
import os
from datetime import datetime

app = Flask(__name__)
app.secret_key = 'nutricore_secret_key_2024'

DB_PATH = 'database.db'
MEALS_PATH = 'meals.json'


def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        age INTEGER, weight REAL, height REAL, gender TEXT,
        diet_type TEXT, goal TEXT, mood TEXT,
        activity_level TEXT, bmr REAL, tdee REAL,
        target_calories REAL, budget TEXT, effort TEXT,
        allergies TEXT, health_conditions TEXT, cuisine TEXT,
        water_intake REAL, sleep_hours REAL,
        created_at TEXT
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS meal_plans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER, day INTEGER, meal_type TEXT,
        meal_name TEXT, calories INTEGER, ingredients TEXT,
        prep_time TEXT, budget TEXT, effort TEXT
    )''')
    conn.commit()
    conn.close()


def calculate_bmr(weight, height, age, gender='male'):
    if gender == 'male':
        return 88.362 + (13.397 * weight) + (4.799 * height) - (5.677 * age)
    else:
        return 447.593 + (9.247 * weight) + (3.098 * height) - (4.330 * age)


def calculate_tdee(bmr, activity_level):
    multipliers = {
        'sedentary': 1.2,
        'low': 1.375,
        'moderate': 1.55,
        'active': 1.725,
        'very_active': 1.9
    }
    return bmr * multipliers.get(activity_level, 1.375)


def get_target_calories(tdee, goal):
    if goal == 'weight_loss':
        return max(1200, tdee - 500)
    elif goal == 'muscle_gain':
        return tdee + 300
    elif goal == 'aggressive_loss':
        return max(1200, tdee - 750)
    elif goal == 'lean_bulk':
        return tdee + 200
    else:
        return tdee


def calculate_macros(target_calories, goal, weight):
    """Calculate recommended macro split based on goal"""
    if goal in ['muscle_gain', 'lean_bulk']:
        protein_g = weight * 2.0
        fat_g = target_calories * 0.25 / 9
        carb_g = (target_calories - (protein_g * 4) - (fat_g * 9)) / 4
    elif goal in ['weight_loss', 'aggressive_loss']:
        protein_g = weight * 1.8
        fat_g = target_calories * 0.30 / 9
        carb_g = (target_calories - (protein_g * 4) - (fat_g * 9)) / 4
    else:
        protein_g = weight * 1.6
        fat_g = target_calories * 0.30 / 9
        carb_g = (target_calories - (protein_g * 4) - (fat_g * 9)) / 4
    return {
        'protein': max(0, round(protein_g)),
        'fat': max(0, round(fat_g)),
        'carbs': max(0, round(carb_g))
    }


def get_body_analysis(bmi, weight, height, age, gender, goal, activity_level, health_conditions):
    """Generate detailed personalised body analysis"""
    bmi_category = ('Underweight' if bmi < 18.5 else 'Normal weight' if bmi < 25 else 'Overweight' if bmi < 30 else 'Obese')
    
    ideal_weight_min = 18.5 * (height/100)**2
    ideal_weight_max = 24.9 * (height/100)**2
    weight_diff = round(weight - ideal_weight_max, 1) if weight > ideal_weight_max else round(ideal_weight_min - weight, 1) if weight < ideal_weight_min else 0
    weight_status = 'above' if weight > ideal_weight_max else 'below' if weight < ideal_weight_min else 'within'

    lbm = (0.407 * weight + 0.267 * height - 19.2) if gender == 'male' else (0.252 * weight + 0.473 * height - 48.3)
    body_fat_est = round((weight - lbm) / weight * 100, 1)
    
    water_needed = round(weight * 0.033, 1)
    
    protein_min = round(weight * 1.2)
    protein_max = round(weight * 2.0)
    
    insights = []
    if bmi < 18.5:
        insights.append("Your BMI indicates you're underweight. Focus on calorie-dense, nutrient-rich foods to gain healthy weight.")
    elif bmi < 25:
        insights.append("Excellent! Your BMI is in the healthy range. Focus on maintaining this through balanced nutrition.")
    elif bmi < 30:
        insights.append("You're in the overweight range. Even a 5-10% weight reduction significantly improves health markers.")
    else:
        insights.append("Your BMI suggests obesity. Consult a doctor before starting any diet plan. Small, sustainable changes work best.")
    
    if activity_level in ['sedentary', 'low']:
        insights.append("Your activity level is low. Adding 30 min of walking daily can boost your metabolism by 10-15%.")
    elif activity_level in ['active', 'very_active']:
        insights.append("Great activity level! Ensure adequate protein and carbohydrate intake to fuel your workouts and recovery.")
    
    conditions = health_conditions or []
    if 'diabetes' in conditions:
        insights.append("With diabetes, prioritize low-glycemic foods, complex carbs, and consistent meal timing to maintain blood sugar levels.")
    if 'hypertension' in conditions:
        insights.append("For hypertension, reduce sodium intake to under 2300mg/day and increase potassium-rich foods like bananas and sweet potatoes.")
    if 'pcod' in conditions or 'pcos' in conditions:
        insights.append("For PCOD/PCOS, focus on anti-inflammatory foods, reduce refined carbs, and prioritize fiber-rich vegetables.")
    if 'thyroid' in conditions:
        insights.append("For thyroid conditions, ensure adequate iodine and selenium from food sources. Limit cruciferous vegetables if hypothyroid.")
    
    return {
        'bmi': bmi,
        'bmi_category': bmi_category,
        'ideal_weight_range': f"{round(ideal_weight_min, 1)} - {round(ideal_weight_max, 1)} kg",
        'weight_status': weight_status,
        'weight_diff': weight_diff,
        'estimated_body_fat': body_fat_est,
        'lean_body_mass': round(lbm, 1),
        'daily_water_target': water_needed,
        'protein_target_range': f"{protein_min} - {protein_max}g",
        'insights': insights
    }


def load_meals():
    with open(MEALS_PATH, 'r') as f:
        return json.load(f)['meals']


def filter_meals(meals, diet_type, goal, mood, budget=None, effort=None, allergies=None):
    filtered = []
    allergy_items = [a.lower() for a in (allergies or [])]
    
    for meal in meals:
        # Diet filter
        if diet_type == 'vegan':
            if 'vegan' not in meal['diet']:
                continue
        elif diet_type == 'veg':
            if 'non_veg' in meal['diet'] or ('veg' not in meal['diet'] and 'vegan' not in meal['diet']):
                continue
        # Non-veg accepts everything
        
        # Budget filter
        if budget and budget != 'any':
            budget_order = ['very_low', 'low', 'medium', 'high']
            meal_budget_idx = budget_order.index(meal.get('budget', 'medium'))
            allowed_idx = budget_order.index(budget)
            if meal_budget_idx > allowed_idx:
                continue
        
        # Effort filter
        if effort and effort != 'any':
            effort_order = ['easy', 'medium', 'hard']
            meal_effort_idx = effort_order.index(meal.get('effort', 'medium'))
            allowed_effort_idx = effort_order.index(effort)
            if meal_effort_idx > allowed_effort_idx:
                continue
        
        # Allergy filter (basic)
        skip = False
        if allergy_items:
            for ing in meal.get('ingredients', []):
                for allergy in allergy_items:
                    if allergy in ing['item'].lower():
                        skip = True
                        break
        if skip:
            continue
        
        filtered.append(meal)
    return filtered


def generate_meal_plan(user_data):
    meals = load_meals()
    filtered = filter_meals(
        meals,
        user_data['diet_type'],
        user_data['goal'],
        user_data['mood'],
        user_data.get('budget'),
        user_data.get('effort'),
        user_data.get('allergies')
    )
    
    if len(filtered) < 8:
        filtered = filter_meals(meals, user_data['diet_type'], user_data['goal'], user_data['mood'])
    if len(filtered) < 8:
        filtered = meals

    def get_type(lst, meal_type):
        t = [m for m in lst if m['type'] == meal_type]
        return t if t else [m for m in meals if m['type'] == meal_type]

    breakfasts = get_type(filtered, 'breakfast')
    lunches = get_type(filtered, 'lunch')
    dinners = get_type(filtered, 'dinner')
    snacks = get_type(filtered, 'snack')

    plan = []
    days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

    for i, day in enumerate(days):
        b = random.choice(breakfasts)
        l = random.choice(lunches)
        d = random.choice(dinners)
        s = random.choice(snacks)
        daily_cal = b['calories'] + l['calories'] + d['calories'] + s['calories']
        daily_protein = b.get('protein',0) + l.get('protein',0) + d.get('protein',0) + s.get('protein',0)
        daily_carbs = b.get('carbs',0) + l.get('carbs',0) + d.get('carbs',0) + s.get('carbs',0)
        daily_fat = b.get('fat',0) + l.get('fat',0) + d.get('fat',0) + s.get('fat',0)
        plan.append({
            'day': day,
            'day_num': i + 1,
            'breakfast': b,
            'lunch': l,
            'dinner': d,
            'snack': s,
            'total_calories': daily_cal,
            'total_protein': daily_protein,
            'total_carbs': daily_carbs,
            'total_fat': daily_fat
        })

    return plan


def extract_ingredients(meal_plan):
    categories = {'Proteins': [], 'Vegetables': [], 'Grains': [], 'Dairy': [], 'Others': []}
    seen = {}
    for day in meal_plan:
        for meal_type in ['breakfast', 'lunch', 'dinner', 'snack']:
            meal = day[meal_type]
            for ing in meal['ingredients']:
                key = ing['item'].lower()
                if key not in seen:
                    seen[key] = True
                    cat = ing.get('category', 'Others')
                    if cat not in categories:
                        cat = 'Others'
                    categories[cat].append({'item': ing['item'], 'qty': ing['qty'], 'checked': False})
    return categories


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/generate', methods=['POST'])
def generate():
    data = request.get_json()
    try:
        age = int(data['age'])
        weight = float(data['weight'])
        height = float(data['height'])
        diet_type = data['diet_type']
        goal = data['goal']
        mood = data['mood']
        activity_level = data['activity_level']
        gender = data.get('gender', 'male')
        budget = data.get('budget', 'any')
        effort = data.get('effort', 'any')
        allergies = data.get('allergies', [])
        health_conditions = data.get('health_conditions', [])
        cuisine_pref = data.get('cuisine_pref', 'any')
        water_intake = float(data.get('water_intake', 0))
        sleep_hours = float(data.get('sleep_hours', 7))
    except (KeyError, ValueError) as e:
        return jsonify({'error': f'Invalid input: {str(e)}'}), 400

    bmr = calculate_bmr(weight, height, age, gender)
    tdee = calculate_tdee(bmr, activity_level)
    target_calories = get_target_calories(tdee, goal)
    bmi = round(weight / ((height / 100) ** 2), 1)
    macros = calculate_macros(target_calories, goal, weight)
    body_analysis = get_body_analysis(bmi, weight, height, age, gender, goal, activity_level, health_conditions)

    user_data = {
        'age': age, 'weight': weight, 'height': height, 'gender': gender,
        'diet_type': diet_type, 'goal': goal, 'mood': mood,
        'activity_level': activity_level, 'bmr': bmr,
        'tdee': tdee, 'target_calories': target_calories,
        'budget': budget, 'effort': effort,
        'allergies': allergies, 'health_conditions': health_conditions,
        'cuisine_pref': cuisine_pref
    }

    meal_plan = generate_meal_plan(user_data)
    grocery_list = extract_ingredients(meal_plan)

    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''INSERT INTO users (age,weight,height,gender,diet_type,goal,mood,activity_level,bmr,tdee,target_calories,budget,effort,allergies,health_conditions,cuisine,water_intake,sleep_hours,created_at)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
              (age, weight, height, gender, diet_type, goal, mood, activity_level,
               round(bmr, 2), round(tdee, 2), round(target_calories, 2),
               budget, effort, json.dumps(allergies), json.dumps(health_conditions),
               cuisine_pref, water_intake, sleep_hours,
               datetime.now().isoformat()))
    conn.commit()
    conn.close()

    # Wellness tips based on sleep and water
    wellness_tips = []
    if water_intake < body_analysis['daily_water_target']:
        deficit = round(body_analysis['daily_water_target'] - water_intake, 1)
        wellness_tips.append(f"💧 Drink {deficit}L more water daily. You're currently at {water_intake}L but need {body_analysis['daily_water_target']}L for your weight.")
    if sleep_hours < 7:
        wellness_tips.append(f"😴 You're sleeping {sleep_hours}hrs. Aim for 7-9 hours — poor sleep increases hunger hormones (ghrelin) by up to 24%.")
    if sleep_hours >= 7:
        wellness_tips.append("😴 Good sleep habits! 7-9 hrs of sleep optimizes hormone balance for better fat metabolism.")

    return jsonify({
        'success': True,
        'stats': {
            'bmr': round(bmr, 0),
            'tdee': round(tdee, 0),
            'target_calories': round(target_calories, 0),
            'bmi': bmi,
            'bmi_category': body_analysis['bmi_category'],
            'goal': goal,
            'diet_type': diet_type,
            'mood': mood,
            'macros': macros,
            'body_analysis': body_analysis,
            'wellness_tips': wellness_tips
        },
        'meal_plan': meal_plan,
        'grocery_list': grocery_list
    })


@app.route('/dashboard')
def dashboard():
    return render_template('dashboard.html')


if __name__ == '__main__':
    init_db()
    app.run(debug=True)
