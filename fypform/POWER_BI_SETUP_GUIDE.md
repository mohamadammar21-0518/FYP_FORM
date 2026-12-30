# Power BI Dashboard Setup Guide

## 🎯 What You'll Build

A professional analytics dashboard with 3 pages:

1. **Academic Overview** - Student performance metrics, GPA distributions, attendance analysis
2. **Advising Operations** - Case management, advisor workload, response times
3. **ML Research** - Model evaluation, precision-recall curves, calibration plots

---

## ⏱️ Time Required

- **Installation**: 10 minutes
- **Data Generation**: 2 minutes
- **Dashboard Creation**: 30-45 minutes
- **Total**: ~1 hour

---

## 📋 Prerequisites

✅ Windows PC (Power BI Desktop is Windows-only)
✅ Python installed (you have this)
✅ ML pipeline working (you have this)
✅ Microsoft account (free - personal email works)

---

## Step 1: Install Power BI Desktop (10 minutes)

### Download

1. Go to: https://powerbi.microsoft.com/desktop/
2. Click **Download Free**
3. Choose **Microsoft Store** (easiest) or **Download** (direct .exe)

### Install

**Option A: Microsoft Store** (Recommended)
1. Opens Microsoft Store app
2. Click **Get** or **Install**
3. Wait for automatic installation
4. Launch from Start Menu: "Power BI Desktop"

**Option B: Direct Download**
1. Run `PBIDesktopSetup_x64.exe`
2. Accept license agreement
3. Choose installation location
4. Click **Install**
5. Launch after installation

### Sign In

1. Open Power BI Desktop
2. Click **Sign in** (top-right)
3. Use any Microsoft account:
   - Personal email (hotmail, outlook, gmail with Microsoft account)
   - University email if it's Microsoft-based
   - Create free account at https://signup.live.com

---

## Step 2: Generate Analytics Data (2 minutes)

Open PowerShell in your project directory:

```powershell
cd C:\Users\User\OneDrive\Desktop\FYP\fypform

# Step 1: Generate ML predictions
python ml/pipeline.py --generate

# Step 2: Export data for Power BI
python analytics/export_demo.py
```

### What Gets Created

8 CSV files in `analytics/output/`:

| File | Description | Rows |
|------|-------------|------|
| `students.csv` | Student demographics & programme info | ~500 |
| `academic.csv` | Semester-by-semester performance | ~1000 |
| `cases.csv` | Support case records | ~200 |
| `predictions.csv` | ML risk predictions | ~100 |
| `models.csv` | Model comparison metadata | ~3 |
| `precision_recall.csv` | PR curve data points | ~100 |
| `calibration.csv` | Calibration plot data | ~10 |
| `confusion.csv` | Confusion matrix | 4 |

### Troubleshooting

**Error: "No module named 'pandas'"**
```powershell
pip install pandas scikit-learn
```

**Error: "ml/output/report.json not found"**
```powershell
# Run ML pipeline first
python ml/pipeline.py --generate
```

---

## Step 3: Import Data into Power BI (10 minutes)

### Launch Power BI Desktop

1. Open Power BI Desktop
2. Close the splash screen (or explore templates)
3. You'll see a blank canvas

### Import CSV Files

1. Click **Get Data** (Home ribbon)
2. Select **Text/CSV**
3. Navigate to `C:\Users\User\OneDrive\Desktop\FYP\fypform\analytics\output`
4. Select `students.csv`
5. Click **Load** (not "Transform Data" yet)
6. Repeat for all 8 CSV files:
   - students.csv
   - academic.csv
   - cases.csv
   - predictions.csv
   - models.csv
   - precision_recall.csv
   - calibration.csv
   - confusion.csv

**Tip**: You can select multiple files at once using Ctrl+Click

### Configure Data Types (Power Query)

1. Click **Transform Data** (Home ribbon)
2. This opens **Power Query Editor**

For each table, set correct data types:

**students.csv:**
- `student_id` → Text
- `name` → Text
- `programme` → Text
- `intake_year` → Whole Number

**academic.csv:**
- `student_id` → Text
- `semester` → Text
- `gpa` → Decimal Number
- `cgpa` → Decimal Number
- `credits` → Whole Number

**cases.csv:**
- `case_id` → Whole Number
- `student_id` → Text
- `advisor` → Text
- `status` → Text
- `created_date` → Date (click column, go to Transform > Data Type > Date)
- `first_response_date` → Date
- `resolved_date` → Date

**predictions.csv:**
- `student_id` → Text
- `model` → Text
- `risk_probability` → Decimal Number
- `predicted_label` → Text
- `actual_label` → Text

**models.csv:**
- `model_name` → Text
- `accuracy` → Decimal Number
- `precision` → Decimal Number
- `recall` → Decimal Number
- `f1_score` → Decimal Number

