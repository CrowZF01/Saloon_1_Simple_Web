const HTML_ESCAPES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
};

/** Escapes a value for safe use in HTML text or a quoted attribute. */
export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);
}

/** Returns the URL if it is http(s), otherwise an empty string. */
export function safeHttpUrl(value) {
    try {
        const url = new URL(String(value ?? '').trim());
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
    } catch {
        return '';
    }
}
