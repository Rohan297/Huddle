export const MEETING_CODE_RE = /^[A-Za-z0-9_-]{3,40}$/;

// Random, hard-to-guess code like "kqzr-mtwa-bxe"
export function generateMeetingCode() {
    const letters = "abcdefghijkmnpqrstuvwxyz";
    const bytes = new Uint8Array(11);
    crypto.getRandomValues(bytes);
    const chars = Array.from(bytes, (b) => letters[b % letters.length]);
    return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8).join("")}`;
}
