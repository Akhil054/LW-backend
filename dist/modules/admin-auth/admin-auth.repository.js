import { and, eq, sql } from 'drizzle-orm';
import { adminListViews, adminUsers } from '../../database/schema.js';
const IDENTITY = {
    id: adminUsers.id,
    name: adminUsers.name,
    email: adminUsers.email,
    role: adminUsers.role,
};
export const createAdminUserRepository = (db) => ({
    async findActiveByEmail(email) {
        const [row] = await db
            .select({ ...IDENTITY, passwordHash: adminUsers.passwordHash })
            .from(adminUsers)
            .where(and(eq(adminUsers.email, email), eq(adminUsers.isActive, true)));
        return row;
    },
    async findActiveById(id) {
        const [row] = await db
            .select(IDENTITY)
            .from(adminUsers)
            .where(and(eq(adminUsers.id, id), eq(adminUsers.isActive, true)));
        return row;
    },
    async recordLogin(id) {
        await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, id));
    },
    /** Records that the admin opened a list now (database clock). */
    async markListSeen(adminId, submissionType) {
        await db
            .insert(adminListViews)
            .values({ adminId, submissionType, seenAt: sql `now()` })
            .onConflictDoUpdate({
            target: [adminListViews.adminId, adminListViews.submissionType],
            set: { seenAt: sql `now()` },
        });
    },
    listSeenTimes: (adminId) => db
        .select({ submissionType: adminListViews.submissionType, seenAt: adminListViews.seenAt })
        .from(adminListViews)
        .where(eq(adminListViews.adminId, adminId)),
    async insert(admin) {
        const [row] = await db.insert(adminUsers).values(admin).returning(IDENTITY);
        return row;
    },
});
//# sourceMappingURL=admin-auth.repository.js.map