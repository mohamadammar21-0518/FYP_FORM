"""
Generate 500 Synthetic Student Datasets for ML Training
Features: Realistic academic records, diverse scenarios, balanced outcomes
"""

import json
import random
from datetime import datetime, timedelta
from typing import List, Dict, Any

# Configuration
NUM_STUDENTS = 500
MIN_STUDENTS_PER_ADVISOR = 40
NUM_ADVISORS = 12  # This gives ~41-42 students per advisor

# Student name generator
FIRST_NAMES = [
    "Ahmad", "Aisha", "Wei", "Lin", "Raj", "Priya", "Mohamed", "Fatima",
    "Nguyen", "Linh", "Tan", "Mei", "Hassan", "Zainab", "Kumar", "Deepa",
    "Ali", "Noor", "Chen", "Yuki", "Arif", "Siti", "Ravi", "Lakshmi",
    "Omar", "Amina", "Wong", "Hana", "Kamal", "Leila", "Singh", "Anita",
    "Yusuf", "Maryam", "Lee", "Sakura", "Ibrahim", "Zahra", "Khan", "Meera",
    "Abdullah", "Hana", "Zhang", "Ayumi", "Rashid", "Nadia", "Patel", "Pooja",
]

LAST_NAMES = [
    "Abdullah", "Ahmad", "Chen", "Wang", "Kumar", "Singh", "Mohamed", "Ali",
    "Nguyen", "Tran", "Lee", "Kim", "Hassan", "Ibrahim", "Patel", "Shah",
    "Wong", "Tan", "Rahman", "Hussein", "Singh", "Sharma", "Zhao", "Liu",
    "Khan", "Ahmed", "Chowdhury", "Das", "Park", "Choi", "Hashim", "Ismail",
]

PROGRAMMES = [
    "Computer Science",
    "Business Administration", 
    "Engineering",
    "Medicine",
    "Law",
    "Islamic Studies",
    "Data Science",
    "Accounting",
]

COURSES = [
    {"code": "CS101", "name": "Introduction to Programming", "credits": 3},
    {"code": "CS102", "name": "Data Structures", "credits": 4},
    {"code": "MATH101", "name": "Calculus I", "credits": 4},
    {"code": "MATH102", "name": "Linear Algebra", "credits": 3},
    {"code": "ENG101", "name": "English Composition", "credits": 3},
    {"code": "PHY101", "name": "Physics I", "credits": 4},
    {"code": "CHEM101", "name": "Chemistry I", "credits": 4},
    {"code": "BUS101", "name": "Introduction to Business", "credits": 3},
    {"code": "BUS201", "name": "Marketing Principles", "credits": 3},
    {"code": "ACC101", "name": "Financial Accounting", "credits": 3},
    {"code": "ECO101", "name": "Microeconomics", "credits": 3},
    {"code": "ECO102", "name": "Macroeconomics", "credits": 3},
    {"code": "LAW101", "name": "Introduction to Law", "credits": 3},
    {"code": "MED101", "name": "Human Anatomy", "credits": 5},
    {"code": "ISL101", "name": "Islamic Theology", "credits": 3},
    {"code": "ISL201", "name": "Quranic Studies", "credits": 3},
]

GRADES_PASS = ["A", "A-", "B+", "B", "B-", "C+", "C"]
GRADES_FAIL = ["D", "D-", "F"]
ALL_GRADES = GRADES_PASS + GRADES_FAIL


def generate_student_id(index: int) -> str:
    """Generate AIU student ID format"""
    year = random.choice([2023, 2024, 2025])
    return f"AIU{year}{str(index).zfill(4)}"


def generate_student_name() -> str:
    """Generate realistic student name"""
    first = random.choice(FIRST_NAMES)
    last = random.choice(LAST_NAMES)
    return f"{first} {last}"


def select_courses(num_courses: int) -> List[Dict[str, Any]]:
    """Select random courses for a semester"""
    return random.sample(COURSES, min(num_courses, len(COURSES)))


