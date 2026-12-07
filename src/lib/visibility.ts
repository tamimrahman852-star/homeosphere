export type Rule = { target_question_id: string; source_question_id: string; operator: "eq" | "neq" | "in" | "gt" | "lt"; value: unknown };
export function isVisible(qid: string, rules: Rule[], answers: Record<string, unknown>) {
  return rules.filter((r) => r.target_question_id === qid).every((r) => {
    const a = answers[r.source_question_id];
    switch (r.operator) {
      case "eq": return a === r.value;
      case "neq": return a !== r.value;
      case "in": return Array.isArray(r.value) && r.value.includes(a as never);
      case "gt": return Number(a) > Number(r.value);
      case "lt": return Number(a) < Number(r.value);
    }
  });
}
export const isEmpty = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
