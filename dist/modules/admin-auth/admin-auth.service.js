import { ADMIN_LIMITS } from '../../constants/admin.constants.js';
import { createAdminUserRepository } from './admin-auth.repository.js';
import { DUMMY_PASSWORD_HASH, verifyPassword } from '../../common/helpers/password.helper.js';
import { createSessionToken, verifySessionToken, } from '../../common/helpers/session-token.helper.js';
const SESSION_SECONDS = ADMIN_LIMITS.SESSION_HOURS * 3600;
export const createAdminAuthService = (db, sessionSecret) => {
    const users = createAdminUserRepository(db);
    return {
        /** Returns the admin and a signed session token, or null for any wrong email/password. */
        async login(email, password) {
            const found = await users.findActiveByEmail(email);
            // An unknown email still costs one hash check, so timing does not reveal valid emails.
            const valid = await verifyPassword(password, found?.passwordHash ?? DUMMY_PASSWORD_HASH);
            if (!found || !valid)
                return null;
            await users.recordLogin(found.id);
            const { passwordHash: _hash, ...admin } = found;
            const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
            return { admin, token: createSessionToken({ sub: admin.id, exp }, sessionSecret) };
        },
        /** The active admin behind a session token; a deactivated admin is signed out at once. */
        async authenticate(token) {
            const payload = token ? verifySessionToken(token, sessionSecret) : null;
            return payload ? ((await users.findActiveById(payload.sub)) ?? null) : null;
        },
    };
};
//# sourceMappingURL=admin-auth.service.js.map