def generate_grades(courses: List[Dict], risk_level: str) -> List[Dict[str, Any]]:
    """
    Generate grades based on risk level
    - low_risk: Mostly A, B grades (80% pass rate)
    - medium_risk: Mixed grades (60% pass rate)
    - high_risk: More failures (40% pass rate)
    """
    results = []
    
    for course in courses:
        if risk_level == "low_risk":
            # 85% chance of good grade
            if random.random() < 0.85:
                grade = random.choice(GRADES_PASS[:5])  # A, A-, B+, B, B-
            else:
                grade = random.choice(GRADES_PASS[5:] + GRADES_FAIL[:1])  # C+, C, D
        
        elif risk_level == "medium_risk":
            # 60% pass, 40% fail/low
            if random.random() < 0.60:
                grade = random.choice(GRADES_PASS)
            else:
                grade = random.choice(GRADES_FAIL + ["D+", "D"])
        
        else:  # high_risk
            # 40% pass, 60% fail/low
            if random.random() < 0.40:
                grade = random.choice(GRADES_PASS)
            else:
                grade = random.choice(GRADES_FAIL)
        
        results.append({
            "code": course["code"],
            "name": course["name"],
            "grade": grade,
            "credits": course["credits"]
        })
    
    return results


def calculate_gpa(courses: List[Dict[str, Any]]) -> float:
    """Calculate GPA from grades"""
    grade_points = {
        "A": 4.0, "A-": 3.7,
        "B+": 3.3, "B": 3.0, "B-": 2.7,
        "C+": 2.3, "C": 2.0, "C-": 1.7,
        "D+": 1.3, "D": 1.0, "D-": 0.7,
        "F": 0.0
    }
    
    total_points = 0
    total_credits = 0
    
    for course in courses:
        points = grade_points.get(course["grade"], 0.0)
        credits = course["credits"]
        total_points += points * credits
        total_credits += credits
    
    return round(total_points / total_credits if total_credits > 0 else 0.0, 2)


def calculate_pass_rate(courses: List[Dict[str, Any]]) -> float:
    """Calculate percentage of passed courses"""
    if not courses:
        return 0.0
    
    passed = sum(1 for c in courses if c["grade"] in GRADES_PASS)
    return round((passed / len(courses)) * 100, 1)


def generate_attendance(risk_level: str) -> float:
    """Generate attendance percentage based on risk level"""
    if risk_level == "low_risk":
        return round(random.uniform(85, 100), 1)
    elif risk_level == "medium_risk":
        return round(random.uniform(65, 85), 1)
    else:  # high_risk
        return round(random.uniform(40, 68), 1)


def determine_outcome(sem1_courses: List[Dict], sem2_courses: List[Dict], risk_level: str) -> str:
    """
    Determine if student struggled in Semester 2.
    Outcome is primarily driven by Semester 1 risk level so the
    features actually correlate with the label.
    """
    sem1_gpa = calculate_gpa(sem1_courses)
    sem1_pass_rate = calculate_pass_rate(sem1_courses)
    sem1_attendance = None  # resolved by caller

    # Base struggle probability from risk level
    if risk_level == "low_risk":
        base_prob = 0.10   # 10% chance of struggling
    elif risk_level == "medium_risk":
        base_prob = 0.50   # 50% chance
    else:                  # high_risk
        base_prob = 0.85   # 85% chance

    # Adjust based on actual Semester 1 GPA (strong signal)
    gpa_factor = (2.5 - sem1_gpa) * 0.15   # low GPA → higher risk
    # Adjust based on pass rate
    pr_factor = (0.7 - sem1_pass_rate / 100) * 0.20  # low pass rate → higher risk

    prob = max(0.02, min(0.98, base_prob + gpa_factor + pr_factor))
    return "struggled" if random.random() < prob else "success"


