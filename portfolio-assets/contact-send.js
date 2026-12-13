/** Contact form transport. Static Forms identifiers are public and post-only. */
export async function sendPortfolioContact(fields, form) {
  const name = fields.name.trim();
  const email = fields.email.trim();
  const subject = fields.subject.trim();
  const message = fields.message.trim();
  if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) ||
      email.length > 254 || subject.length > 140 || !message || message.length > 3000) {
    throw new Error("invalid_contact");
  }
  const values = new FormData(form);
  if (values.get("_gotcha") || values.get("contact-consent") !== "on") throw new Error("blocked_contact");
  const config = document.querySelector('meta[name="portfolio-contact-endpoint"]')?.content;
  if (!config) throw new Error("unconfigured_contact");
  const endpoint = new URL(config);
  if (endpoint.origin !== "https://api.staticforms.dev" ||
      !/^\/submit\/[a-z\d_-]{12,128}$/i.test(endpoint.pathname) ||
      endpoint.search || endpoint.hash || endpoint.username || endpoint.password) {
    throw new Error("unconfigured_contact");
  }
  const payload = {
    apiKey: endpoint.pathname.split("/").at(-1), name, email, subject: subject || "Consulta desde manuelalvarez.dev", message, honeypot: ""
  };
  const response = await fetch(endpoint.origin + "/submit", {
    method: "POST", cache: "no-store", credentials: "omit", redirect: "error",
    headers: {"Content-Type": "application/json", Accept: "application/json"},
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  const received = (typeof result?.id === "string" && result.id.trim()) ||
    result?.message === "Form submitted successfully";
  if (!response.ok || result?.success !== true || !received) throw new Error("contact_not_confirmed");
}
