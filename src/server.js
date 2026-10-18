import "dotenv/config"
import app from "./app.js"




const requiredEnvironment = ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "JWT_SECRET"];
const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]);
if (missingEnvironment.length) {
    throw new Error(`Missing required environment variables: ${missingEnvironment.join(", ")}`);
}

if (process.env.NODE_ENV === "production") {
    if (!process.env.FRONTEND_URL) {
        throw new Error("FRONTEND_URL must be set in production to configure CORS and referral links.");
    }
    if (process.env.JWT_SECRET.length < 32) {
        throw new Error("JWT_SECRET must be at least 32 characters in production.");
    }
}

const PORT = process.env.PORT || 5000;

app.listen(PORT,()=>{
    console.log(`server running on port ${PORT}`)
})
