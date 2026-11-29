import { z } from 'zod';
import { Errors } from './errors';

/** Kiểm tra dữ liệu vào bằng schema; lỗi trả về theo từng ô (details.fields). */
export function parse<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const r = schema.safeParse(input);
  if (r.success) return r.data;
  const fields: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const key = issue.path.join('.') || '_';
    if (!fields[key]) fields[key] = issue.message;
  }
  throw Errors.validation(fields);
}