def generate_student(index: int, risk_distribution: str) -> Dict[str, Any]:
    """Generate a complete student record"""
    
    # Determine risk level (affects grades)
    if risk_distribution == "low":
        risk_level = "low_risk"
    elif risk_distribution == "medium":
        risk_level = "medium_risk"
    else:
        risk_level = "high_risk"
    
    # Generate student info
    student_id = generate_student_id(index)
    name = generate_student_name()
    programme = random.choice(PROGRAMMES)
    intake_year = random.choice([2023, 2024])
    
    # Semester 1: 4-6 courses
    num_sem1_courses = random.randint(4, 6)
    sem1_courses_raw = select_courses(num_sem1_courses)
    sem1_courses = generate_grades(sem1_courses_raw, risk_level)
    sem1_gpa = calculate_gpa(sem1_courses)
    sem1_attendance = generate_attendance(risk_level)
    
    # Semester 2: 4-7 courses
    # Risk carries over but can change slightly
    num_sem2_courses = random.randint(4, 7)
    sem2_courses_raw = select_courses(num_sem2_courses)
    
    # Some progression: good students might struggle, struggling students might improve
    progression = random.random()
    if risk_level == "low_risk" and progression < 0.15:
        sem2_risk = "medium_risk"  # 15% of good students struggle
    elif risk_level == "high_risk" and progression < 0.25:
        sem2_risk = "medium_risk"  # 25% of struggling students improve
    else:
        sem2_risk = risk_level
    
    sem2_courses = generate_grades(sem2_courses_raw, sem2_risk)
    sem2_gpa = calculate_gpa(sem2_courses)
    sem2_attendance = generate_attendance(sem2_risk)
    
    # Determine final outcome (driven by Semester 1 performance)
    outcome = determine_outcome(sem1_courses, sem2_courses, risk_level)
    
    # ML features (what the model sees)
    features = {
        "courses_enrolled_sem1": len(sem1_courses),
        "pass_rate_sem1": calculate_pass_rate(sem1_courses),
        "gpa_sem1": sem1_gpa,
        "attendance_sem1": sem1_attendance,
        "courses_enrolled_sem2": len(sem2_courses),
    }
    
    return {
        "student_id": student_id,
        "name": name,
        "programme": programme,
        "intake_year": intake_year,
        "semester_1": {
            "courses": sem1_courses,
            "gpa": sem1_gpa,
            "attendance": sem1_attendance,
            "total_courses": len(sem1_courses),
            "passed_courses": sum(1 for c in sem1_courses if c["grade"] in GRADES_PASS),
            "pass_rate": calculate_pass_rate(sem1_courses),
        },
        "semester_2": {
            "courses": sem2_courses,
            "gpa": sem2_gpa,
            "attendance": sem2_attendance,
            "total_courses": len(sem2_courses),
            "passed_courses": sum(1 for c in sem2_courses if c["grade"] in GRADES_PASS),
            "pass_rate": calculate_pass_rate(sem2_courses),
        },
        "outcome": outcome,
        "risk_level": risk_level,
        "features": features,
    }


def assign_advisors(students: List[Dict[str, Any]], num_advisors: int) -> Dict[str, List[str]]:
    """
    Assign students to advisors ensuring minimum 40 students each
    """
    # Shuffle students for random distribution
    student_ids = [s["student_id"] for s in students]
    random.shuffle(student_ids)
    
    # Calculate students per advisor
    base_count = len(student_ids) // num_advisors
    remainder = len(student_ids) % num_advisors
    
    assignments = {}
    start_idx = 0
    
    for i in range(num_advisors):
        advisor_id = f"advisor_{i+1:02d}@aiu.edu"
        
        # Give extra student to first 'remainder' advisors
        count = base_count + (1 if i < remainder else 0)
        end_idx = start_idx + count
        
        assignments[advisor_id] = student_ids[start_idx:end_idx]
        start_idx = end_idx
        
        print(f"✓ {advisor_id}: {len(assignments[advisor_id])} students assigned")
    
    return assignments


