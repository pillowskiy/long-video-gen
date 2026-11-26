import { readFileSync } from 'node:fs';

import { z } from 'zod';

/** The part of JSON Schema that fal's endpoint schemas use for their inputs. */
type Schema = {
  $ref?: string | undefined;
  type?: string | undefined;
  enum?: unknown[] | undefined;
  anyOf?: Schema[] | undefined;
  properties?: Record<string, Schema> | undefined;
  required?: string[] | undefined;
  items?: Schema | undefined;
  minimum?: number | undefined;
  maximum?: number | undefined;
  exclusiveMinimum?: number | undefined;
  exclusiveMaximum?: number | undefined;
  minLength?: number | undefined;
  maxLength?: number | undefined;
  maxItems?: number | undefined;
  additionalProperties?: boolean | Schema | undefined;
};

const schema: z.ZodType<Schema> = z.object({
  $ref: z.string().optional(),
  type: z.string().optional(),
  enum: z.array(z.unknown()).optional(),
  get anyOf() {
    return z.array(schema).optional();
  },
  get properties() {
    return z.record(z.string(), schema).optional();
  },
  required: z.array(z.string()).optional(),
  get items() {
    return schema.optional();
  },
  minimum: z.number().optional(),
  maximum: z.number().optional(),
  exclusiveMinimum: z.number().optional(),
  exclusiveMaximum: z.number().optional(),
  minLength: z.number().optional(),
  maxLength: z.number().optional(),
  maxItems: z.number().optional(),
  get additionalProperties() {
    return z.union([z.boolean(), schema]).optional();
  },
});

const document = z.object({
  paths: z.record(
    z.string(),
    z.object({
      post: z
        .object({
          requestBody: z.object({
            content: z.object({ 'application/json': z.object({ schema }) }),
          }),
        })
        .optional(),
    }),
  ),
  components: z.object({ schemas: z.record(z.string(), schema) }),
});

const record = z.record(z.string(), z.unknown());

const TYPES: Record<string, (value: unknown) => boolean> = {
  string: (value) => typeof value === 'string',
  number: (value) => typeof value === 'number',
  integer: (value) => Number.isInteger(value),
  boolean: (value) => typeof value === 'boolean',
  array: (value) => Array.isArray(value),
  object: (value) => record.safeParse(value).success && !Array.isArray(value),
  null: (value) => value === null,
};

/**
 * What is wrong with an input by an endpoint's saved OpenAPI schema: required fields, types, enums
 * and ranges, and any field the endpoint does not declare, since fal would silently ignore a typo,
 * unless the schema passes fields it does not declare through.
 */
export function problemsWith(input: unknown, file: string, endpoint: string): string[] {
  const text = readFileSync(new URL(`../schemas/${file}.json`, import.meta.url), 'utf8');
  const raw: unknown = JSON.parse(text);
  const { paths, components } = document.parse(raw);
  const body = paths[`/${endpoint}`]?.post?.requestBody.content['application/json'].schema;
  if (!body) throw new Error(`${file}.json has no POST for ${endpoint}`);

  const resolve = (reference: string): Schema => {
    const found = components.schemas[reference.replace('#/components/schemas/', '')];
    if (!found) throw new Error(`${file}.json has no ${reference}`);
    return found;
  };

  const check = (value: unknown, at: Schema, path: string): string[] => {
    if (at.$ref) return check(value, resolve(at.$ref), path);
    if (at.anyOf) {
      const fits = at.anyOf.some((option) => check(value, option, path).length === 0);
      return fits ? [] : [`${path} matches none of ${JSON.stringify(at.anyOf)}`];
    }

    const typed = at.type ? (TYPES[at.type]?.(value) ?? false) : true;
    if (!typed) return [`${path} is ${JSON.stringify(value)}, not ${at.type}`];

    const problems: string[] = [];
    if (at.enum && !at.enum.includes(value))
      problems.push(`${path} is ${JSON.stringify(value)}, not one of ${JSON.stringify(at.enum)}`);

    if (typeof value === 'number') {
      if (at.minimum !== undefined && value < at.minimum)
        problems.push(`${path} is below ${at.minimum}`);
      if (at.maximum !== undefined && value > at.maximum)
        problems.push(`${path} is above ${at.maximum}`);
      if (at.exclusiveMinimum !== undefined && value <= at.exclusiveMinimum)
        problems.push(`${path} is not above ${at.exclusiveMinimum}`);
      if (at.exclusiveMaximum !== undefined && value >= at.exclusiveMaximum)
        problems.push(`${path} is not below ${at.exclusiveMaximum}`);
    }
    if (typeof value === 'string') {
      if (at.minLength !== undefined && value.length < at.minLength)
        problems.push(`${path} is shorter than ${at.minLength}`);
      if (at.maxLength !== undefined && value.length > at.maxLength)
        problems.push(`${path} is longer than ${at.maxLength}`);
    }
    if (Array.isArray(value)) {
      if (at.maxItems !== undefined && value.length > at.maxItems)
        problems.push(`${path} has more than ${at.maxItems} items`);
      const { items } = at;
      if (items)
        problems.push(...value.flatMap((item, index) => check(item, items, `${path}[${index}]`)));
    }

    const fields = record.safeParse(value);
    if (at.properties && fields.success) {
      const declared = at.properties;
      const missing = (at.required ?? []).filter((name) => !(name in fields.data));
      problems.push(...missing.map((name) => `${path}.${name} is required`));

      for (const [name, field] of Object.entries(fields.data)) {
        const known = declared[name];
        const open = at.additionalProperties === true;
        if (known) problems.push(...check(field, known, `${path}.${name}`));
        else if (!open) problems.push(`${path}.${name} is not a field of ${endpoint}`);
      }
    }
    return problems;
  };

  return check(input, body, 'input');
}
