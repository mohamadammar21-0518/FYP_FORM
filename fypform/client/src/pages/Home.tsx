import {IntakeFields} from "@/components/IntakeFields";
import { countries } from "@shared/studentCountry";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  RotateCcw,
  Plus,
  Trash2,
} from "lucide-react";
import {
  grades,
  type Grade,
  type PastGrade,
  courseList,
  formatIntake,
  intakeList,
  semesterList,
  semesterLabel,
  semestersPerYear,
  studyYears,
  studyYearForSemester,
  schoolList,
} from "@shared/courses";
import { trpc } from "@/lib/trpc";
import type { RouterInputs } from "@/lib/trpc";

type CourseRow = {
  creditEntry?:string;
  classesPerWeek?:string;
  courseCode: string;
  courseName: string;
  attendancePercentage: string;
};

type FormValues = {
  fullName: string;
  studentId: string;
  studentAdvisor: string;
  intakeYear: string;
  semester: string;
  school: string;
  programme: string;
  courses: CourseRow[];
};

type Step = 1 | 2 | 3;

const emptyCourse = (): CourseRow => ({
  courseCode: "",
  courseName: "",
  attendancePercentage: "",
});

const emptyForm: FormValues = {
  fullName: "",
  studentId: "",
  studentAdvisor: "",
  intakeYear: "",
  semester: "",
  school: "",
  programme: "",
  courses: [emptyCourse()],
};

const stepLabels: Record<Step, string> = {
  1: "Your details",
  2: "Current courses",
  3: "Review & save",
};

export type StudentSubmission = Omit<RouterInputs["studentSurvey"]["submit"], "key">;
type Preview = {
  profile: Pick<FormValues, "fullName" | "studentId" | "studentAdvisor">;
  initial?: StudentSubmission & {country?:string;teachingWeeks?:number;courseAttendance:(StudentSubmission["courseAttendance"][number]&{classesPerWeek?:number})[]};
  save: (submission: StudentSubmission,credits:Record<string,number|undefined>,country?:string,schedule?:{teachingWeeks:number;classes:Record<string,number|undefined>}) => void | Promise<void>;
  authenticated?: boolean;
  editableProfile?: boolean; advisorOptions?:string[]; assigned?:string|null; linked?:boolean; autoEnroll?:boolean;
  separatePreviousResults?: boolean;
};

