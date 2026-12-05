// Carry only campaign labels through same-site navigation. No cookies or browser storage.
const current = new URLSearchParams(location.search);
const labels = new URLSearchParams();
for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
  const value = current.get(key);
  if (value && /^[\p{L}\p{N} ._:+-]{1,120}$/u.test(value)) labels.set(key, value);
}
if (labels.size) {
  for (const link of document.querySelectorAll("a[href]")) {
    if (!(link instanceof HTMLAnchorElement)) continue;
    const url = new URL(link.href);
    if (url.origin !== location.origin || link.getAttribute("href").startsWith("#")) continue;
    for (const [key, value] of labels) url.searchParams.set(key, value);
    link.href = url.href;
  }
}
const form = document.querySelector("#inquiry");
if (form instanceof HTMLFormElement) {
  for (const [name, value] of labels) {
    const field = document.createElement("input");
    Object.assign(field, {type: "hidden", name, value});
    form.append(field);
  }
  for (const link of document.querySelectorAll("[data-model]")) {
    const model = form.elements.namedItem("model");
    if (link instanceof HTMLElement && model instanceof HTMLSelectElement) {
      link.addEventListener("click", () => { model.value = link.dataset.model; });
    }
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    const status = form.querySelector(".status");
    status.textContent = "Sending your inquiry…";
    try {
      const body = new URLSearchParams();
      for (const [key, value] of new FormData(form)) if (typeof value === "string") body.append(key, value);
      const response = await fetch(form.action, {
        method: "POST", headers: {Accept: "application/json"},
        body
      });
      const data = await response.json();
      if (!response.ok) {status.textContent = data.message; return;}
      location.assign("/thank-you.html");
    } catch {
      status.textContent = "Delivery could not be confirmed. Try again or email contact@tjh-digital.com.";
    } finally { button.disabled = false; }
  });
}
document.addEventListener("keydown", event => {
  const menu = document.querySelector("details.menu[open]");
  if (menu instanceof HTMLDetailsElement && event.key === "Escape") {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});
document.addEventListener("click", event => {
  const menu = document.querySelector("details.menu[open]");
  if (menu instanceof HTMLDetailsElement && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
});
