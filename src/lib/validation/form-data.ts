/** Returns a submitted text field, or an empty string if it is missing. */
export function getText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}
