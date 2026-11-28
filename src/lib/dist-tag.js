const TAG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,213}$/;
const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

export function validateDistTag(tag) {
  if (typeof tag !== 'string' || !TAG_PATTERN.test(tag)) {
    return { valid: false, reason: 'Dist-tag must be 1–214 characters and contain only letters, numbers, dots, underscores, or hyphens; it must start with a letter or number.' };
  }
  if (VERSION_PATTERN.test(tag)) {
    return { valid: false, reason: 'A dist-tag cannot be a valid semantic version.' };
  }
  return { valid: true, value: tag };
}

export function assertDistTag(tag) {
  const result = validateDistTag(tag);
  if (!result.valid) throw new Error(`Invalid npm dist-tag "${String(tag)}": ${result.reason}`);
  return result.value;
}
