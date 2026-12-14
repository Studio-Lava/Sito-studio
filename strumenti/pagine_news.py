"""Crea pagine HTML autonome dalle didascalie. Le otto schede redazionali hanno precedenza."""
from copy import deepcopy
from datetime import date
from hashlib import sha256, sha384
from base64 import b64encode
from urllib.parse import urlsplit
import json
import re

from lxml import etree, html
from sincronizza_news_anteprima import ASSET, shortcode
from verifica_feed_instagram_studio import ProbeError

BASE = "https://www.studiolava.it/"
SITE_NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
TOPICS = (
    (r"apprendist|assunzion|assumer|assunt[ioa]|reclutamento|tirocin", "Assunzioni", "servizi.html#assumere"),
    (r"costo del lavoro|costo aziendale|budget|quanto costa", "Costo del lavoro", "costo-del-lavoro.html"),
    (r"paghe|contribut|bust[ae] paga|premi[oa]? (?:di risultato|di produttività)|retribu|benefit|cedolin|tfr|welfare|inps|fiscal|tredicesim", "Paghe e contributi", "servizi.html#aree"),
    (r"licenziament|dimission|contratt|orari|conged|infortun|ferie|malatti|rapport[io] di lavoro", "Rapporti di lavoro", "servizi.html#rapporti"),
)


def topic(title):
    for pattern, label, href in TOPICS:
        if re.search(pattern, title, re.I):
            return label, href
    return "Consulenza del lavoro", "servizi.html"


