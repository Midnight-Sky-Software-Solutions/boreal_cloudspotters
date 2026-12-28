import type { CustomField } from "@/lib/types";
import { FIELD_UI, fieldLabel } from "@/lib/fields";

export function CustomFieldInput({ field, name, value }: { field: CustomField; name: string; value?: string | null }) {
  const label = fieldLabel(field);
  const options = FIELD_UI[field.name]?.options;

  if (field.dataType === "Boolean") {
    return (
      <label className="check">
        <input type="checkbox" name={name} value="true" defaultChecked={value === "true"} required={field.isRequired} />
        {label}
      </label>
    );
  }
  return (
    <label>
      {label}
      {options ? (
        <select name={name} defaultValue={value ?? ""} required={field.isRequired}>
          <option value="">Choose…</option>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      ) : (
        <input
          name={name}
          type={field.dataType === "Number" ? "number" : field.dataType === "Date" ? "date" : "text"}
          {...(field.dataType === "Number" ? { min: 0, step: "any" } : { maxLength: 200 })}
          defaultValue={value ?? ""}
          required={field.isRequired}
        />
      )}
    </label>
  );
}
