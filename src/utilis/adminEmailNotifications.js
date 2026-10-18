import supabase from "../config/supabase.js";
import { sendAuthEmail } from "./email.js";

export async function notifyAdminsByEmail(subject, text) {
    try {
        const { data: admins, error } = await supabase.from("users")
            .select("email")
            .eq("role", "admin")
            .eq("is_active", true);

        if (error) throw error;

        const recipients = [...new Set((admins || [])
            .map((admin) => admin.email?.trim().toLowerCase())
            .filter(Boolean))];

        if (recipients.length === 0) {
            console.warn("Admin email notification skipped: no active admin email addresses found.");
            return false;
        }

        const results = await Promise.allSettled(recipients.map((email) => sendAuthEmail(email, subject, text)));
        const failures = results.filter((result) => result.status === "rejected");
        if (failures.length) {
            console.error("Some admin email notifications failed:", failures.map((result) => result.reason?.message));
        }
        return failures.length === 0;
    } catch (error) {
        console.error("Admin email notification failed:", error.message);
        return false;
    }
}