export default function Home({ preview }: { preview?: Preview }) {
  const Container = preview?.separatePreviousResults ? "div" : "main";
  const [values, setValues] = useState<FormValues>(() => ({
    ...emptyForm,
    ...preview?.profile,
    ...(preview?.initial && {
      intakeYear: preview.initial.intakeYear,
      semester: preview.initial.semester,
      school: preview.initial.school,
      programme: preview.initial.programme,
      courses: preview.initial.courseAttendance.map(course => ({
        ...course,
        classesPerWeek:String((course as {classesPerWeek?:number}).classesPerWeek??""),
        creditEntry:String((course as {credits?:number}).credits??""),
        attendancePercentage: course.attendancePercentage === null ? "" : String(course.attendancePercentage),
      })),
    }),
  }));
  const [teachingWeeks,setTeachingWeeks]=useState(String(preview?.initial?.teachingWeeks??14));
  const [country, setCountry] = useState(preview?.initial?.country ?? "");
  const [step, setStep] = useState<Step>(1);
  const reduceMotion = useReducedMotion();
  const stepMotion = {
    initial: reduceMotion ? false : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.2 },
  };
  const [profileGpa,setProfileGpa]=useState(String(preview?.initial?.gpa??""));
  const [profileCgpa,setProfileCgpa]=useState(String(preview?.initial?.cgpa??""));
  const [studyYear, setStudyYear] = useState(() => String(studyYearForSemester(preview?.initial?.semester ?? "") ?? ""));
  const firstSemesterIndex = (Number(studyYear) - 1) * semestersPerYear;
  const [key, setKey] = useState("");
  const identify = trpc.advising.identify.useMutation({
    onSuccess: profile => setValues(v => ({ ...v, ...profile })),
  });
  const [past, setPast] = useState<
    (Omit<PastGrade, "grade"> & { grade: Grade | "" })[]
  >(preview?.initial?.previousGrades ?? []);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const hasVisitedStep = useRef(false);

  const completedRequired = useMemo(() => {
    const detailCount =
      Number(values.fullName.trim().length > 0) +
      Number(values.studentId.trim().length > 0) +
      Number(values.studentAdvisor.trim().length > 0) +
      Number(values.intakeYear.length > 0) +
      Number(studyYear.length > 0) +
      Number(values.school.length > 0) +
      Number(values.programme.length > 0) +
      Number(values.semester.length > 0);
    const courseCount = values.courses.filter(
      c => c.courseCode && c.attendancePercentage.trim() !== ""
    ).length;
    return detailCount + courseCount;
  }, [values, studyYear]);

  const totalRequired = 8 + values.courses.length;

  useEffect(() => {
    if (!hasVisitedStep.current) {
      hasVisitedStep.current = true;
      return;
    }
    stepHeadingRef.current?.focus();
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }, [step]);

  const submit = trpc.studentSurvey.submit.useMutation({
    onSuccess: () => {
      setFormError("");
      setSubmitted(true);
    },
    onError: () => {
      setFormError(
        "We couldn't save your response. Please check your connection and try again."
      );
    },
  });

  const update = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues(v => ({ ...v, [key]: value }));
    if (formError) setFormError("");
  };

  const updateCourse = (
    index: number,
    field: keyof CourseRow,
    value: string
  ) => {
    setValues(v => {
      const courses = v.courses.map((c, i) => {
        if (i !== index) return c;
        if (field === "courseCode") {
          const code = value.toUpperCase();
          const found = courseList.find(cl => cl.code === code);
          return { ...c, courseCode: code, courseName: found?.name ?? "" };
        }
        return { ...c, [field]: value };
      });
      return { ...v, courses };
    });
    if (formError) setFormError("");
  };

  const addCourse = () => {
    if (values.courses.length >= 10) return;
    setValues(v => ({ ...v, courses: [...v.courses, emptyCourse()] }));
  };

  const removeCourse = (index: number) => {
    if (values.courses.length <= 1) return;
    setValues(v => ({
      ...v,
      courses: v.courses.filter((_, i) => i !== index),
    }));
  };

  const handleContinue = () => {
    if (!formRef.current?.reportValidity()) return;
    if (step === 1 && preview?.authenticated && !country.trim()) { setFormError("Choose or enter your country of origin."); document.getElementById("student-country")?.focus(); return; }
    if (step === 1 && !values.fullName.trim()) {
      setFormError("Enter your full name.");
      document.getElementById("full-name")?.focus();
      return;
    }
    if (step === 1 && !values.studentAdvisor.trim()) {
      setFormError("Enter your student advisor’s name.");
      document.getElementById("student-advisor")?.focus();
      return;
    }
    // Extra validation for step 2
    if (step === 2) {
      const invalid = values.courses.some(
        c => !c.courseCode.trim() || !c.courseName.trim()
      );
      if (invalid) {
        setFormError(
          "Please select a course for every row. Attendance is optional."
        );
        return;
      }
      const codes = values.courses.map(c => c.courseCode.trim().toUpperCase());
      if (new Set(codes).size !== codes.length) {
        setFormError("You have selected the same course more than once.");
        return;
      }
    }
    setFormError("");
    setStep(s => (s === 1 ? 2 : 3));
  };

  const handleBack = () => {
    setFormError("");
    setStep(s => (s === 3 ? 2 : 1));
  };

  const handleSubmit = async () => {
    setFormError("");
    if (step !== 3 || submit.isPending || saving || !formRef.current?.reportValidity())
      return;
    const submission: StudentSubmission = {
      previousGrades: past.filter(
        r =>
          semesterList.indexOf(r.semester as (typeof semesterList)[number]) <
          semesterList.indexOf(values.semester as (typeof semesterList)[number])
      ) as (PastGrade & { semester: (typeof semesterList)[number] })[],
      fullName: values.fullName.trim(),
      studentId: values.studentId.trim(),
      studentAdvisor: values.studentAdvisor.trim(),
      intakeYear: values.intakeYear as (typeof intakeList)[number],
      semester: values.semester as (typeof semesterList)[number],
      school: values.school,
      programme: values.programme,
      courseAttendance: values.courses.map(c => ({
        courseCode: c.courseCode,
        courseName: c.courseName,
        attendancePercentage: c.attendancePercentage.trim() === "" ? null : Number(c.attendancePercentage),
      })),
      gpa: profileGpa===""?null:Number(profileGpa),
      cgpa: profileCgpa===""?null:Number(profileCgpa),
    };
    if (preview) {
      setSaving(true);
      try {
        await preview.save(submission,Object.fromEntries(values.courses.map(c=>[c.courseCode,c.creditEntry?Number(c.creditEntry):undefined])),country.trim(),{teachingWeeks:Number(teachingWeeks),classes:Object.fromEntries(values.courses.map(c=>[c.courseCode,c.classesPerWeek?Number(c.classesPerWeek):undefined]))});
        if (preview.authenticated) setSubmitted(true);
      } catch (error) {
        setFormError(preview.authenticated && error instanceof Error ? error.message : "Could not save this preview in your browser. Check browser storage and try again.");
      } finally {
        setSaving(false);
      }
    } else {
      submit.mutate({ key, ...submission });
    }
  };

  const startAnother = () => {
    setSubmitted(false);
    setFormError("");
    setValues({ ...emptyForm, ...preview?.profile });
    setStudyYear("");
    setKey("");
    identify.reset();
    setPast([]);
    setStep(1);
    submit.reset();
  };

  // Used courses to prevent duplicate selection
  const usedCodes = values.courses.map(c => c.courseCode).filter(Boolean);

  if (!preview && !identify.data)
    return (
      <main className="admin-shell">
        <form
          className="admin-login-card admin-login-form"
          onSubmit={e => {
            e.preventDefault();
            identify.mutate({ key });
          }}
        >
          <h1>Student academic record</h1>
          <label>
            Student access key
            <input
              type="password"
              required
              value={key}
              onChange={e => setKey(e.target.value.trim())}
            />
          </label>
          <button disabled={identify.isPending}>Open my form</button>
          {identify.error && (
            <p role="alert">Unable to verify your access key.</p>
          )}
          <a href="/advisor">Advisor dashboard</a>
          <a href="/admin">Administrator sign in</a>
        </form>
      </main>
    );
  return (
    <Container className="page-shell">
      {!preview?.separatePreviousResults && <header className="topbar">
        <a className="brand" href="/" aria-label="Student data collection home">
          <img
            className="brand-logo"
            src="/aiu-official-logo-trim.png"
            alt="Albukhary International University"
          />
          <span className="brand-divider" aria-hidden="true" />
          <span className="brand-copy">
            <strong>Student Data Collection</strong>
            <span>AIU · ACADEMIC RESEARCH</span>
          </span>
        </a>
        <span className="project-badge">
          <span aria-hidden="true" /> Research Survey
        </span>
      </header>}

      <section className="intro" aria-labelledby="page-title">
        <div className="intro-copy">
          <p className="eyebrow">
            <span className="eyebrow-mark" aria-hidden="true" /> {preview?.separatePreviousResults?"ACADEMICS · CURRENT SEMESTER":"FOR AIU STUDENTS · ACADEMIC RESEARCH"}
          </p>
          <h1 id="page-title">{preview?.separatePreviousResults?"Update your semester":"Share your academic data."}</h1>
          <p className="intro-text">
            {preview?.separatePreviousResults?`${preview.initial?.fullName??preview.profile?.fullName} · ${preview.initial?.studentId??preview.profile?.studentId}. Update your enrolment and current courses. Previous results stay separate.`:"Select your enrolled courses and enter attendance percentages from Student Hub."}
          </p>
        </div>
        <div className="intro-aside" aria-hidden="true">
          <span className="intro-aside-mark">AIU</span>
          <span>THREE SHORT STEPS</span>
        </div>
      </section>

      <section className="form-panel" aria-label={preview?.separatePreviousResults?"Semester editor":"Student data collection"}>
        {submitted ? (
          <div className="success-view" role="status" aria-live="polite">
            <div className="success-icon">
              <CheckCircle2 size={30} strokeWidth={1.9} />
            </div>
            <p className="eyebrow">
              <span className="eyebrow-mark" aria-hidden="true" /> RESPONSE
              RECORDED
            </p>
            <h2>Thank you for your contribution.</h2>
            <p className="success-copy">
              Your academic data has been saved successfully. You may close this
              page or submit another response.
            </p>
            <div className="success-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={startAnother}
              >
                <RotateCcw size={16} aria-hidden="true" /> Submit another
                response
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="panel-heading">
              <div className="panel-title-wrap">
                <span className="panel-kicker">STEP {step} OF 3</span>
                <h2 ref={stepHeadingRef} tabIndex={-1}>
                  {stepLabels[step]}
                </h2>
              </div>
              <div className="required-progress">
                <span className="progress-label" aria-live="polite">
                  {completedRequired} of {totalRequired} fields complete
                </span>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={totalRequired}
                  aria-valuenow={completedRequired}
                >
                  <span
                    style={{
                      width: `${Math.min((completedRequired / totalRequired) * 100, 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="stepper" role="group" aria-label="Form steps">
              <div className="stepper-track" aria-hidden="true">
                <span style={{ width: `${((step - 1) / 2) * 100}%` }} />
              </div>
              {([1, 2, 3] as const).map(n => {
                const isComplete = n < step;
                const isCurrent = n === step;
                return (
                  <button
                    key={n}
                    type="button"
                    className={`step-item${isComplete ? " is-complete" : ""}${isCurrent ? " is-current" : ""}`}
                    disabled={n > step || submit.isPending || saving}
                    aria-current={isCurrent ? "step" : undefined}
                    onClick={() => {
                      if (n < step) {
                        setFormError("");
                        setStep(n);
                      }
                    }}
                  >
                    <span className="step-marker" aria-hidden="true">
                      {isComplete ? (
                        <Check size={15} strokeWidth={2.5} />
                      ) : (
                        `0${n}`
                      )}
                    </span>
                    <span className="step-label">{stepLabels[n]}</span>
                  </button>
                );
              })}
            </div>

            <form
              ref={formRef}
              noValidate
              onSubmit={e => {
                e.preventDefault();
                if (step === 3) handleSubmit();
                else handleContinue();
              }}
            >
              {/* ── Step 1: Your details ── */}
              {step === 1 && (
                <motion.section {...stepMotion} key="details"
                  className="form-section"
                  aria-label="Step 1: Your details"
                >
                  <div className="section-heading">
                    <span className="section-number">01</span>
                    <div>
                      <h3>About you</h3>
                      <p>Your personal and academic details.</p>
                    </div>
                  </div>

                  <div className="field-grid">
                    <div className="field field-wide">
                      <label htmlFor="full-name">
                        Full name <span className="required-mark">*</span>
                      </label>
                      <input
                        readOnly={!preview?.editableProfile}
                        id="full-name"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        placeholder="Enter your full name"
                        value={values.fullName}
                        onChange={e => update("fullName", e.target.value)}
                        maxLength={150}
                        required
                      />
                    </div>

                    {preview?.authenticated && <div className="field">
                      <label htmlFor="student-country">Country of origin <span className="required-mark">*</span></label>
                      <input id="student-country" list="student-country-options" autoComplete="country-name" required maxLength={90} value={country} onChange={e=>setCountry(e.target.value)} placeholder="Choose or enter your country"/>
                      <datalist id="student-country-options">{countries.map(c=><option key={c} value={c}/>)}</datalist>
                      <span className="field-help">Visible in your profile. Excluded from model predictions.</span>
                    </div>}
                    <div className="field">
                      <label htmlFor="student-id">
                        Student ID <span className="required-mark">*</span>
                      </label>
                      <input
                        readOnly={!preview?.editableProfile}
                        id="student-id"
                        name="studentId"
                        type="text"
                        autoComplete="off"
                        placeholder="AIU26102205"
                        value={values.studentId}
                        onChange={e =>
                          update(
                            "studentId",
                            e.target.value.toUpperCase().slice(0, 11)
                          )
                        }
                        maxLength={11}
                        pattern="[Aa][Ii][Uu].{8}"
                        title="Must be 11 characters starting with AIU"
                        required
                        style={{
                          fontFamily: "var(--mono)",
                          letterSpacing: ".02em",
                        }}
                      />
                      <span className="field-help">
                        11 characters, starts with AIU
                      </span>
                    </div>

                    <IntakeFields value={values.intakeYear} onChange={value=>update("intakeYear",value)}/>

                    <div className="field">
                      <label htmlFor="study-year">Year of study <span className="required-mark">*</span></label>
                      <select id="study-year" value={studyYear} required onChange={event => {
                        setStudyYear(event.target.value);
                        update("semester", "");
                      }}>
                        <option value="" disabled>Select year of study</option>
                        {studyYears.map(year => <option key={year} value={year}>Year {year}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="semester">
                        Current semester{" "}
                        <span className="required-mark">*</span>
                      </label>
                      <select
                        id="semester"
                        name="semester"
                        value={values.semester}
                        disabled={!studyYear}
                        onChange={e => update("semester", e.target.value)}
                        required
                      >
                        <option value="" disabled>
                          {studyYear ? "Select semester" : "Select year of study first"}
                        </option>
                        {studyYear && semesterList.slice(firstSemesterIndex, firstSemesterIndex + semestersPerYear).map(s => (
                          <option key={s} value={s}>
                            {semesterLabel(s)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="school">School <span className="required-mark">*</span></label>
                      <select
                        id="school"
                        name="school"
                        value={values.school}
                        onChange={e => { update("school", e.target.value); update("programme", ""); }}
                        required
                      >
                        <option value="" disabled>Select your school</option>
                        {schoolList.map(s => (
                          <option key={s.name} value={s.name}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="programme">Programme <span className="required-mark">*</span></label>
                      <select
                        id="programme"
                        name="programme"
                        value={values.programme}
                        onChange={e => update("programme", e.target.value)}
                        required
                        disabled={!values.school}
                      >
                        <option value="" disabled>
                          {values.school ? "Select your programme" : "Select a school first"}
                        </option>
                        {values.school && schoolList
                          .find(s => s.name === values.school)
                          ?.programmes.map(p => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                      </select>
                    </div>
                    <div className="field field-wide">
                      <label htmlFor="student-advisor">
                        Student advisor <span className="required-mark">*</span>
                      </label>
                      {preview?.advisorOptions ? <>
<select id="student-advisor" name="studentAdvisor" required disabled={!!preview.assigned} value={values.studentAdvisor} onChange={e=>update("studentAdvisor",e.target.value)}>
<option value="">Choose your advisor</option>
{!preview.assigned && values.studentAdvisor && !preview.advisorOptions.includes(values.studentAdvisor) && <option disabled value={values.studentAdvisor}>Choose a new advisor</option>}
{(preview.assigned ? [preview.assigned] : preview.advisorOptions).map(name=><option key={name} value={name}>{name === "aa" ? "aa (test account)" : name}</option>)}
</select>
<small>{preview.assigned?"Assigned by your department":!preview.advisorOptions.length?"No advisors available. Contact your department.":preview.linked||preview.autoEnroll?"Saving connects your university account and student ID to this advisor. Check your selection before submitting.":"Preview only. Use your verified university email for automatic linking."}</small></>:<input
                        readOnly={!preview?.editableProfile}
                        id="student-advisor"
                        name="studentAdvisor"
                        type="text"
                        placeholder="Enter your advisor’s full name"
                        value={values.studentAdvisor}
                        onChange={e => update("studentAdvisor", e.target.value)}
                        maxLength={150}
                        required
                      />}
                    </div>
                    {preview?.separatePreviousResults ? <aside className="course-history-note"><strong>Previous grades belong in Academic history</strong><p>GPA and CGPA come from your reviewed result sheets. No grades are needed for courses you are currently studying.</p></aside> : <><label>Latest published GPA (optional)<input type="number" min="0" max="4" step="0.01" value={profileGpa} onChange={e=>setProfileGpa(e.target.value)}/></label><label>Latest published CGPA (optional)<input type="number" min="0" max="4" step="0.01" value={profileCgpa} onChange={e=>setProfileCgpa(e.target.value)}/></label></>}
                  </div>
                </motion.section>
              )}

              {/* ── Step 2: Course attendance ── */}
              {step === 2 && (
                <motion.section {...stepMotion} key="attendance"
                  className="form-section"
                  aria-label="Step 2: Course attendance"
                >
                  <div className="section-heading">
                    <span className="section-number">02</span>
                    <div>
                      <h3>Your current courses</h3>
                      <p>
                        {preview?.separatePreviousResults?"Add the courses you are taking, their credits and weekly class schedule. You do not need final grades.":"Select each course and enter attendance from Student Hub if available."}
                      </p>
                    </div>
                  </div>

                  {preview?.separatePreviousResults ? <div className="current-course-editor">
                    <div className="course-schedule-setting"><label htmlFor="course-teaching-weeks">Teaching weeks this semester<input id="course-teaching-weeks" type="number" min="1" max="52" required value={teachingWeeks} onChange={e=>setTeachingWeeks(e.target.value)}/></label><p>Usually 14 weeks. Planned classes = teaching weeks × classes per week. Confirm timetable exceptions in Attendance.</p></div>
                    {values.courses.map((course,index)=><fieldset className="current-course-card" key={index}>
                      <legend>Course {index+1}{course.courseCode?" · "+course.courseCode:""}</legend>
                      <div className="current-course-fields">
                        <label>Course code<input aria-label={"Course code "+(index+1)} list="student-course-catalog" required maxLength={18} value={course.courseCode} placeholder="e.g. CFG200" onChange={e=>updateCourse(index,"courseCode",e.target.value)}/></label>
                        <label>Course name<input aria-label={"Course name "+(index+1)} required maxLength={150} value={course.courseName} placeholder="e.g. Communication" onChange={e=>updateCourse(index,"courseName",e.target.value)}/></label>
                        <label>Credits (optional)<input aria-label={"Credits for course "+(index+1)} type="number" min="1" max="30" step="1" value={course.creditEntry??""} placeholder="e.g. 3" onChange={e=>updateCourse(index,"creditEntry",e.target.value)}/></label>
                        <label>Classes per week (optional)<input aria-label={"Classes per week for course "+(index+1)} type="number" min="1" max="50" step="1" value={course.classesPerWeek??""} placeholder="e.g. 2" onChange={e=>updateCourse(index,"classesPerWeek",e.target.value)}/></label>
                      </div>
                      <footer><span>{course.classesPerWeek&&teachingWeeks?Number(course.classesPerWeek)*Number(teachingWeeks)+" planned classes":"Add classes per week to see the planned total"}</span>{values.courses.length>1&&<button type="button" onClick={()=>removeCourse(index)} aria-label={"Remove course "+(index+1)}><Trash2 size={14}/>Remove</button>}</footer>
                    </fieldset>)}
                    {values.courses.length<10&&<button type="button" className="course-add-btn" onClick={addCourse}><Plus size={16}/>Add a course</button>}
                    <p className="course-history-note">Record held and attended classes in Weekly reports. Existing attendance stays unchanged when you edit course details.</p>
                  </div> : <>                  <div className="course-builder">
                    {values.courses.map((course, index) => (
                      <div key={index} className="course-builder-row">
                        <div className="course-builder-num">
                          {String(index + 1).padStart(2, "0")}
                        </div>

                        <div className="course-builder-fields">
                          <div className="field">
                            <label htmlFor={`course-${index}`}>
                              Course <span className="required-mark">*</span>
                            </label>
                            {preview?.separatePreviousResults ? (
                              <>
                                <input id={`course-${index}`} list="student-course-catalog" required
                                  value={course.courseCode} placeholder="Course code"
                                  maxLength={18} pattern="[A-Za-z0-9][A-Za-z0-9 \-]{0,17}"
                                  onChange={e => updateCourse(index, "courseCode", e.target.value)} />
                                <label htmlFor={`course-name-${index}`}>Course name</label>
                                <input id={`course-name-${index}`} required maxLength={150}
                                  value={course.courseName}
                                  onChange={e => updateCourse(index, "courseName", e.target.value)} />
                                <label htmlFor={`credits-${index}`}>Credits (optional)</label>
                                <input type="number" id={`credits-${index}`} min={1} max={30} step={1} value={course.creditEntry??""} onChange={e=>updateCourse(index,"creditEntry",e.target.value)}/>
                              </>
                            ) : <select
                              id={`course-${index}`}
                              value={course.courseCode}
                              onChange={e =>
                                updateCourse(
                                  index,
                                  "courseCode",
                                  e.target.value
                                )
                              }
                              required
                            >
                              <option value="" disabled>
                                Select a course
                              </option>
                              {courseList.map(cl => (
                                <option
                                  key={cl.code}
                                  value={cl.code}
                                  disabled={
                                    usedCodes.includes(cl.code) &&
                                    course.courseCode !== cl.code
                                  }
                                >
                                  {cl.name}
                                </option>
                              ))}
                            </select>}
                          </div>

                          <div className="field course-pct-field">
                            <label htmlFor={`att-${index}`}>
                              Attendance % (optional)
                            </label>
                            <div className="percentage-input">
                              <input
                                id={`att-${index}`}
                                type="number"
                                inputMode="decimal"
                                min="0"
                                max="100"
                                step="0.01"
                                placeholder="Not available"
                                value={course.attendancePercentage}
                                onChange={e =>
                                  updateCourse(
                                    index,
                                    "attendancePercentage",
                                    e.target.value
                                  )
                                }

                              />
                              <span aria-hidden="true">%</span>
                            </div>
                          </div>
                        </div>

                        {values.courses.length > 1 && (
                          <button
                            type="button"
                            className="course-remove-btn"
                            onClick={() => removeCourse(index)}
                            aria-label="Remove course"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {values.courses.length < 10 && (
                    <button
                      type="button"
                      className="course-add-btn"
                      onClick={addCourse}
                    >
                      <Plus size={15} /> Add another course
                    </button>
                  )}

                  <p
                    className="field-hint"
                    style={{ marginLeft: 0, marginTop: 14 }}
                  >
                    You can add up to 10 courses. Enter the percentage shown in
                    Student Hub (0–100).
                  </p>
</>}
                  {preview?.separatePreviousResults && (
                    <datalist id="student-course-catalog">
                      {courseList.map(course => <option key={course.code} value={course.code}>{course.name}</option>)}
                    </datalist>
                  )}
                </motion.section>
              )}

              {/* ── Step 3: Review attendance ── */}
              {step === 3 && (
                <motion.section {...stepMotion} key="review"
                  className="form-section"
                  aria-label="Step 3: Review current attendance"
                >
                  <div className="section-heading">
                    <span className="section-number">03</span>
                    <div>
                      <h3>Review your semester</h3>
                      <p>Check your intake, advisor, courses and weekly schedule before saving.</p>
                    </div>
                  </div>

                  {(!preview || (preview.authenticated && !preview.separatePreviousResults)) && semesterList.indexOf(
                    values.semester as (typeof semesterList)[number]
                  ) > 0 && (
                    <details>
                      <summary>Previous semester grades (optional)</summary>
                      {semesterList
                        .slice(
                          0,
                          semesterList.indexOf(
                            values.semester as (typeof semesterList)[number]
                          )
                        )
                        .map(semester => (
                          <fieldset key={semester}>
                            <legend>{semester}</legend>
                            {past
                              .filter(r => r.semester === semester)
                              .map(row => (
                                <p key={row.courseCode}>
                                  {row.courseCode} · {row.grade}{" "}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPast(past.filter(r => r !== row))
                                    }
                                  >
                                    Remove
                                  </button>
                                </p>
                              ))}
                            <label className="field">
                              Add course
                              <select
                                value=""
                                onChange={e =>
                                  setPast([
                                    ...past,
                                    {
                                      semester,
                                      courseCode: e.target.value,
                                      grade: "",
                                    },
                                  ])
                                }
                              >
                                <option value="">Select a course</option>
                                {courseList
                                  .filter(
                                    c =>
                                      !past.some(
                                        r =>
                                          r.semester === semester &&
                                          r.courseCode === c.code
                                      )
                                  )
                                  .map(c => (
                                    <option key={c.code} value={c.code}>
                                      {c.name}
                                    </option>
                                  ))}
                              </select>
                            </label>
                            {past
                              .filter(r => r.semester === semester)
                              .map(row => (
                                <label className="field" key={row.courseCode}>
                                  {row.courseCode} grade
                                  <select
                                    required
                                    value={row.grade}
                                    onChange={e =>
                                      setPast(
                                        past.map(r =>
                                          r === row
                                            ? {
                                                ...r,
                                                grade: e.target.value as Grade,
                                              }
                                            : r
                                        )
                                      )
                                    }
                                  >
                                    <option value="">Select grade</option>
                                    {grades.map(g => (
                                      <option key={g}>{g}</option>
                                    ))}
                                  </select>
                                </label>
                              ))}
                          </fieldset>
                        ))}
                    </details>
                  )}
                  {/* Review card */}
                  <div className="review-card" aria-labelledby="review-heading">
                    <div className="review-heading-row">
                      <div>
                        <span className="review-kicker">FINAL CHECK</span>
                        <h3 id="review-heading">Semester summary</h3>
                      </div>
                      <span className="review-badge">
                        <Check size={13} aria-hidden="true" /> Ready to save
                      </span>
                    </div>
                    <dl className="review-identity">
                      <div>
                        <dt>Full name</dt>
                        <dd>{values.fullName.trim()}</dd>
                        {preview?.authenticated && <><dt>Country of origin</dt><dd>{country.trim()}</dd></>}
                      </div>
                      <div>
                        <dt>Student ID</dt>
                        <dd>{values.studentId.trim()}</dd>
                      </div>
                      <div>
                        <dt>Student advisor</dt>
                        <dd>{values.studentAdvisor.trim()}</dd>
                      </div>
                      <div>
                        <dt>Intake</dt>
                        <dd>
                          {formatIntake(
                            values.intakeYear as (typeof intakeList)[number]
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>Semester</dt>
                        <dd>{values.semester ? semesterLabel(values.semester as (typeof semesterList)[number]) : "—"}</dd>
                      </div>
                      <div>
                        <dt>School</dt>
                        <dd>{values.school || "—"}</dd>
                      </div>
                      <div>
                        <dt>Programme</dt>
                        <dd>{values.programme || "—"}</dd>
                      </div>
                    </dl>
                    <ul
                      className="review-courses"
                      aria-label="Course attendance summary"
                    >
                      {values.courses.map((c, i) => (
                        <li key={i}>
                          <span>
                            {c.courseName || c.courseCode || `Course ${i + 1}`}
                          </span>
                          <strong>
                            {preview?.separatePreviousResults ? `${c.creditEntry||"—"} credits · ${c.classesPerWeek||"—"} classes/week` : c.attendancePercentage
                              ? `${c.attendancePercentage}%`
                              : "—"}
                          </strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.section>
              )}

              <div className="form-actions">
                {step > 1 ? (
                  <button
                    className="back-button"
                    type="button"
                    disabled={submit.isPending || saving}
                    onClick={handleBack}
                  >
                    <ArrowLeft size={16} aria-hidden="true" /> Back
                  </button>
                ) : (
                  <span className="required-note">
                    <span className="required-mark">*</span> Required fields
                  </span>
                )}
                <div className="form-actions-end">
                  {step < 3 ? (
                    <button className="primary-button" type="submit">
                      <span>
                        {step === 1
                          ? "Continue to courses"
                          : "Review semester"}
                      </span>
                      <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      className="primary-button"
                      type="submit"
                      disabled={submit.isPending || saving}
                    >
                      <span>
                        {(submit.isPending || saving) ? "Saving…" : (preview?.separatePreviousResults?"Save semester":"Submit response")}
                      </span>
                      {!submit.isPending && !saving && (
                        <ArrowRight size={17} aria-hidden="true" />
                      )}
                      {(submit.isPending || saving) && (
                        <span className="button-spinner" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}
            </form>
          </>
        )}
      </section>

      <footer className="page-footer">
        <span>{preview?.separatePreviousResults?"STUDENT PORTAL · ACADEMICS":"AIU · ACADEMIC RESEARCH"}</span>
        <span>{preview?.separatePreviousResults?"Review your changes before saving":"Student data collection · Not an official AIU portal"}</span>
      </footer>
    </Container>
  );
}
