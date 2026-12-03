import "server-only";
import { startOfMonth, ubInstant, ubToday } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { cache } from "react";
import { must } from "./util";

const OPEN_STAGES = "(enrolled,lost)";

/**
 * The information officer's desk: calls due today or overdue, leads and students registered this month, and classes
 * that still have free seats. Cached per request: the tiles and the tables share one fetch.
 */
export const getAdmissionsDesk = cache(async () => {
  const supabase = await createClient();
  const today = ubToday();
  const monthStart = ubInstant(startOfMonth(today)).toISOString();

  const [calls, callCount, openLeads, newLeads, newStudents, groups] = await Promise.all([
    supabase
      .from("leads")
      .select("id, full_name, phone, stage, interest, next_follow_up")
      .not("stage", "in", OPEN_STAGES)
      .lte("next_follow_up", today)
      .order("next_follow_up")
      .limit(10),
    supabase.from("leads").select("id", { count: "exact", head: true }).not("stage", "in", OPEN_STAGES).lte("next_follow_up", today),
    supabase.from("leads").select("id", { count: "exact", head: true }).not("stage", "in", OPEN_STAGES),
    supabase.from("leads").select("id", { count: "exact", head: true }).gte("created_at", monthStart),
    supabase.from("students").select("id", { count: "exact", head: true }).gte("created_at", monthStart),
    supabase
      .from("group_overview")
      .select("id, code, course_name, start_date, start_time, end_time, weekdays, teacher_name, enrolled, capacity, status")
      .in("status", ["planned", "active"])
      .order("start_date"),
  ]);

  return {
    today,
    calls: must(calls),
    callCount: callCount.count ?? 0,
    openLeads: openLeads.count ?? 0,
    newLeads: newLeads.count ?? 0,
    newStudents: newStudents.count ?? 0,
    openGroups: must(groups)
      .map((g) => ({ ...g, free: Math.max((g.capacity ?? 0) - (g.enrolled ?? 0), 0) }))
      .filter((g) => g.free > 0),
  };
});
