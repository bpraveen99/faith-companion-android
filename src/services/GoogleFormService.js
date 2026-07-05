
const FORM_ID = '1FAIpQLSdscA3ZgnpZAt0xHQ9ak_3rvnCceD4c7ZsTffodSWjzqCQN1w';
const SUBMIT_URL = `https://docs.google.com/forms/d/e/${FORM_ID}/formResponse`;

// Field IDs extracted from the form HTML
const FIELDS = {
    EMAIL: 'entry.1309341192',
    ISSUE_TYPE: 'entry.2027458780',
    DESCRIPTION: 'entry.154112295'
};

/**
 * Submits feedback to the Google Form.
 * @param {Object} data
 * @param {string} data.email
 * @param {string} data.issueType - 'Bug Report' or 'Feature Request'
 * @param {string} data.description
 */
export const submitFeedback = async (data) => {
    const formData = new FormData();

    if (data.email) formData.append(FIELDS.EMAIL, data.email);
    formData.append(FIELDS.ISSUE_TYPE, data.issueType);
    formData.append(FIELDS.DESCRIPTION, data.description);

    try {
        await fetch(SUBMIT_URL, {
            method: 'POST',
            mode: 'no-cors', // Essential for Google Forms to avoid CORS errors
            body: formData
        });
        // Since mode is no-cors, we can't check response.ok. 
        // We assume success if no network error occurred.
        return { success: true };
    } catch (error) {
        console.error("Feedback submission error:", error);
        return { success: false, error };
    }
};

export const OPEN_FORM_URL = `https://docs.google.com/forms/d/e/${FORM_ID}/viewform`;