def generate_dataset():
    """Main function to generate 500 student dataset"""
    
    print("=" * 60)
    print("Generating 500 Synthetic Student Datasets for ML Training")
    print("=" * 60)
    print()
    
    # Risk distribution: 60% low, 25% medium, 15% high
    # This creates realistic imbalance (most students succeed)
    risk_distribution = (
        ["low"] * 300 +      # 60% low risk
        ["medium"] * 125 +   # 25% medium risk
        ["high"] * 75        # 15% high risk
    )
    random.shuffle(risk_distribution)
    
    print("📊 Generating students...")
    students = []
    
    for i in range(NUM_STUDENTS):
        student = generate_student(i, risk_distribution[i])
        students.append(student)
        
        if (i + 1) % 100 == 0:
            print(f"   Generated {i + 1}/{NUM_STUDENTS} students...")
    
    print(f"✓ Generated {len(students)} students")
    print()
    
    # Statistics
    outcomes = [s["outcome"] for s in students]
    struggled_count = outcomes.count("struggled")
    success_count = outcomes.count("success")
    
    print("📈 Dataset Statistics:")
    print(f"   Success: {success_count} ({success_count/len(students)*100:.1f}%)")
    print(f"   Struggled: {struggled_count} ({struggled_count/len(students)*100:.1f}%)")
    print()
    
    # Average features
    avg_sem1_courses = sum(s["features"]["courses_enrolled_sem1"] for s in students) / len(students)
    avg_pass_rate = sum(s["features"]["pass_rate_sem1"] for s in students) / len(students)
    avg_gpa = sum(s["features"]["gpa_sem1"] for s in students) / len(students)
    
    print("📊 Average Semester 1 Features:")
    print(f"   Courses Enrolled: {avg_sem1_courses:.1f}")
    print(f"   Pass Rate: {avg_pass_rate:.1f}%")
    print(f"   GPA: {avg_gpa:.2f}")
    print()
    
    # Assign to advisors
    print("👥 Assigning students to advisors...")
    advisor_assignments = assign_advisors(students, NUM_ADVISORS)
    print()
    
    # Verify minimum assignment
    min_assigned = min(len(students_list) for students_list in advisor_assignments.values())
    max_assigned = max(len(students_list) for students_list in advisor_assignments.values())
    
    print(f"✓ Assignment verification:")
    print(f"   Minimum per advisor: {min_assigned}")
    print(f"   Maximum per advisor: {max_assigned}")
    print(f"   Target minimum: {MIN_STUDENTS_PER_ADVISOR}")
    
    if min_assigned >= MIN_STUDENTS_PER_ADVISOR:
        print(f"   ✓ All advisors have at least {MIN_STUDENTS_PER_ADVISOR} students")
    else:
        print(f"   ⚠️  Warning: Some advisors have fewer than {MIN_STUDENTS_PER_ADVISOR} students")
    print()
    
    # Save datasets
    print("💾 Saving datasets...")
    
    # 1. Full student records (for database seeding)
    with open("ml/synthetic_data/students_full.json", "w", encoding="utf-8") as f:
        json.dump(students, f, indent=2, ensure_ascii=False)
    print("   ✓ students_full.json (complete records)")
    
    # 2. ML training data (features + labels)
    ml_data = {
        "students": [
            {
                "student_id": s["student_id"],
                "features": s["features"],
                "label": 1 if s["outcome"] == "struggled" else 0,
            }
            for s in students
        ],
        "metadata": {
            "total_samples": len(students),
            "positive_class": struggled_count,
            "negative_class": success_count,
            "features": list(students[0]["features"].keys()),
            "generated_at": datetime.now().isoformat(),
        }
    }
    
    with open("ml/synthetic_data/ml_training_data.json", "w") as f:
        json.dump(ml_data, f, indent=2)
    print("   ✓ ml_training_data.json (ML features)")
    
    # 3. Advisor assignments
    with open("ml/synthetic_data/advisor_assignments.json", "w") as f:
        json.dump(advisor_assignments, f, indent=2)
    print("   ✓ advisor_assignments.json (advisor → students)")
    
    # 4. CSV for easy analysis
    with open("ml/synthetic_data/students.csv", "w", encoding="utf-8") as f:
        # Header
        f.write("student_id,name,programme,intake_year,")
        f.write("sem1_courses,sem1_pass_rate,sem1_gpa,sem1_attendance,")
        f.write("sem2_courses,sem2_pass_rate,sem2_gpa,sem2_attendance,")
        f.write("outcome,risk_level\n")
        
        # Rows
        for s in students:
            f.write(f"{s['student_id']},{s['name']},{s['programme']},{s['intake_year']},")
            f.write(f"{s['semester_1']['total_courses']},{s['semester_1']['pass_rate']},{s['semester_1']['gpa']},{s['semester_1']['attendance']},")
            f.write(f"{s['semester_2']['total_courses']},{s['semester_2']['pass_rate']},{s['semester_2']['gpa']},{s['semester_2']['attendance']},")
            f.write(f"{s['outcome']},{s['risk_level']}\n")
    
    print("   ✓ students.csv (spreadsheet format)")
    print()
    
    print("=" * 60)
    print("✅ Dataset Generation Complete!")
    print("=" * 60)
    print()
    print("📁 Generated files in ml/synthetic_data/:")
    print("   1. students_full.json     - Complete student records")
    print("   2. ml_training_data.json  - ML features + labels")
    print("   3. advisor_assignments.json - Advisor → student mapping")
    print("   4. students.csv           - CSV for analysis")
    print()
    print("🚀 Next Steps:")
    print("   1. Train ML model: python ml/train_synthetic_enhanced.py")
    print("   2. Seed database: python ml/seed_database.py")
    print("   3. Test advisor dashboard with 500 students")
    print()


if __name__ == "__main__":
    # Create output directory
    import os
    os.makedirs("ml/synthetic_data", exist_ok=True)
    
    # Set seed for reproducibility
    random.seed(42)
    
    # Generate dataset
    generate_dataset()
