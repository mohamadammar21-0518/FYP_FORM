"""
Live ML Prediction Testing Script
Test your trained model with example students
"""

import json
import pickle
import numpy as np
from pathlib import Path

# Load the trained model
MODEL_PATH = Path(__file__).parent / "output" / "model.pkl"

print("=" * 60)
print("🔬 ML LIVE PREDICTION TESTER")
print("=" * 60)

# Check if model exists
if not MODEL_PATH.exists():
    print(f"❌ Model not found at: {MODEL_PATH}")
    print("\n📝 To train the model, run:")
    print("   python ml/pipeline.py --generate")
    exit(1)

# Load model
print(f"\n✅ Loading model from: {MODEL_PATH}")
with open(MODEL_PATH, "rb") as f:
    model = pickle.load(f)

print(f"   Model type: {type(model).__name__}")
print(f"   Features expected: {len(model.feature_names_in_) if hasattr(model, 'feature_names_in_') else 'unknown'}")

# Define test cases
test_students = [
    {
        "name": "Ahmed (Excellent Student)",
        "prior_gpa": 3.8,
        "gpa_change": 0.2,
        "previous_failures": 0,
        "registered_credits": 15,
        "repeat_courses": 0,
        "attendance": 95
    },
    {
        "name": "Sarah (Struggling Student)",
        "prior_gpa": 2.1,
        "gpa_change": -0.4,
        "previous_failures": 2,
        "registered_credits": 18,
        "repeat_courses": 1,
        "attendance": 72
    },
    {
        "name": "John (Moderate Risk)",
        "prior_gpa": 2.8,
        "gpa_change": -0.1,
        "previous_failures": 1,
        "registered_credits": 16,
        "repeat_courses": 0,
        "attendance": 80
    },
    {
        "name": "Maria (High Achiever)",
        "prior_gpa": 3.9,
        "gpa_change": 0.1,
        "previous_failures": 0,
        "registered_credits": 12,
        "repeat_courses": 0,
        "attendance": 98
    },
    {
        "name": "David (Overloaded)",
        "prior_gpa": 3.0,
        "gpa_change": 0.0,
        "previous_failures": 0,
        "registered_credits": 21,
        "repeat_courses": 0,
        "attendance": 85
    }
]

print("\n" + "=" * 60)
print("🧪 TESTING PREDICTIONS")
print("=" * 60)

for student in test_students:
    print(f"\n📊 Student: {student['name']}")
    print("-" * 60)
    
    # Print input features
    print(f"   Prior GPA: {student['prior_gpa']:.2f}")
    print(f"   GPA Change: {student['gpa_change']:+.2f}")
    print(f"   Previous Failures: {student['previous_failures']}")
    print(f"   Registered Credits: {student['registered_credits']}")
    print(f"   Repeat Courses: {student['repeat_courses']}")
    print(f"   Attendance: {student['attendance']}%")
    
    # Prepare features (match your model's expected order)
    features = np.array([[
        student['prior_gpa'],
        student['gpa_change'],
        student['previous_failures'],
        student['registered_credits'],
        student['repeat_courses'],
        student['attendance'] / 100.0  # Normalize to 0-1
    ]])
    
    try:
        # Get prediction probability
        prob = model.predict_proba(features)[0][1]  # Probability of "at risk"
        prediction = model.predict(features)[0]  # Binary prediction
        
        # Determine risk level
        if prob < 0.3:
            risk_level = "🟢 LOW RISK"
            recommendation = "Student on track, continue monitoring"
        elif prob < 0.6:
            risk_level = "🟡 MEDIUM RISK"
            recommendation = "Schedule check-in meeting"
        else:
            risk_level = "🔴 HIGH RISK"
            recommendation = "Immediate intervention recommended"
        
        print(f"\n   ✅ Prediction: {risk_level}")
        print(f"   📈 Risk Probability: {prob*100:.1f}%")
        print(f"   🎯 Binary Classification: {'At Risk' if prediction == 1 else 'Not At Risk'}")
        print(f"   💡 Recommendation: {recommendation}")
        
    except Exception as e:
        print(f"\n   ❌ Error making prediction: {e}")
        print(f"   Feature shape: {features.shape}")
        print(f"   Features: {features}")

print("\n" + "=" * 60)
print("✅ TESTING COMPLETE")
print("=" * 60)

# Load and display model stats
REPORT_PATH = Path(__file__).parent / "output" / "report.json"
if REPORT_PATH.exists():
    print("\n📊 MODEL PERFORMANCE (Test Set):")
    print("-" * 60)
    with open(REPORT_PATH, "r") as f:
        report = json.load(f)
    
    # Get the selected model's test results
    selected_model = report.get("selected_by_validation", "history_workload_logistic")
    test_results = report["results"][selected_model]["test"]
    
    print(f"   Model: {selected_model}")
    print(f"   Precision: {test_results['precision']*100:.1f}%")
    print(f"   Recall: {test_results['recall']*100:.1f}%")
    print(f"   Brier Score: {test_results['brier_score']:.3f}")
    print(f"   Alerts Generated: {test_results['alerts']} out of 400 students")
    print(f"   Threshold: {test_results['threshold']:.3f}")

print("\n" + "=" * 60)
print("\n💡 TIP: Try the browser-based prediction at:")
print("   http://localhost:3000 (Student portal)")
print("   Click 'Progress & Support' → 'Run Risk Assessment'")
print("=" * 60)
