import { z } from 'zod';

export const envSchema = z.object({
  DATABASE_HOST: z.string().min(1, 'DATABASE_HOST обязателен'),

  DATABASE_PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535),

  DATABASE_USER: z.string().min(1, 'DATABASE_USER обязателен'),

  DATABASE_PASSWORD: z.string().min(1, 'DATABASE_PASSWORD обязателен'),

  DATABASE_NAME: z.string().min(1, 'DATABASE_NAME обязателен'),

  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET должен содержать минимум 32 символа'),

  PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(3000),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(
  config: Record<string, unknown>,
): EnvConfig {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const errors = result.error.issues
      .map((issue) => {
        const field = issue.path.join('.');
        return `${field}: ${issue.message}`;
      })
      .join('\n');

    throw new Error(
      `Ошибка конфигурации окружения:\n${errors}`,
    );
  }

  return result.data;
}
