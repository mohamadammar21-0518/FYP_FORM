export function academicGoal(
  cgpa: number,
  counted: number,
  upcoming: number,
  target: number
) {
  if (
    ![cgpa, counted, upcoming, target].every(Number.isFinite) ||
    cgpa < 0 ||
    cgpa > 4 ||
    target < 0 ||
    target > 4 ||
    counted <= 0 ||
    upcoming <= 0
  )
    return null;
  const points = cgpa * counted,
    total = counted + upcoming;
  const required = (target * total - points) / upcoming;
  return {
    required: Math.max(0, Math.ceil(required * 100 - 1e-8) / 100),
    possible: required <= 4 + 1e-10,
    maximum: (points + upcoming * 4) / total,
  };
}
