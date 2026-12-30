export type KnowledgeSource = { id: string; title: string; text: string; url?: string; reviewedAt?: string };
const regulations = "https://aiu.edu.my/wp-content/uploads/2025/08/AIU-ACADEMIC-REGULATIONS-FOR-UNDERGRADUATE-AND-FOUNDATION-STUDIES-PROGRAMMES.pdf";
const sci = "https://aiu.edu.my/wp-content/uploads/2026/05/2026-SCI-ACADEMIC-HANDBOOK-2026_DRAFT8-APR26.pdf";

// Short paraphrases of publicly linked official sources, checked 8 December 2026.
// Keep edition and section qualifiers; these are not personalised academic decisions.
export const officialSources: KnowledgeSource[] = [
  { id: "AIU-INTEGRITY", title: "Academic Regulations, sections 11.4–11.5 and 12.1.4", url: regulations + "#page=36", reviewedAt: "2026-12-08", text: "The regulations linked by AMD require acknowledgment of generative AI and appropriate citations. Submitted work must demonstrate the student's understanding; generating entire assignments or assessments is prohibited. Presenting others' work without reference is plagiarism. Check the assessment's own instructions before using AI." },
  { id: "AIU-ATTENDANCE", title: "Academic Regulations, section 5.1", url: regulations + "#page=18", reviewedAt: "2026-12-08", text: "Section 5.1 sets minimum attendance at 80%. Students should promptly explain absences to lecturers. Low attendance can lead to formal examination barring. Portal percentages are student-reported and do not establish official eligibility; consult the lecturer or AMD." },
  { id: "AIU-GRADES", title: "Academic Regulations, table 6.1", url: regulations + "#page=19", reviewedAt: "2026-12-08", text: "For intake 2024/2025 onward, table 6.1 lists grade points: A+ and A 4.00; A- 3.67; B+ 3.33; B 3.00; B- 2.67; C+ 2.33; C 2.00; C- 1.67; D+ 1.33; D 1.00; F 0.00. Do not apply this automatically to earlier intakes or overwrite printed GPA/CGPA." },
  { id: "AIU-SCI", title: "SCI programme information", url: "https://aiu.edu.my/school-of-computing-and-informatics/", reviewedAt: "2026-12-08", text: "The official SCI page lists Bachelor in Data Science (Honours) as 120 credit hours over three years and nine semesters. This requirement is specific to that programme; recorded cumulative credits alone do not confirm graduation eligibility." },
  { id: "AIU-FYP", title: "SCI Academic Handbook 2026, section 3.2.3, printed page 45", url: sci + "#page=47", reviewedAt: "2026-12-08", text: "The official SCI-linked 2026 handbook lists Data Science CDP3013 Project 1 (3 credits, prerequisite CCC2143, year 2 semester 3), then CDP3026 Project 2 (6 credits, prerequisite CDP3013, year 3 semester 1). These are curriculum placements, not submission deadlines or assessment weights. The published filename contains DRAFT; confirm cohort applicability with SCI." },
  { id: "AIU-CALENDAR", title: "Undergraduate academic calendar 2026/2027", url: "https://aiu.edu.my/wp-content/uploads/2026/05/UGP-Academic-Calendar-2026.2027.pdf", reviewedAt: "2026-12-08", text: "AIU publishes an undergraduate academic calendar for 2026/2027. Use the linked document for general teaching and examination periods, not FYP-specific deadlines. One teaching-period row prints a year inconsistent with its session; ask AMD to confirm ambiguous dates instead of silently correcting them." },
  { id: "AIU-ADVISING", title: "Academic Advisory Handbook, advisee consent, PDF page 21", url: "https://aiu.edu.my/PDF/AMD/handbook/Academic-Advisory-Handbook(23-March-2021).pdf#page=21", reviewedAt: "2026-12-08", text: "The 2021 advisory handbook still linked by AMD asks advisees to prepare before meetings, understand their curriculum and university rules, and meet their advisor at least twice each semester. Confirm current scheduling with the assigned advisor." },
];

export function linkSourceCitations(markdown: string) {
  return markdown.replace(/\[(AIU-[A-Z]+)\](?!\()/g, (match, id: string) => {
    const source = officialSources.find(item => item.id === id);
    return source?.url ? `[${id}](${source.url})` : match;
  });
}
