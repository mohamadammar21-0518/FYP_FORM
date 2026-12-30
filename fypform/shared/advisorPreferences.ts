export const defaults = {
  hidden: false,
  weekly: true,
  message: true,
  booking: true,
  counts: true,
};

export function readPreferences(raw: string | null) {
  const values = { ...defaults };
  try {
    const saved = JSON.parse(raw ?? "{}");
    for (const key of Object.keys(values) as (keyof typeof values)[]) {
      if (typeof saved?.[key] === "boolean") values[key] = saved[key];
    }
  } catch {
    return values;
  }
  return values;
}

export function showUpdate(kind: string, settings: typeof defaults) {
  if (kind === "weekly") return settings.weekly;
  if (kind === "message") return settings.message;
  return settings.booking;
}
