import { addDays, addMonths } from "@eam/db";

/** A stage of a course, e.g. the six-month programme's 1.5 months of grammar. Kept in order in courses.stages. */
export type CourseStage = { name: string; months: number };

/** The stages in a courses.stages value (JSON from the database), without anything malformed. */
export function courseStages(value: unknown): CourseStage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    const { name, months } = (item ?? {}) as Partial<CourseStage>;
    return typeof name === "string" && typeof months === "number" && months > 0 ? [{ name, months }] : [];
  });
}

export const stageMonths = (stages: CourseStage[]) => stages.reduce((sum, stage) => sum + stage.months, 0);

/** "Grammar 1.5 сар, Academic reading 1.5 сар, IELTS 3 сар" */
export const stagesLabel = (stages: CourseStage[]) => stages.map((stage) => `${stage.name} ${stage.months} сар`).join(", ");

/** The stages of a class that starts on a given day, with each one's first and last day. Nobody types an end date. */
export function stagePlan(stages: CourseStage[], startDate: string) {
  return stages.map((stage, i) => {
    const before = stageMonths(stages.slice(0, i));
    return { ...stage, start_date: addMonths(startDate, before), end_date: addDays(addMonths(startDate, before + stage.months), -1) };
  });
}
