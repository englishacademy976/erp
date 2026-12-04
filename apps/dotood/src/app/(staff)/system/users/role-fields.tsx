"use client";

import { EMPLOYEE_ROLES, type AppRole } from "@eam/core";
import { roleLabels } from "@eam/db";
import { Field, Select } from "@eam/ui";
import { useState } from "react";

/** The role, and for a teacher whose classes they see. `teachers` are the records this account may have: free ones and its own. */
export function RoleFields({
  id,
  role: initialRole,
  teacherId = "",
  teachers,
}: {
  id: string;
  role: AppRole;
  teacherId?: string;
  teachers: { id: string; full_name: string }[];
}) {
  const [role, setRole] = useState<string>(initialRole);
  return (
    <>
      <Field label="Эрх" htmlFor={`role-${id}`}>
        <Select id={`role-${id}`} name="role" value={role} onChange={(e) => setRole(e.target.value)}>
          {EMPLOYEE_ROLES.map((r) => (
            <option key={r} value={r}>
              {roleLabels[r]}
            </option>
          ))}
        </Select>
      </Field>
      {role === "teacher" ? (
        <Field label="Аль багш вэ?" htmlFor={`teacher-${id}`} hint="Сонгосон багшийн анги, хуваарь, цагийг харна.">
          <Select id={`teacher-${id}`} name="teacher_id" defaultValue={teacherId}>
            <option value="">Дараа сонгоно</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
    </>
  );
}
