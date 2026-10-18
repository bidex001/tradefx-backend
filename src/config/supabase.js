import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY

if(!supabaseSecretKey || !supabaseUrl){
    throw new Error("supabase enviroment variables are missing")
}

const supabase = createClient(
    supabaseUrl,supabaseSecretKey
)

export default supabase
