import { randomBytes, createHash } from "crypto";

// ============================================================================
// API Key Generation & Hashing Utilities
// ============================================================================

/**
 * Generate a new API key with a prefix and SHA-256 hash.
 * The key format is: cms_<32 random hex chars>
 * The prefix is the first 8 characters of the key for display purposes.
 * The hash is used for secure storage and lookup.
 */
export function generateApiKey(): {
  key: string;
  prefix: string;
  hash: string;
} {
  const randomPart = randomBytes(32).toString("hex");
  const key = `cms_${randomPart}`;
  const prefix = key.slice(0, 12);
  const hash = hashApiKey(key);

  return { key, prefix, hash };
}

/**
 * Hash an API key using SHA-256 for secure storage.
 */
export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}
