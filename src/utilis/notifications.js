import supabase from "../config/supabase.js";

// Notification delivery must not change the result of an already committed
// business operation. Call this only after that operation succeeds.
export async function createNotification({ userId, title, message, type }) {
    try {
        const { error } = await supabase.from("notifications").insert({
            user_id: userId,
            title,
            message,
            type,
        });

        if (error) {
            console.error("Notification insert failed:", error.message);
            return false;
        }

        return true;
    } catch (error) {
        console.error("Notification insert failed:", error.message);
        return false;
    }
}