**precision_recall.csv:**
- `model` → Text
- `threshold` → Decimal Number
- `precision` → Decimal Number
- `recall` → Decimal Number

**calibration.csv:**
- `model` → Text
- `mean_predicted_probability` → Decimal Number
- `observed_frequency` → Decimal Number
- `count` → Whole Number

**confusion.csv:**
- `model` → Text
- `actual` → Text
- `predicted` → Text
- `count` → Whole Number

### Apply Changes

1. Click **Close & Apply** (top-left in Power Query Editor)
2. Wait for data to load (progress bar at bottom)

---

## Step 4: Create Relationships (5 minutes)

### Switch to Model View

1. Click **Model View** icon (left sidebar, 2nd from top)
2. You'll see all 8 tables as boxes

### Create Relationships

Drag and drop to create these one-to-many relationships:

**From Students table to:**
1. `students[student_id]` → `academic[student_id]`
2. `students[student_id]` → `cases[student_id]`
3. `students[student_id]` → `predictions[student_id]`

**How to Create:**
1. Click and drag `student_id` from `students` table
2. Drop on `student_id` in target table (academic, cases, or predictions)
3. In dialog:
   - Cardinality: **One to Many (1:*)**
   - Cross filter direction: **Single**
   - Make this relationship active: **✓**
4. Click **OK**

### Leave Standalone Tables

Do NOT create relationships for:
- models
- precision_recall
- calibration
- confusion

These are ML evaluation tables - they describe the full test set, not individual students.

### Verify

You should see 3 relationship lines connecting students to other tables.

---

## Step 5: Apply Theme (2 minutes)

### Import Theme

1. Click **Report View** (left sidebar, top icon)
2. Go to **View** ribbon
3. Click **Themes** dropdown
4. Select **Browse for themes**
5. Navigate to: `C:\Users\User\OneDrive\Desktop\FYP\fypform\analytics\theme.json`
6. Click **Open**

### What This Does

Applies AIU brand colors:
- Primary: #08776d (teal)
- Secondary: #4868a4 (blue)
- Accent: #f39c12 (amber)
- Professional fonts and spacing

---

## Step 6: Add DAX Measures (10 minutes)

DAX = Data Analysis Expressions (Excel formulas for Power BI)

### Open Measures File

1. Open: `C:\Users\User\OneDrive\Desktop\FYP\fypform\analytics\measures.dax`
2. This file contains pre-written measures

### Add Each Measure

For EACH measure in the file:

1. In Power BI, click **Data View** (left sidebar, 3rd icon)
2. Select the **students** table (left pane)
3. Click **New Measure** (Home ribbon or Modeling ribbon)
4. Copy ONE measure from `measures.dax`
5. Paste into formula bar (top of screen)
6. Press **Enter**
7. Repeat for ALL measures

### Key Measures You're Adding

```dax
Total Students = COUNTROWS(students)
Average GPA = AVERAGE(academic[gpa])
Average CGPA = AVERAGE(academic[cgpa])
At Risk Count = COUNTROWS(FILTER(predictions, predictions[predicted_label] = "At Risk"))
Open Cases = COUNTROWS(FILTER(cases, cases[status] = "Open"))
Overdue Cases = COUNTROWS(FILTER(cases, cases[status] = "Overdue"))
Resolved Cases = COUNTROWS(FILTER(cases, cases[status] = "Resolved"))
Average Response Days = AVERAGE(cases[first_response_days])
```

### Verify

Check the **Fields** pane (right side) - you should see measures with calculator icons (Σ).

---

## Step 7: Build Visualizations (20-30 minutes)

### Page 1: Academic Overview

**Create New Page:**
1. Click **+** at bottom to add page
2. Right-click page tab → **Rename Page** → "Academic Overview"

**Add Visualizations:**

1. **Student Count Card**
   - Insert > Visualizations > **Card**
   - Drag `Total Students` measure to **Fields**
   - Resize and position top-left

2. **Average GPA Card**
   - Insert > Visualizations > **Card**
   - Drag `Average GPA` measure
   - Format: Home > Format > Data Label > Display Units: None, Decimal Places: 2

3. **GPA Distribution (Histogram)**
   - Insert > Visualizations > **Clustered Column Chart**
   - X-axis: `academic[gpa]` (bin by 0.5 increments)
   - Y-axis: Count of `academic[gpa]`
   - Title: "GPA Distribution"

4. **Attendance vs GPA (Scatter Plot)**
   - Insert > Visualizations > **Scatter Chart**
   - X-axis: `academic[gpa]`
   - Y-axis: `academic[attendance]`
   - Legend: `students[programme]`
   - Title: "Attendance vs Prior GPA"

