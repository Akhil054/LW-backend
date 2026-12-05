/** Magic bytes at the start of each accepted resume format. */
const PDF = Buffer.from('%PDF-', 'ascii');
const OLE2 = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
/** Every .docx (a ZIP package) contains entries under "word/". */
const DOCX_MARKER = Buffer.from('word/', 'ascii');
/**
 * Checks a file's real content against its extension, so a renamed file (for example an .exe
 * saved as .pdf) is rejected even when the name and the browser-reported type look right.
 */
export const matchesFileSignature = (data, extension) => {
    switch (extension) {
        case 'pdf':
            return data.subarray(0, PDF.length).equals(PDF);
        case 'doc':
            return data.subarray(0, OLE2.length).equals(OLE2);
        case 'docx':
            return data.subarray(0, ZIP.length).equals(ZIP) && data.includes(DOCX_MARKER);
    }
};
//# sourceMappingURL=file-signature.helper.js.map