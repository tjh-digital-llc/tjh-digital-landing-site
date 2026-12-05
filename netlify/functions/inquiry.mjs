import services from "../../services.json" with { type: "json" };
import options from "../../inquiry-options.json" with { type: "json" };

export const config = { path: "/api/inquiry" };
const campaign = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
const limit = 32768;
const lengths = {name: 120, email: 254, company: 160, website: 500, message: 5000};

function result(request, status, message) {
  const headers = {"cache-control": "no-store"};
  if (request.headers.get("accept")?.includes("application/json")) {
    return Response.json({message}, {status, headers});
  }
  if (status === 200) return new Response(null, {status: 303, headers: {...headers, location: "/thank-you.html"}});
  return new Response(message + " Go back to the form to edit or email contact@tjh-digital.com.", {
    status, headers: {...headers, "content-type": "text/plain; charset=utf-8"}
  });
}

export function validate(params) {
  const fields = new URLSearchParams({"form-name": "contact", conversion: "consulting_inquiry"});
  for (const [field, max] of Object.entries(lengths)) {
    const value = (params.get(field) || "").trim();
    if (value.length > max || (!value && field !== "website")) return {error: "Check the " + field + " field."};
    fields.set(field, value);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(fields.get("email"))) return {error: "Enter a valid business email."};
  if (fields.get("message").length < 10) return {error: "Describe your project in at least 10 characters."};
  if (fields.get("website")) {
    try {
      const url = new URL(fields.get("website"));
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw Error();
    } catch {return {error: "Enter a company website beginning with https:// or http://."};}
  }
  for (const [field, allowed] of Object.entries({service: services.map(s => s.name), budget: options.budgets, model: options.models})) {
    const value = params.get(field);
    if (!allowed.includes(value)) return {error: "Choose a listed " + field + "."};
    fields.set(field, value);
  }
  for (const field of campaign) {
    const value = params.get(field);
    if (value && /^[\p{L}\p{N} ._:+-]{1,120}$/u.test(value)) fields.set(field, value);
  }
  return {fields};
}

export async function handle(request, submit) {
  if (request.method !== "POST") return result(request, 405, "Submit the inquiry form using POST.");
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return result(request, 415, "Unsupported form format.");
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return result(request, 403, "Open the form on the TJH Digital website.");
  if (Number(request.headers.get("content-length")) > limit) return result(request, 413, "Please shorten the inquiry.");
  const raw = await request.text();
  if (raw.length > limit) return result(request, 413, "Please shorten the inquiry.");
  const params = new URLSearchParams(raw);
  if (params.get("bot-field")) return result(request, 200, "Thank you.");
  const {fields, error} = validate(params);
  if (error) return result(request, 422, error);
  try {
    if (await submit(fields)) return result(request, 200, "Inquiry received.");
  } catch { /* Do not log contact information or vendor response bodies. */ }
  return result(request, 503, "We could not confirm delivery. Please try again or email contact@tjh-digital.com.");
}

export default function inquiry(request, context) {
  return handle(request, async fields => {
    // Stay on the current deployment, including deploy previews. Netlify supplies DEPLOY_URL.
    const endpoint = context.deploy?.id && context.site?.name
      ? `https://${context.deploy.id}--${context.site.name}.netlify.app`
      : process.env.DEPLOY_URL;
    if (!endpoint) return false;
    const response = await fetch(new URL("/", endpoint), {
      method: "POST", body: fields, redirect: "manual", signal: AbortSignal.timeout(8000)
    });
    if (response.ok) return true;
    const location = response.headers.get("location");
    if (![302, 303].includes(response.status) || !location) return false;
    const next = new URL(location, endpoint);
    return next.origin === new URL(endpoint).origin && ["/", "/thank-you", "/thank-you/", "/thank-you.html", "/success"].includes(next.pathname);
  });
}
