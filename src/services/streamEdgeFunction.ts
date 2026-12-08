import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/integrations/supabase/client";

/** Use fetch directly so the browser and Capacitor WebView can consume chunks as they arrive. */
export async function streamEdgeFunction(functionName, body, onText, signal) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sign in to continue.");
  const response = await fetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  if (response.headers.get("content-type")?.includes("application/json")) {
    const result = await response.json();
    const reply = result?.response ?? result?.message;
    if (typeof reply !== "string") throw new Error("The chat response was empty.");
    onText(reply);
    return reply;
  }
  if (!response.body) throw new Error("Streaming is unavailable in this browser.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  while (true) {
    const { value, done } = await reader.read();
    const piece = decoder.decode(value, { stream: !done });
    if (piece) { text += piece; onText(piece); }
    if (done) break;
  }
  return text;
}
