import { and, eq } from 'drizzle-orm';
import type { AdminRole } from '../../constants/admin.constants.js';
import type { Database } from '../../database/client.js';
import { adminUsers } from '../../database/schema.js';

/** What the rest of the app knows about a signed-in admin (never the password hash). */
export interface AdminIdentity {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
}

const IDENTITY = {
  id: adminUsers.id,
  name: adminUsers.name,
  email: adminUsers.email,
  role: adminUsers.role,
};

export const createAdminUserRepository = (db: Database) => ({
  async findActiveByEmail(email: string) {
    const [row] = await db
      .select({ ...IDENTITY, passwordHash: adminUsers.passwordHash })
      .from(adminUsers)
      .where(and(eq(adminUsers.email, email), eq(adminUsers.isActive, true)));
    return row;
  },

  async findActiveById(id: number): Promise<AdminIdentity | undefined> {
    const [row] = await db
      .select(IDENTITY)
      .from(adminUsers)
      .where(and(eq(adminUsers.id, id), eq(adminUsers.isActive, true)));
    return row;
  },

  async recordLogin(id: number): Promise<void> {
    await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, id));
  },

  async insert(admin: Omit<AdminIdentity, 'id'> & { passwordHash: string }) {
    const [row] = await db.insert(adminUsers).values(admin).returning(IDENTITY);
    return row;
  },
});

export type AdminUserRepository = ReturnType<typeof createAdminUserRepository>;
