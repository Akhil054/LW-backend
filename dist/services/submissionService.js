import { GENERAL_APPLICATION_TITLE } from '../constants/careerConstants.js';
import { DUPLICATE_WINDOW_HOURS } from '../constants/referenceConstants.js';
import { createPublicSubmissionRepository } from '../repositories/publicSubmissionRepository.js';
const toReceipt = (row) => ({
    id: String(row.id),
    referenceNo: row.referenceNo,
    createdAt: row.createdAt.toISOString(),
});
const metaColumns = (meta, sourcePage) => ({
    consentAt: meta.receivedAt,
    sourcePage,
    ipHash: meta.ipHash,
    userAgent: meta.userAgent,
});
export const createSubmissionService = (db) => {
    const repository = createPublicSubmissionRepository(db);
    return {
        /**
         * Saves a demo request unless the same email asked about the same product or service within
         * DUPLICATE_WINDOW_HOURS.DEMO_REQUEST; then the earlier receipt is returned instead.
         */
        createDemoRequest: (input, meta) => db.transaction(async (tx) => {
            const demos = createPublicSubmissionRepository(tx);
            await demos.lockDemoKey(`${input.workEmail}|${input.productSlug}`);
            const existing = await demos.findRecentDemo(input.workEmail, input.productSlug, DUPLICATE_WINDOW_HOURS.DEMO_REQUEST);
            if (existing)
                return { receipt: toReceipt(existing), duplicate: true };
            const row = await demos.insertDemo({
                fullName: input.fullName,
                companyName: input.companyName,
                workEmail: input.workEmail,
                productSlug: input.productSlug,
                countryCode: input.countryCode ?? null,
                phoneNumber: input.phoneNumber ?? null,
                preferredDate: input.preferredDate ?? null,
                businessRequirements: input.businessRequirements ?? null,
                additionalComments: input.additionalComments ?? null,
                ...metaColumns(meta, input.sourcePage),
            });
            return { receipt: toReceipt(row), duplicate: false };
        }),
        async createContactEnquiry(input, meta) {
            const row = await repository.insertContact({
                fullName: input.fullName,
                email: input.email,
                countryCode: input.countryCode,
                phoneNumber: input.phoneNumber,
                companyName: input.companyName ?? null,
                enquiryType: input.enquiryType,
                subject: input.subject,
                message: input.message,
                ...metaColumns(meta, input.sourcePage),
            });
            return { receipt: toReceipt(row), duplicate: false };
        },
        async createJobApplication(input, meta) {
            const row = await repository.insertJob({
                fullName: input.fullName,
                email: input.email,
                countryCode: input.countryCode,
                phoneNumber: input.phoneNumber,
                jobSlug: input.jobSlug,
                jobOpeningId: input.role?.id ?? null,
                jobTitle: input.role?.title ?? GENERAL_APPLICATION_TITLE,
                resumeFileName: input.resume.fileName,
                resumeMimeType: input.resume.mimeType,
                resumeSizeBytes: input.resume.sizeBytes,
                resumeData: input.resume.data,
                ...metaColumns(meta, input.sourcePage),
            });
            return { receipt: toReceipt(row), duplicate: false };
        },
    };
};
//# sourceMappingURL=submissionService.js.map