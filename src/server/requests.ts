import { z } from "zod";
export const credentials = z.strictObject({
  email: z.string().trim().max(254).pipe(z.email()),
  password: z.string().min(1).max(1024),
});
export function sameOrigin(request: Request, origin: string | undefined) {
  if (!origin) return false;
  const expected = new URL(origin);
  return (
    request.headers.get("origin") === expected.origin &&
    request.headers.get("host") === expected.host
  );
}
export async function jsonBody(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    return null;
  const reader = request.body?.getReader();
  if (!reader) return {};
  const decoder = new TextDecoder();
  let text = "",
    size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 65536) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch {
    return null;
  }
}