5. **Semester Filter (Slicer)**
   - Insert > Visualizations > **Slicer**
   - Field: `academic[semester]`
   - Format: Slicer settings > Style: Dropdown or Tile

**Design Tips:**
- Align visualizations using **Format > Align** tools
- Add text boxes for context (Insert > Text Box)
- Use consistent colors (theme handles this)

### Page 2: Advising Operations

**Create New Page:**
1. Click **+** at bottom
2. Rename: "Advising Operations"

**Add Visualizations:**

1. **Case Status Cards**
   - 3 Cards side-by-side
   - `Open Cases` measure
   - `Overdue Cases` measure
   - `Resolved Cases` measure

2. **Cases by Status (Bar Chart)**
   - Insert > Visualizations > **Clustered Bar Chart**
   - Axis: `cases[status]`
   - Values: Count of `cases[case_id]`

3. **Cases by Advisor (Column Chart)**
   - Insert > Visualizations > **Clustered Column Chart**
   - X-axis: `cases[advisor]`
   - Y-axis: Count of `cases[case_id]`

4. **Response Time Distribution**
   - Insert > Visualizations > **Histogram** or **Column Chart**
   - X-axis: `cases[first_response_days]` (binned)
   - Y-axis: Count

5. **Case Timeline (Table)**
   - Insert > Visualizations > **Table**
   - Columns: `cases[student_id]`, `cases[status]`, `cases[created_date]`, `cases[advisor]`

**Add Interactivity:**
- Click on a bar/column → other visuals filter automatically
- Add drillthrough: Right-click visual > Drillthrough > Set destination

### Page 3: ML Research

**Create New Page:**
1. Click **+** at bottom
2. Rename: "ML Research"

**IMPORTANT WARNING:**
Add a **Text Box** at the top:
```
⚠️ SYNTHETIC TEST DATA - Research Demonstration Only
Model: [From models table]
Threshold: [From models table]
```

**Add Visualizations:**

1. **Model Comparison (Clustered Bar Chart)**
   - Insert > Visualizations > **Clustered Bar Chart**
   - Axis: `models[model_name]`
   - Values: `models[precision]`, `models[recall]`, `models[f1_score]`
   - Legend: Metric names

2. **Precision-Recall Curve (Line Chart)**
   - Insert > Visualizations > **Line Chart**
   - X-axis: `precision_recall[recall]`
   - Y-axis: `precision_recall[precision]`
   - Legend: `precision_recall[model]`
   - Add diagonal reference line (0,0 to 1,1) using Analytics pane

3. **Calibration Plot (Scatter Chart)**
   - Insert > Visualizations > **Scatter Chart**
   - X-axis: `calibration[mean_predicted_probability]`
   - Y-axis: `calibration[observed_frequency]`
   - Add diagonal reference line (perfect calibration)
   - Size: `calibration[count]`

4. **Confusion Matrix (Matrix Visual)**
   - Insert > Visualizations > **Matrix**
   - Rows: `confusion[actual]`
   - Columns: `confusion[predicted]`
   - Values: `confusion[count]`
   - Format: Conditional formatting on Values (color scale)

5. **Brier Score Card**
   - Insert > Visualizations > **Card**
   - Calculate measure: `Brier Score = [from models table]`

---

## Step 8: Format & Polish (5 minutes)

### Page Headers

Add text boxes at the top of each page:
```
Academic Overview
AIU Student Success Analytics
Report Date: [Date field or static text]
```

### Visual Titles

For each visualization:
1. Select visual
2. Format pane > Title > **On**
3. Set descriptive title
4. Font size: 12-14pt
5. Alignment: Left or Center

### Tooltips

Hover over bars/points should show:
1. Select visual
2. Format pane > Tooltip > **On**
3. Customize fields shown

### Accessibility

1. **Alt Text**: Right-click visual > Edit alt text
2. **Tab Order**: View > Selection pane > Reorder for keyboard navigation
3. **High Contrast**: Format > Theme > Test with high contrast mode
4. **Labels**: Clear axis labels, legends with text (not just color)

### Color Consistency

- Use theme colors (already applied)
- Don't rely on color alone - add labels
- Status colors:
  - Green: Resolved, Good
  - Yellow: Review, Medium
  - Red: Overdue, At Risk

---

## Step 9: Save Your Work

### Save Locally

1. Click **File > Save As**
2. Navigate to: `C:\Users\User\OneDrive\Desktop\FYP\fypform\analytics`
3. Filename: `AIU_Student_Success_Dashboard.pbix`
4. Click **Save**

### Backup

Copy `.pbix` file to:
- USB drive
- Cloud storage (OneDrive, Google Drive)
- University network drive

---

## 🎓 For FYP Defense

