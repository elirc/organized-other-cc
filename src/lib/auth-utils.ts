import { Session } from "next-auth";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

/**
 * Get the current user with their role from the session.
 */
export async function getCurrentUser(session: Session | null) {
  if (!session?.user?.id) {
    return null;
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      bio: true,
    },
  });

  if (!user) {
    return null;
  }

  return {
    ...user,
    role: session.user.role,
  };
}

/**
 * Require authentication. Throws an error if the session is not valid.
 */
export function requireAuth(session: Session | null): asserts session is Session {
  if (!session?.user?.id) {
    throw new Error("Authentication required");
  }
}

/**
 * Require a specific role. Throws an error if the user does not have
 * one of the allowed roles.
 */
export function requireRole(session: Session | null, roles: string[]) {
  requireAuth(session);

  if (!roles.includes(session.user.role)) {
    throw new Error(
      `Access denied. Required roles: ${roles.join(", ")}. Your role: ${session.user.role}`
    );
  }
}

/**
 * Hash a plain-text password using bcrypt.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

/**
 * Verify a plain-text password against a bcrypt hash.
 */
export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
