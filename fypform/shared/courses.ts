export const courseList = [
  { code: "BEE2013", name: "BEE2013 – High Impact Business Presentation" },
  { code: "CCC1323", name: "CCC1323 – Discrete Mathematics" },
  { code: "MPU3412", name: "MPU3412 – Social Business 1" },
  { code: "BIS2013", name: "BIS2013 – Information Systems" },
  { code: "BIS2023", name: "BIS2023 – Database Management" },
  { code: "BIS3013", name: "BIS3013 – System Analysis & Design" },
  { code: "BIS3023", name: "BIS3023 – Web Technologies" },
  { code: "BIS3033", name: "BIS3033 – Network & Communications" },
  { code: "BIS3043", name: "BIS3043 – IT Project Management" },
  { code: "BIS3053", name: "BIS3053 – Human Computer Interaction" },
  { code: "BIS4013", name: "BIS4013 – Information Security" },
  { code: "BIS4023", name: "BIS4023 – Business Intelligence" },
  { code: "BIS4033", name: "BIS4033 – Cloud Computing" },
  { code: "BIT2013", name: "BIT2013 – Programming Fundamentals" },
  { code: "BIT2023", name: "BIT2023 – Data Structures & Algorithms" },
  { code: "BIT3013", name: "BIT3013 – Software Engineering" },
  { code: "BIT3023", name: "BIT3023 – Operating Systems" },
  { code: "BIT4013", name: "BIT4013 – Artificial Intelligence" },
  { code: "MPU3113", name: "MPU3113 – Bahasa Malaysia" },
  { code: "MPU3123", name: "MPU3123 – Malaysian Studies" },
  { code: "MPU3143", name: "MPU3143 – Ethnic Relations" },
  { code: "MPU3163", name: "MPU3163 – Integrity & Anti-Corruption" },
  { code: "GEB1013", name: "GEB1013 – English Communication" },
  { code: "GEB2013", name: "GEB2013 – Business Communication" },
  { code: "GEB3013", name: "GEB3013 – Professional Communication" },
  { code: "MAT1013", name: "MAT1013 – Mathematics for Computing" },
  { code: "STT1013", name: "STT1013 – Statistics" },
] as const;

export type CourseCode = (typeof courseList)[number]["code"];

export type CourseAttendanceEntry = {
  courseCode: string;
  courseName: string;
  attendancePercentage: number | null;
  grade?: Grade;
};

export const semesterList = [
  "Semester 1",
  "Semester 2",
  "Semester 3",
  "Semester 4",
  "Semester 5",
  "Semester 6",
  "Semester 7",
  "Semester 8",
  "Semester 9",
] as const;

export type Semester = (typeof semesterList)[number];

export const studyYears = [1, 2, 3] as const;
export const semestersPerYear = 3;

export function studyYearForSemester(semester: string) {
  const index = semesterList.findIndex(value => value === semester);
  return index < 0 ? null : Math.floor(index / semestersPerYear) + 1;
}

export function semesterLabel(semester: Semester) {
  const index = semesterList.indexOf(semester);
  return (
    "Year " +
    studyYearForSemester(semester) +
    " · Semester " +
    ((index % semestersPerYear) + 1) +
    " (" +
    semester +
    " overall)"
  );
}

export function matchesPrintedSemester(semester: Semester, printed?: string) {
  if (!printed?.trim()) return true;
  const number = printed.trim().match(/^(?:semester\s+)?(\d+)$/i)?.[1];
  if (!number) return false;
  const index = semesterList.indexOf(semester);
  return (
    Number(number) === index + 1 ||
    Number(number) === (index % semestersPerYear) + 1
  );
}

const firstIntakeYear = 2020;
const latestIntakeYear = Math.min(2098, new Date().getFullYear() + 1);
export const intakeList = Array.from(
  { length: latestIntakeYear - firstIntakeYear + 1 },
  (_, index) => latestIntakeYear - index
).flatMap(year => [
  year + "/" + (year + 1) + " October",
  year === 2026 ? "2026/27 March" : year + "/" + (year + 1) + " March",
]);

export function isValidIntake(intake: string) {
  const match = formatIntake(intake).match(/^(20\d{2})\/(20\d{2}) (March|October)$/);
  return !!match && Number(match[2]) === Number(match[1]) + 1;
}

export function formatIntake(intake: (typeof intakeList)[number]) {
  return intake === "2026/27 March" ? "2026/2027 March" : intake;
}
export const grades = [
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "C-",
  "D",
  "F",
] as const;
export type Grade = (typeof grades)[number];
export type PastGrade = { semester: string; courseCode: string; grade: Grade };

export const schoolList = [
  {
    name: "Centre for Foundation and General Studies",
    programmes: ["Foundation in Arts", "Foundation in Computing"],
  },
  {
    name: "School of Computing and Informatics",
    programmes: [
      "Bachelor in Data Science (Honours)",
      "Bachelor in Information Systems (Honours)",
      "Bachelor in Information Technology (Honours)",
    ],
  },
  {
    name: "School of Business and Entrepreneurship",
    programmes: [
      "Bachelor in Business Administration (Honours)",
      "Bachelor in Accounting (Honours)",
      "Bachelor in Finance (Honours)",
    ],
  },
  {
    name: "School of Social Sciences and Humanities",
    programmes: [
      "Bachelor in Communication (Honours)",
      "Bachelor in Psychology (Honours)",
      "Bachelor in English Language Studies (Honours)",
    ],
  },
] as const;

export type SchoolName = (typeof schoolList)[number]["name"];
