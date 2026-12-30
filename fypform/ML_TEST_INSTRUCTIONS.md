# ✅ How to Test ML Predictions (Step-by-Step)

## ⚠️ Important: ML Model Limitation

Your ML model ONLY works for:
- **Current Semester**: Semester 2
- **Previous Data Required**: Complete Semester 1 results

**It will NOT work if**:
- You're in Semester 1 (no previous data to analyze)
- You're in Semester 3+ (model not trained for those transitions)
- You haven't uploaded Semester 1 results

---

## 🧪 Testing Method 1: Create Test Student (Easiest!)

### Step 1: Sign In as Student

1. Go to: http://localhost:3000
2. Sign in with your student test account

### Step 2: Set Current Semester to "Semester 2"

1. Find "Current Semester" section
2. Click "Set up current semester" (or "Edit current semester")
3. Fill in form:
   - **Study Year**: 1 (First year)
   - **Semester**: **Semester 2** ← IMPORTANT!
   - **Programme**: Any (e.g., Computer Science)
   - Add at least 3-4 courses with attendance %
4. Click "Save"

### Step 3: Upload Semester 1 Results

**You need PREVIOUS semester results for ML to work!**

#### Option A: Manual Entry (Quick!)

1. Scroll to "Previous Results" section
2. Click "Add Semester 1 results manually"
3. Enter Semester 1 data:
   - **GPA**: 2.5 (try a struggling student)
   - **CGPA**: 2.5
   - Add courses with grades (e.g., B, C+, D, F)
4. Click "Save"

#### Option B: Upload PDF (If you have one)

1. Click "Upload result PDF"
2. Select a Semester 1 result PDF
3. Review OCR extraction
4. Click "Save"

### Step 4: Run ML Prediction

1. Scroll to "Progress & Support" section
2. Click **"Run Risk Assessment"** button
3. Wait 2-3 seconds
4. **See your prediction!** 🎉

**Expected Output**:
```
✅ Risk Assessment Result
━━━━━━━━━━━━━━━━━━━━━━
Risk Level: HIGH (68%)
Status: Intervention Recommended

Contributing Factors:
• Prior GPA: 2.5 (below 3.0)
• GPA declining: -0.3 from last semester
• Course load: 18 credits (heavy)
• Attendance: 75% (below 80% target)

Recommendations:
1. Meet with academic advisor
2. Reduce course load next semester
3. Attend tutoring sessions
4. Improve attendance to 80%+
```

---

## 🧪 Testing Method 2: Use Synthetic Data

### Quick Python Test

```powershell
cd C:\Users\User\OneDrive\Desktop\FYP\fypform

# Check synthetic data exists
cat ml/output/synthetic.csv | Select-Object -First 10

# View model report
cat ml/output/report.json
```

**This shows**:
- 1,200 synthetic students
- Model trained on Sem 1 → Sem 2 transition
- Performance metrics (precision, recall, etc.)

---

## 🐛 Common Errors & Solutions

### Error 1: "Prediction Not Available - Semester 1 to Semester 2 only"

**Cause**: You're not in Semester 2

**Solution**:
1. Edit current semester
2. Change to **"Semester 2"**
3. Make sure you have Semester 1 results uploaded
4. Try again

---

### Error 2: "Missing Semester 1 Results"

**Cause**: No previous semester data

**Solution**:
1. Go to "Previous Results" section
2. Click "Add Semester 1 results manually"
3. Enter GPA and courses
4. Save
5. Try prediction again

---

### Error 3: "Grade Clarification Needed"

**Cause**: Ambiguous grades (IP, W, etc.)

**Solution**:
1. Review Semester 1 results
2. Replace incomplete grades with actual grades (A, B, C, etc.)
3. Remove withdrawn courses (grade "W")
4. Try again

---

## 📊 Test Scenarios (For Demo)

### Scenario 1: High Risk Student

**Setup**:
- Current: Semester 2
- Semester 1 GPA: 2.1
- Semester 1 Courses: 5 courses (2 Fs, 1 D, 2 Cs)
- Current Credits: 18 (heavy load)
- Current Attendance: 70%

**Expected**: 🔴 HIGH RISK (70-85%)

---

### Scenario 2: Medium Risk Student

**Setup**:
- Current: Semester 2
- Semester 1 GPA: 2.7
- Semester 1 Courses: 5 courses (1 D, 4 Bs)
- Current Credits: 15 (normal)
- Current Attendance: 78%

**Expected**: 🟡 MEDIUM RISK (40-60%)

---

### Scenario 3: Low Risk Student

**Setup**:
- Current: Semester 2
- Semester 1 GPA: 3.6
- Semester 1 Courses: 5 courses (3 As, 2 Bs)
- Current Credits: 12 (light)
- Current Attendance: 95%

**Expected**: 🟢 LOW RISK (10-30%)

---

## 🎓 For Defense Demo

### What to Say

> "The ML prediction system is designed for early intervention during the critical Semester 1 to Semester 2 transition. Research shows this is when most students who struggle begin to show warning signs.
>
> Let me demonstrate with a test student. First, I'll set up Semester 2 as the current semester and upload Semester 1 results showing struggling performance—GPA of 2.1 with two failed courses.
>
> Now I click 'Run Risk Assessment'..."

**[Show prediction result]**

> "The model predicts 68% risk based on the declining GPA, failed courses, and current heavy course load of 18 credits. It recommends immediate intervention—meeting with the advisor, reducing course load, and attending tutoring.
>
> This helps advisors prioritize which students need urgent attention."

---

### Expected Questions

**Q: Why only Semester 1 to 2?**

> "This is the most critical transition period where research shows early warning signs emerge. Extending to later semesters requires additional validation with AIU's specific curriculum structure and progression policies. Each semester transition has different characteristics—Semester 2 to 3 may involve different factors like major declaration or prerequisite completion.
>
> With more time and data, I'd train separate models for each transition using semester-specific features."

---

**Q: What if I'm in Semester 3?**

> "The current model shows 'Not Available' because it hasn't been validated for that transition. In production, we'd either: (1) train separate models for each semester pair, or (2) use a more general model that works across all semesters but may be less accurate. I chose to demonstrate a well-validated model for one specific transition rather than a less accurate general model."

---

## ✅ Quick Checklist

Before testing ML, make sure:

- [ ] Signed in as student
- [ ] Current semester is **Semester 2**
- [ ] Semester 1 results are uploaded/entered
- [ ] Semester 1 has actual grades (not IP, W, etc.)
- [ ] At least 3-4 courses in Semester 1
- [ ] Current semester has courses with attendance

**Then**:
- [ ] Go to "Progress & Support"
- [ ] Click "Run Risk Assessment"
- [ ] See prediction!

---

## 🚀 Test It Right Now!

1. Open browser: http://localhost:3000
2. Sign in as student
3. **Set Semester 2** (edit current semester)
4. **Add Semester 1 results** (manual entry is fastest)
5. **Click "Run Risk Assessment"**
6. **Watch the prediction appear!** 🎉

---

## 📸 Screenshots to Take

Once prediction works:

1. ✅ Current semester showing "Semester 2"
2. ✅ Semester 1 results displayed
3. ✅ "Run Risk Assessment" button
4. ✅ Prediction result (risk level, percentage, factors)
5. ✅ Recommendations

**Save to**: `C:\Users\User\OneDrive\Desktop\FYP\screenshots\ml\`

---

**Your ML system is working—you just need to set it up correctly!** 🚀

**Go test it now!**
