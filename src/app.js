import express from "express"
import cors from "cors"
import helmet from "helmet"
import supabase from "./config/supabase.js"
import authRoutes from "./routes/authRoute.js"
import userRouter from "./routes/userRoute.js"
import adminRouter from "./routes/adminRoutes.js"
import tranRouter from "./routes/transactionRoutes.js"
import depositRouter from "./routes/depositRoutes.js"
import withdrawalRouter from "./routes/withdrawalRoutes.js"

const app = express()

app.use(helmet())
const productionOrigins = [
    "https://www.realcapitaltrading.com",
    "https://realcapitaltrading.com",
];
const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
const allowedOrigins = [...new Set([...productionOrigins, ...configuredOrigins])];

app.use(cors({
    origin(origin, callback) {
        if (!origin) return callback(null, true);
        const isLocalDevelopmentOrigin = process.env.NODE_ENV !== "production" &&
            /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
        if (allowedOrigins.includes(origin) || isLocalDevelopmentOrigin) {
            return callback(null, true);
        }
        const error = new Error("Origin is not allowed by CORS");
        error.status = 403;
        return callback(error);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    optionsSuccessStatus: 204,
}))
app.use(express.json({ limit: "32kb" }))

app.use("/api/auth",authRoutes)
app.use("/api/user",userRouter)
app.use("/api/admin",adminRouter)
app.use('/api/transactions',tranRouter)
app.use('/api/deposits',depositRouter)
app.use('/api/withdrawals', withdrawalRouter)



app.get("/", (req, res) => {
    res.status(200).json({ message: "wallet backend api is running" })
})

app.get("/api/test-db", async (req, res) => {
    if (process.env.NODE_ENV === "production") {
        return res.status(404).json({ message: "Not found" });
    }

    try {
        const { data, error } = await supabase.from("users").select("id").limit(1)

        if (error) {
            return res.status(500).json({ message: "database connection failed" })
        }
        res.json({
            message:"supabase database connection successful",
            data
        })
    } catch (error) {
        return res.status(500).json({
            message:"something went wrong",
            error:"database connection failed"
        })
    }
})

app.use((req, res) => {
    res.status(404).json({ message: "Route not found" });
})

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = Number(error.status) || 500;
    console.error("Request failed:", error.message);
    return res.status(status).json({
        message: status === 403
            ? "This website is not allowed to access the API."
            : status === 400
                ? "Invalid request body."
                : status === 413
                    ? "Request body is too large."
                    : "An unexpected server error occurred."
    });
})

export default app
