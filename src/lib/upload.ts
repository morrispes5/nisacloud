export const partSize = 5 * 1024 * 1024;
export const multipartAt = 2 * partSize;
export const maxBytes = 50_000_000;
export const formats: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export function mimeFor(name: string) {
  const ext = name.match(/\.([a-z]+)$/i)?.[1].toLowerCase();
  return ext && Object.hasOwn(formats, ext) ? formats[ext] : undefined;
}
