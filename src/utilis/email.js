export async function sendAuthEmail(to, subject, text) {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.AUTH_EMAIL_FROM;
    if (!apiKey || !from) throw new Error("RESEND_API_KEY and AUTH_EMAIL_FROM must be configured");
    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!response.ok) {
        // Resend's response body contains actionable configuration errors (for
        // example, an unverified sender domain). Keep it in server logs only.
        const detail = (await response.text()).slice(0, 1000);
        throw new Error(`Email provider returned ${response.status}${detail ? `: ${detail}` : ""}`);
    }
}
