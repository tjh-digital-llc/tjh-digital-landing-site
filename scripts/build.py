"""Assemble the static Netlify publish directory using the Python standard library."""
import json
import re
import shutil
from html import escape
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
BASE = "https://tjh-digital.com"
SERVICES = json.loads((ROOT / "services.json").read_text())
OPTIONS = json.loads((ROOT / "inquiry-options.json").read_text())
CAMPAIGN = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]
ROUTES = []


def source(name):
    return (ROOT / name).read_text()


def fill(text, **values):
    return re.sub(r"{{(\w+)}}", lambda match: values[match[1]], text)


def route(service):
    return "/services/" + service["slug"] + "/"


def options(values, selected=""):
    return '<option value="">Choose an option</option>' + "".join(
        '<option' + (' selected' if value == selected else '') + '>' + escape(value) + '</option>'
        for value in values
    )


def form(selected=""):
    return fill(source("templates/form.html"),
                services=options([s["name"] for s in SERVICES], selected),
                budgets=options(OPTIONS["budgets"]), models=options(OPTIONS["models"]))


def page(path, title, description, body, schema_type="WebPage"):
    url = BASE + path
    org = {"@type": "Organization", "@id": BASE + "/#organization", "name": "TJH Digital LLC", "url": BASE}
    schema = {"@context": "https://schema.org", "@graph": [org, {
        "@type": schema_type, "name": title, "url": url,
        ("provider" if schema_type == "Service" else "publisher"): {"@id": org["@id"]}}]}
    links = "".join(f'<a href="{route(s)}">{escape(s["name"])}</a>' for s in SERVICES)
    result = fill(source("templates/layout.html"), title=escape(title), description=escape(description), url=url,
                  image=BASE + ("/assets/social-fractional.jpg" if path.endswith("/fractional-ai/") else "/assets/social-studio.jpg"),
                  schema=json.dumps(schema), body=body, footer=source("templates/footer.html"),
                  service_links=links, contact="#contact" if 'id="contact"' in body else "/#contact")
    destination = OUT / path.strip("/") / "index.html"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(result)
    ROUTES.append(url)


def plans():
    offers = [
        ("$1,500", "month", "Up to 10 consulting hours per month", "Architecture reviews, technical strategy, AI implementation planning, technology selection, and engineering guidance."),
        ("$4,000", "month", "Up to 32 engineering hours per month", "Hands-on AI development, agentic workflows, RAG development, production integration, and regular progress updates."),
        ("$6,000", "month", "Up to 40 consulting and engineering hours per month", "Technical leadership, end-to-end AI architecture, engineering mentorship, production readiness, performance and scalability optimization."),
        ("$150", "hour", "Project-based engineering", "Specialized engineering, architecture reviews, and custom project requirements.")
    ]
    cards = []
    for model, (price, unit, hours, detail) in zip(OPTIONS["models"], offers):
        featured = model == "Fractional AI Engineer"
        cards.append(f'<article class="plan{" recommended" if featured else ""}"><h3>{model}</h3>'
                     + ('<p class="recommend">Recommended for growing startups</p>' if featured else '')
                     + f'<p class="rate">Starting at <strong>{price}</strong>/{unit}</p><p><b>{hours}</b></p><p>{detail}</p>'
                     + f'<a class="under" data-model="{model}" href="#contact">Discuss this engagement ↓</a></article>')
    return "".join(cards)


def build():
    OUT.mkdir(exist_ok=True)
    shutil.copytree(ROOT / "assets", OUT / "assets", dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.ttf", "studio-loop.jpg"))
    for name in ["studio.css", "inquiry.js", "thank-you.html", "tjh_platform_offering.svg"]:
        shutil.copyfile(ROOT / name, OUT / name)
    cards = "".join(f'<article><h3><a href="{route(s)}">{escape(s["name"])}</a></h3><p>{escape(s["intro"])}</p></article>'
                    for s in SERVICES)
    page("/", "AI Engineering Consulting & Fractional AI Architecture",
         "US-based AI engineering company offering hands-on fractional AI architecture, agentic AI development, enterprise RAG, automation, and quant engineering.",
         fill(source("index.html"), service_cards=cards, quant=source("templates/quant.html"), form=form()))
    for s in SERVICES:
        if s["slug"] == "fractional-ai":
            body = fill(source("templates/fractional.html"), plans=plans(), form=form(s["name"]))
            title = "Fractional AI Engineer & Fractional AI Architect"
        else:
            title = s["name"]
            items = "".join(f'<li>{escape(item)}</li>' for item in s["details"])
            related = '<a href="/#pricing">View quant platform pricing →</a>' if s["slug"] == "quantitative-engineering" else '<a href="/services/fractional-ai/">Explore monthly engagements →</a>'
            body = f'<section class="shell prose"><p class="kicker">Engineering services</p><h1>{escape(title)}</h1><p class="intro">{escape(s["intro"])}</p><h2>What we work on</h2><ul>{items}</ul><h2>What you take away</h2><p>{escape(s["deliverable"])}</p>{related}</section>' + form(s["name"])
        page(route(s), title, s["intro"], body, "Service")
    page("/privacy/", "Consulting Inquiry Privacy Policy", "How TJH Digital LLC handles consulting inquiries and campaign information.", source("templates/privacy.html"))
    # Static registration for the existing Netlify contact inbox. User-facing forms post to the validator.
    fields = ["name", "email", "company", "website", "service", "budget", "model", "message", "bot-field", "conversion", *CAMPAIGN]
    registration = '<form hidden name="contact" data-netlify="true" netlify-honeypot="bot-field" method="post">' + "".join(
        f'<input name="{field}">' for field in fields) + '</form>'
    confirmation = OUT / "thank-you.html"
    confirmation.write_text(confirmation.read_text().replace("</body>", registration + "</body>"))
    sitemap = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for url in ROUTES:
        ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = url
    ET.ElementTree(sitemap).write(OUT / "sitemap.xml", encoding="utf-8", xml_declaration=True)
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n")


if __name__ == "__main__":
    build()
