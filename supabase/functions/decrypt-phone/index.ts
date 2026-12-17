
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function getKeyBytes(key: string): Uint8Array {
  let bytes: Uint8Array;

  if (/^[0-9a-fA-F]{64}$/.test(key)) {
    bytes = new Uint8Array(
      key.match(/.{2}/g)!.map((byte) => parseInt(byte, 16))
    );
  } else {
    const binary = atob(key);
    bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  }

  if (bytes.length !== 32) {
    throw new Error("Encryption key must be exactly 32 bytes.");
  }

  return bytes;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return Response.json(
        { error: "Method not allowed" },
        { status: 405, headers: corsHeaders }
      );
    }

    const authHeader = req.headers.get("Authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401, headers: corsHeaders }
      );
    }

    const token = authHeader.replace("Bearer ", "");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authClient = createClient(supabaseUrl, anonKey);

    const { data: userData, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !userData.user) {
      return Response.json(
        { error: "Invalid authentication" },
        { status: 401, headers: corsHeaders }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceKey);

    const { data: userRole, error: roleError } = await adminClient
      .from("ems-users")
      .select("is_admin")
      .eq("auth_user_id", userData.user.id)
      .single();

    if (roleError || userRole?.is_admin !== true) {
      return Response.json(
        { error: "Admin access required" },
        { status: 403, headers: corsHeaders }
      );
    }

    const { encryptedPhone } = await req.json();

    if (
      typeof encryptedPhone !== "string" ||
      !encryptedPhone.trim()
    ) {
      return Response.json(
        { error: "Encrypted phone is required" },
        { status: 400, headers: corsHeaders }
      );
    }

    const key = Deno.env.get("PHONE_ENCRYPTION_KEY");

    if (!key) {
      throw new Error("Encryption key is missing.");
    }

    const combined = Uint8Array.from(
      atob(encryptedPhone),
      (char) => char.charCodeAt(0)
    );

    if (combined.length <= 12) {
      throw new Error("Invalid encrypted phone data.");
    }

    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      getKeyBytes(key),
      { name: "AES-GCM" },
      false,
      ["decrypt"]
    );

    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      cryptoKey,
      ciphertext
    );

    const phone = new TextDecoder().decode(decrypted);

    return Response.json(
      { phone },
      { headers: corsHeaders }
    );

  } catch (error) {
    console.error("Decryption error:", error);

    return Response.json(
      { error: "Unable to decrypt phone number." },
      { status: 500, headers: corsHeaders }
    );
  }
});