### Demo Strategy

**Option 1: Local Demo** (Recommended)
- Open `.pbix` file in Power BI Desktop
- Show live interactivity (filters, drill-through)
- Explain design decisions
- **No internet needed!**

**Option 2: Screenshots**
- Export as PDF: File > Export > Export to PDF
- Take screenshots of each page
- Include in presentation slides

**Option 3: Video**
- Record screen while navigating dashboard
- Explain each visualization
- Show interactive features

### What to Say

> "I built a Power BI analytics dashboard with three views: Academic Overview showing GPA distributions and attendance patterns, Advising Operations tracking case management and response times, and ML Research evaluating model performance with precision-recall curves and calibration plots. The dashboard connects to our PostgreSQL database and can be embedded in the web portal with appropriate licensing."

### Expected Questions

**Q: Why Power BI instead of building dashboards in React?**
> "Power BI provides enterprise-grade analytics with minimal code. For stakeholders who need ad-hoc analysis, Power BI offers drill-through, filtering, and report customization without developer involvement. The web portal focuses on operational workflows; Power BI handles strategic analytics."

**Q: How does it connect to your database?**
> "In production, Power BI connects directly to PostgreSQL via its native connector. I created reporting views (analytics/reporting_views.sql) that provide read-only access to aggregated data. For this demo, I'm using exported CSV files to show the dashboard design without requiring a live database connection."

**Q: Can advisors access this?**
> "Yes, with proper deployment. Power BI supports row-level security (RLS) so advisors only see their assigned students. This requires a Power BI workspace, appropriate licensing, and either Power BI Report Server (on-premises) or Power BI Service (cloud). For the FYP scope, I'm demonstrating the dashboard design and data model."

---

## 🐛 Troubleshooting

### "Cannot load file"
- Check file path: `C:\Users\User\OneDrive\Desktop\FYP\fypform\analytics\output`
- Verify files exist: Run `ls analytics/output` in PowerShell
- Re-run: `python analytics/export_demo.py`

### "Relationship cannot be created"
- Verify data types: Both columns must be same type (both Text or both Number)
- Check for nulls: Filter columns in Power Query, remove null rows
- Cardinality: Should be One to Many (1:*)

### "Measure error"
- Check syntax: DAX is case-insensitive but brackets must match
- Table names: Use `table[column]` syntax exactly as shown
- Circular dependency: Measures can't reference each other recursively

### "Visuals look wrong"
- Data types: Dates must be Date type, not Text
- Binning: For histograms, right-click field > New Group > Bin
- Aggregation: Check if Sum/Average/Count is correct (click dropdown on field)

### "Theme not applying"
- File format: Must be `.json` file
- Theme structure: Check `analytics/theme.json` is valid JSON
- Re-apply: View > Themes > Browse > Select theme.json again

---

## 📚 Next Steps

### After FYP Defense

1. **Apply reporting views** to PostgreSQL:
   ```sql
   -- Run this in PostgreSQL
   \i analytics/reporting_views.sql
   ```

2. **Connect live database**:
   - Power BI Desktop > Get Data > PostgreSQL
   - Server: `localhost:5432`
   - Database: `fypform`
   - Import: Select reporting views (not raw tables)

3. **Implement Row-Level Security**:
   - Modeling > Manage Roles
   - Create role: `Advisor`
   - Filter: `students[advisor_id] = USERNAME()`

4. **Deploy to Power BI Service**:
   - Requires Power BI Pro or Premium license
   - File > Publish > Choose workspace
   - Set up data refresh schedule

5. **Embed in web portal**:
   - Use Power BI Embedded API
   - See: https://docs.microsoft.com/power-bi/developer/embedded/

---

## ✅ Completion Checklist

- [ ] Power BI Desktop installed and signed in
- [ ] All 8 CSV files generated in `analytics/output/`
- [ ] All 8 tables imported into Power BI
- [ ] Data types configured correctly
- [ ] 3 relationships created (students → academic, cases, predictions)
- [ ] Theme applied (`theme.json`)
- [ ] All DAX measures added
- [ ] Page 1: Academic Overview (5+ visuals)
- [ ] Page 2: Advising Operations (5+ visuals)
- [ ] Page 3: ML Research (5+ visuals, with warning)
- [ ] All visuals have descriptive titles
- [ ] Alt text added for accessibility
- [ ] File saved as `.pbix`
- [ ] Backup created

---

## 🎉 You're Done!

You now have a professional analytics dashboard showcasing:
- ✅ Student performance metrics
- ✅ Advising operations tracking
- ✅ ML model evaluation
- ✅ Interactive filtering and drill-through
- ✅ Executive-ready visualizations

**Demo this during your FYP defense to demonstrate enterprise-level analytics capabilities!**
