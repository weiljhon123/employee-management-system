
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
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

    if (!req.headers.get("Authorization")) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401, headers: corsHeaders }
      );
    }

    const key = Deno.env.get("PHONE_ENCRYPTION_KEY");

    if (!key) {
      throw new Error("PHONE_ENCRYPTION_KEY is missing.");
    }

    const { phone } = await req.json();

    if (typeof phone !== "string" || !phone.trim()) {
      return Response.json(
        { error: "A valid phone number is required." },
        { status: 400, headers: corsHeaders }
      );
    }

    const keyBytes = getKeyBytes(key);

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "AES-GCM" },
      false,
      ["encrypt"]
    );

    const iv = crypto.getRandomValues(new Uint8Array(12));

    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      cryptoKey,
      new TextEncoder().encode(phone.trim())
    );

    const combined = new Uint8Array(
      iv.length + encrypted.byteLength
    );

    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);

    const encryptedPhone = btoa(
      Array.from(combined, (byte) =>
        String.fromCharCode(byte)
      ).join("")
    );

    return Response.json(
      { encryptedPhone },
      { headers: corsHeaders }
    );

  } catch (error) {
    console.error("Encryption error:", error);

    return Response.json(
      { error: "Unable to encrypt phone number." },
      { status: 500, headers: corsHeaders }
    );
  }
});
  