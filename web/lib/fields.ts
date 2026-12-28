// Presentation hints for the tenant's custom fields. Membership Core has no Select type,
// so favorite_cloud_type is a Text field with options enforced by this site.
import type { CustomField, CustomValue } from "./types";

export const FIELD_UI: Record<string, { label: string; options?: string[] }> = {
  favorite_cloud_type: {
    label: "Favourite cloud",
    options: ["Cumulus", "Stratus", "Cirrus", "Nimbostratus", "Lenticular", "Mammatus"],
  },
  kettle_capacity_liters: { label: "Kettle capacity (litres)" },
  chapter_region: { label: "Chapter region" },
  waiver_signed: { label: "I accept the (fictional) cloud-gazing waiver" },
};

export const fieldLabel = (field: CustomField) => FIELD_UI[field.name]?.label ?? field.name;

/** Validates raw form values against the definitions; only member-editable fields are accepted. */
export function toCustomValues(
  fields: CustomField[],
  read: (fieldId: string) => string,
): { values: CustomValue[]; errors: string[] } {
  const values: CustomValue[] = [];
  const errors: string[] = [];
  for (const field of fields.filter((f) => f.isMemberEditable)) {
    let value = read(field.fieldId).trim();
    const label = fieldLabel(field);
    if (field.dataType === "Boolean") value = value === "true" || value === "on" ? "true" : "false";

    if (field.isRequired && (!value || (field.dataType === "Boolean" && value !== "true"))) {
      errors.push(`${label} is required.`);
      continue;
    }
    if (value.length > 200) errors.push(`${label} is too long.`);
    else if (value && field.dataType === "Number" && !(Number.isFinite(Number(value)) && Number(value) >= 0))
      errors.push(`${label} must be a positive number.`);
    else if (value && FIELD_UI[field.name]?.options && !FIELD_UI[field.name].options!.includes(value))
      errors.push(`${label} must be one of the listed options.`);
    else values.push({ fieldId: field.fieldId, value: value || null });
  }
  return { values, errors };
}
