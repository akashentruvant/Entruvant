#!/usr/bin/env python3
"""Publish one queued Insights article into the Entruvant site.
Usage (from the website repo root, on main): python3 publish.py <queue_item_dir>
The item dir holds meta.json and article.html. Safe to re-run: exits if already published."""
import json, pathlib, re, sys
item = pathlib.Path(sys.argv[1]); meta = json.loads((item/'meta.json').read_text())
art = (item/'article.html').read_text().strip()
slug = meta['slug']; root = pathlib.Path('.')
if (root/'insights'/slug/'index.html').exists(): sys.exit(f'already published: {slug}')
idx = (root/'index.html').read_text()
X = re.search(r'<a class="ins-f" href="/insights/([^/"]+)/"', idx).group(1)
tpl = (root/'insights'/X/'index.html').read_text()
a = tpl.find('<article class="ins-a'); b = tpl.find('</article>', a) + len('</article>')
assert tpl.count('<article class="ins-a') == 1
page = tpl[:a] + art + tpl[b:]
he = page.find('</script><script>window.__T'); H, R = page[:he], page[he:]
old_title = re.search(r'<title>(.*?) \| Entruvant Insights</title>', H).group(1)
old_desc = re.search(r'og:description" content="([^"]*)"', H).group(1)
H = H.replace(old_desc, meta['og_desc']).replace(old_title, meta['title']).replace(X, slug)
H = re.sub(r'"datePublished": "[^"]*"', f'"datePublished": "{meta["date_iso"]}"', H)
H = re.sub(r'"image": "https://www.entruvant.com/img/[^"]*"', f'"image": "https://www.entruvant.com/img/{meta["image"]}"', H)
d = root/'insights'/slug; d.mkdir(parents=True); (d/'index.html').write_text(H + R)
newf = (f'<a class="ins-f" href="/insights/{slug}/" data-full><span class="ins-fi"><img src="img/{meta["image"]}" alt="{meta["image_alt"]}" loading="lazy" decoding="async"></span>'
        f'<span class="ins-fb"><span class="ins-k">Latest · {meta["kicker"]}</span><b>{meta["title"]}</b><span class="ins-d">{meta["dek"]}</span>'
        f'<span class="ins-m">{meta["date_text"]} · {meta["read"]} <i>&rarr;</i></span></span></a>')
n = 0
for p in root.rglob('*.html'):
    if p.name == '404.html' or '.git' in p.parts: continue
    s = p.read_text()
    m = re.search(r'<a class="ins-f" href="/insights/' + re.escape(X) + r'/".*?</a>', s, re.S)
    if not m: continue
    card = (m.group(0).replace('class="ins-f"', 'class="ins-c"').replace('ins-fi', 'ins-ci').replace('ins-fb', 'ins-cb').replace('Latest · ', ''))
    s = s[:m.start()] + newf + s[m.end():]
    s = s.replace('<div class="ins-l">', '<div class="ins-l">' + card, 1)
    cm = re.search(r"'/insights/" + re.escape(X) + r"/':\[[^\]]*\]", s)
    if cm and f"'/insights/{slug}/'" not in s:
        s = s[:cm.end()] + f",\n'/insights/{slug}/':['Where to begin','{meta['cta_line']} '+S]" + s[cm.end():]
    p.write_text(s); n += 1
sm = (root/'sitemap.xml').read_text()
e = re.search(r'<url><loc>https://www.entruvant.com/insights/' + re.escape(X) + r'/</loc>.*?</url>', sm, re.S).group(0)
(root/'sitemap.xml').write_text(sm.replace(e, e + e.replace(X, slug), 1))
print(f'published {slug}; previous latest {X}; pages updated {n}')
