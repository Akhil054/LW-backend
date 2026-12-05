import { ENQUIRY_TYPE_VALUES } from '../../constants/enquiry.constants.js';
import { DEMO_INTEREST_SLUGS } from '../../constants/product.constants.js';
import { CONTACT_ENQUIRY_STATUSES, DEMO_REQUEST_STATUSES, JOB_APPLICATION_STATUSES, } from '../../constants/reference.constants.js';
import { contactEnquiries, demoRequests, jobApplications } from '../../database/schema.js';
/**
 * Never sent to the admin panel: technical request data (IP hash, browser user agent, the page
 * the form was sent from) and the resume bytes (downloaded separately). Still stored.
 */
export const HIDDEN_DETAIL_COLUMNS = ['ipHash', 'userAgent', 'sourcePage', 'resumeData'];
const shared = (table) => ({
    id: table.id,
    referenceNo: table.referenceNo,
    fullName: table.fullName,
    countryCode: table.countryCode,
    phoneNumber: table.phoneNumber,
    status: table.status,
    createdAt: table.createdAt,
    updatedAt: table.updatedAt,
    updatedBy: table.updatedBy,
});
export const SUBMISSION_TYPE_CONFIGS = [
    {
        path: 'demo-requests',
        apiName: { one: 'demo_request', many: 'demo_requests' },
        type: 'DEMO',
        label: 'Request a Demo',
        table: demoRequests,
        statuses: DEMO_REQUEST_STATUSES,
        category: {
            param: 'productSlug',
            label: 'Interest',
            column: demoRequests.productSlug,
            values: DEMO_INTEREST_SLUGS,
        },
        columns: {
            ...shared(demoRequests),
            email: demoRequests.workEmail,
            company: demoRequests.companyName,
        },
    },
    {
        path: 'contact-enquiries',
        apiName: { one: 'contact_enquiry', many: 'contact_enquiries' },
        type: 'CONTACT',
        label: 'Contact Us',
        table: contactEnquiries,
        statuses: CONTACT_ENQUIRY_STATUSES,
        category: {
            param: 'enquiryType',
            label: 'Enquiry type',
            column: contactEnquiries.enquiryType,
            values: ENQUIRY_TYPE_VALUES,
        },
        columns: {
            ...shared(contactEnquiries),
            email: contactEnquiries.email,
            company: contactEnquiries.companyName,
        },
    },
    {
        path: 'job-applications',
        apiName: { one: 'job_application', many: 'job_applications' },
        type: 'JOB',
        label: 'Careers application',
        table: jobApplications,
        statuses: JOB_APPLICATION_STATUSES,
        category: {
            param: 'jobSlug',
            label: 'Role',
            column: jobApplications.jobSlug,
            values: null,
        },
        columns: { ...shared(jobApplications), email: jobApplications.email, company: null },
    },
];
//# sourceMappingURL=admin-submissions.config.js.map