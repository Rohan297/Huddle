export function getErrorMessage(err) {
    const fromServer = err?.response?.data?.message;
    if (fromServer) return fromServer;
    if (err?.request) return "Can't reach the server. Check your connection and try again.";
    return "Something went wrong. Please try again.";
}