def packed(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def child(parent, tag, text="", **attrs):
    node = etree.SubElement(parent, tag, attrs)
    node.text = text
    return node


def address(post):
    # L'URL rimane identico anche correggendo il titolo e rigenerando il sito senza cache.
    day = date.fromisoformat(post["date"]).isoformat()
    code = shortcode(post["post"])
    if not re.fullmatch(r"ig-[0-9]+", post["key"]) or not 2 <= len(post["slides"]) <= 20:
        raise ProbeError("Identificativo o numero di slide non valido.")
    if not all(ASSET.fullmatch(s["src"]) for s in post["slides"]):
        raise ProbeError("Percorso immagine inatteso.")
    return f"news/{day}-{code}.html"


def reader_data(post):
    return {key: post[key] for key in ("title", "date", "display", "post", "slides")}


def story(model, post, path):
    card = deepcopy(model)
    if post.get("paragraphs"):
        card.set("data-search", " ".join(post["paragraphs"]))
    card.set("id", post["key"])
    card.set("data-date", post["date"])
    card.set("data-timestamp", post.get("timestamp", ""))
    cover = card.find(".//button")
    cover.set("data-read", post["key"])
    cover.set("aria-label", "Sfoglia il carosello · " + post["title"])
    cover.find("img").set("src", post["slides"][0]["src"])
    stamp = card.find('.//div[@class="date"]')
    stamp.text = topic(post["title"])[0] + " "
    stamp[0].set("datetime", post["date"])
    stamp[0].text = post["display"]
    headline = card.find('.//a[@class="story-link"]')
    headline.text = post["title"]
    headline.set("href", path)
    card.find(".//p").text = post["summary"]
    more = card.find('.//a[@class="textlink"]')
    more.set("aria-label", "Leggi l’articolo · " + post["title"])
    more.set("href", path)
    return card


def fill_text(container, lines):
    sources = None
    for i, line in enumerate(lines):
        match = re.fullmatch(r"Font[ei](?:\s*[:–—-]\s*(.+))?", line, flags=re.I)
        if match and (match[1] or i + 1 < len(lines)):
            if sources is None:
                sources = child(container, "div", **{"class": "sources"})
                child(sources, "p", "Fonti", **{"class": "label"})
            if match[1]:
                child(sources, "p", match[1])
        elif sources is not None:
            child(sources, "p", line)
        else:
            question = (i + 1 < len(lines) and len(line) <= 95 and line.endswith("?"))
            child(container, "h2" if question else "p", line)


def article_shell(archive, stylesheet):
    doc = deepcopy(archive)
    doc.get_element_by_id("contenuto").clear()
    doc.find(".//main").set("id", "contenuto")
    doc.get_element_by_id("dati-studio").drop_tree()
    for node in doc.xpath('//*[@href or @src]'):
        for field in ("href", "src"):
            url = node.get(field)
            if url and not url.startswith(("#", "/")) and not urlsplit(url).scheme:
                node.set(field, "../" + url)
    node = doc.xpath('//nav/a[@aria-current]')[0]
    node.set("aria-current", "location")
    data = stylesheet.read_bytes()
    style = child(doc.find("head"), "link", rel="stylesheet",
                  href="../articolo.css?v=" + sha256(data).hexdigest()[:12])
    style.set("integrity", "sha384-" + b64encode(sha384(data).digest()).decode())
    return doc


def article(shell, post, path):
    doc = deepcopy(shell)
    title, day, slides = post["title"], post["date"], post["slides"]
    paragraphs = post.get("paragraphs", [post["summary"]] if post["summary"] else [])
    lead = paragraphs[0] if paragraphs else ""
    desc = post["summary"] or title
    image = slides[0]["src"]
    link = BASE + path
    head = doc.find("head")
    head.find("title").text = title + " | Studio Lava"
    head.find('link[@rel="canonical"]').set("href", link)
    head.find('meta[@name="description"]').set("content", desc)
    for prop, val in (("url", link), ("title", title), ("image", BASE + image),
                      ("type", "article"), ("description", desc)):
        head.find(f'meta[@property="og:{prop}"]').set("content", val)
    child(head, "meta", property="article:published_time", content=post.get("timestamp") or day)
    ld = head.find('script[@type="application/ld+json"]')
    schema = json.loads(ld.text)
    company, trail = schema["@graph"]
    trail["itemListElement"].append({"@type": "ListItem", "position": 3, "name": title, "item": link})
    schema["@graph"].append({"@type": "Article", "mainEntityOfPage": link, "headline": title,
                             "description": desc, "datePublished": post.get("timestamp") or day,
                             "author": {"@id": company["@id"]}, "publisher": {"@id": company["@id"]},
                             "image": BASE + image, "inLanguage": "it-IT"})
    ld.text = packed(schema)

    node = html.fragment_fromstring("""
    <article class="notizia">
      <div class="apertura"><div class="wrap foglio">
        <div class="titolo">
          <div class="riga"><a href="../news.html#archivio">News sul lavoro</a><time></time></div>
          <h1></h1><p class="lead"></p>
          <p class="firma">A cura di <a href="../lo-studio.html">Studio Lava</a></p>
        </div>
        <div class="tavola">
          <button type="button" class="sfoglia" aria-haspopup="dialog">
            <img width="360" height="450" alt="Copertina del carosello">
            <span>Sfoglia il carosello <small></small></span>
          </button>
          <a class="originale" rel="noopener noreferrer">Apri su Instagram</a>
        </div>
      </div></div>
      <div class="wrap seguito">
        <div class="copy"></div>
        <aside class="pertinente"><p class="label">Il servizio dello Studio</p>
          <a class="servizio"></a><a href="../contatti.html#richiesta" class="textlink">Scrivi allo Studio</a>
        </aside>
      </div>
      <div class="wrap rientro"><a href="../news.html#archivio" class="textlink">Torna a tutte le news</a></div>
    </article>""")
    node.find(".//h1").text = title
    node.find(".//time").text = post["display"]
    node.find(".//time").set("datetime", day)
    node.find('.//p[@class="lead"]').text = lead
    node.find(".//button").set("data-read", post["key"])
    node.find(".//img").set("src", "../" + image)
    node.find(".//small").text = f"{len(slides)} pagine"
    node.find('.//a[@class="originale"]').set("href", post["post"])
    related = node.find('.//a[@class="servizio"]')
    related.text, url = topic(title)
    related.set("href", "../" + url)
    fill_text(node.find('.//div[@class="copy"]'), paragraphs[1:])
    doc.find(".//main").append(node)
    item = reader_data(post)
    item["slides"] = [dict(s, src="../" + s["src"]) for s in slides]
    doc.get_element_by_id("dati-caroselli").text = packed({post["key"]: item})
    return doc


def generate(site, stage, feed, load, write):
    archive = load(site / "news.html")
    home = load(site / "index.html")
    for page in (archive, home):
        # Le schede nuove sono già HTML, anche per chi legge senza JavaScript.
        for node in page.xpath('//template[@id="social"]|//script[starts-with(@src,"novita.js")]'):
            node.drop_tree()
    grid = archive.find('.//div[@class="stories"]')
    curated = json.loads(archive.get_element_by_id("dati-studio").text)
    codes = {shortcode(item["post"]) for item in curated.values()}
    originals = [el for el in grid if el.get("id") in curated]
    if len(originals) != len(curated) or not originals:
        raise ProbeError("Archivio editoriale incompleto.")
    articles = {el.get("id"): el for el in originals}
    records = dict(curated)
    shell = article_shell(archive, site / "articolo.css")
    sitemap = etree.parse(str(site / "sitemap.xml"), etree.XMLParser(resolve_entities=False, no_network=True))
    locations = {el.text for el in sitemap.iter(SITE_NS+"loc")}
    urls = set()
    for post in feed:
        if post["key"] in curated or shortcode(post["post"]) in codes:
            continue
        path = address(post)
        if path.casefold() in urls or post["key"] in articles:
            raise ProbeError("Due news hanno lo stesso indirizzo o identificativo.")
        urls.add(path.casefold())
        if not all((site / slide["src"]).is_file() for slide in post["slides"]):
            raise ProbeError("Carosello incompleto.")
        articles[post["key"]] = story(originals[0], post, path)
        records[post["key"]] = reader_data(post)
        (stage / "news").mkdir(exist_ok=True)
        write(article(shell, post, path), stage / path)
        if BASE + path not in locations:
            child(child(sitemap.getroot(), SITE_NS+"url"), SITE_NS+"loc", BASE + path)

    ordered = sorted(articles.values(), key=lambda c: (c.get("data-date"), c.get("data-timestamp", ""), c.get("id")), reverse=True)
    for page, cards, name in ((archive, ordered, "news.html"), (home, ordered[:3], "index.html")):
        box = page.find('.//div[@class="stories"]')
        box[:] = []
        for card in cards:
            copy = deepcopy(card)
            if page is home:
                copy.find(".//h2").tag = "h3"
                copy.attrib.pop("data-search", None)
            box.append(copy)
        page.get_element_by_id("dati-caroselli").text = packed({c.get("id"): records[c.get("id")] for c in cards})
        write(page, stage / name)
    sitemap.write(str(stage / "sitemap.xml"), encoding="UTF-8", xml_declaration=True, pretty_print=True)
