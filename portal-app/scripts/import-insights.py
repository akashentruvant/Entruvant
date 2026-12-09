#!/usr/bin/env python3
"""Turns the entruvant.com articles (../insights/<slug>/index.html) into portal content: src/insights.ts.
Text only, as structured blocks, so the portal never injects website HTML. Re-run after an article changes:
    python3 scripts/import-insights.py
Images used by the articles are copied to public/insights/."""
import html, json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(os.path.dirname(ROOT), 'insights')
IMG = os.path.join(os.path.dirname(ROOT), 'img')
OUT_IMG = os.path.join(ROOT, 'public', 'insights')

def text(x):
    x = re.sub(r'<[^>]+>', '', x)
    return re.sub(r'\s+', ' ', html.unescape(x)).strip()

def block_at(s, start, tag='div'):
    """The element starting at s[start], up to its matching close tag."""
    depth, i = 0, start
    pat = re.compile(rf'<{tag}\b|</{tag}>')
    for m in pat.finditer(s, start):
        depth += 1 if m.group().startswith(f'<{tag}') else -1
        if depth == 0:
            return s[start:m.end()], m.end()
    raise ValueError('unclosed')

def first(pat, v):
    m = re.search(pat, v, re.S)
    return text(m[1]) if m else ''

def figure(v):
    title = first(r'class="vz-k">(.*?)</span>', v)
    items = []
    tabs = [text(x) for x in re.findall(r'<div class="vz-tb">(.*?)</div>', v, re.S) for x in re.findall(r'<button[^>]*>(.*?)</button>', x, re.S)]
    for m in re.finditer(r'<div class="vz-gl"><b[^>]*>(.*?)</b><span>(.*?)</span>', v):
        items.append(f'{text(m[1])} {text(m[2])}')
    for m in re.finditer(r'<div class="vz-(?:sp|tp)"[^>]*>(.*?)</div>', v, re.S):  # step-through panels and tabs
        h, p = first(r'<h4>(.*?)</h4>', m[1]), first(r'<p[^>]*>(.*?)</p>', m[1])
        items.append(f'{h or (tabs[len(items)] if len(items) < len(tabs) else "")}: {p}'.lstrip(': '))
    for m in re.finditer(r'<div data-i="\d+"[^>]*><span class="vz-k">.*?</span><h4>(.*?)</h4><p>(.*?)</p>', v, re.S):
        items.append(f'{text(m[1])}: {text(m[2])}')
    for m in re.finditer(r'<details>\s*<summary>(?:<span>\d+</span>)?(.*?)(?:<i></i>)?</summary>\s*<p>(.*?)</p>', v, re.S):
        items.append(f'{text(m[1])} {text(m[2])}')
    for m in re.finditer(r'<dt>(.*?)</dt><dd>(.*?)</dd>', v, re.S):
        items.append(f'{text(m[1])}: {text(m[2])}')
    for m in re.finditer(r'<figure class="vz-rg[^"]*">.*?<b[^>]*>(.*?)</b>.*?<figcaption>(.*?)</figcaption>', v, re.S):
        items.append(f'{text(m[1])} {text(m[2])}')
    for m in re.finditer(r'<blockquote class="vz-dc[^"]*"[^>]*>(?:<span>\d+</span>)?<p>(.*?)</p>', v, re.S):
        items.append(text(m[1]))
    for m in re.finditer(r'<li[^>]*>(?:<span>\d+</span>)?<b>(.*?)</b>(?:<em>(.*?)</em>)?(?:<small>(.*?)</small>)?</li>', v):
        items.append(' · '.join(t for t in (text(m[1]), text(m[2] or ''), text(m[3] or '')) if t))
    for m in re.finditer(r'<li><p>(.*?)</p><div class="vz-yn">', v, re.S):  # a checklist
        items.append(text(m[1]))
    if not items:
        for m in re.finditer(r'<b[^>]*>(.*?)</b>\s*<span>(.*?)</span>', v):
            items.append(f'{text(m[1])} {text(m[2])}')
    if not items:
        sys.exit(f'figure "{title}": nothing extracted; teach import-insights.py its markup')
    return {'t': 'figure', 'title': title, 'items': items, 'note': first(r'class="vz-note">(.*?)</p>', v), 'source': first(r'class="vz-src">(.*?)</p>', v)}

def body_blocks(b):
    out, i = [], 0
    tok = re.compile(r'<(p|h2|h3|ul|ol|blockquote|aside)\b[^>]*>|<div class="(ins-tk|ins-src|vz [^"]*)"')
    while True:
        m = tok.search(b, i)
        if not m: break
        if m[1] == 'aside':  # the site's own calls to action
            _, i = block_at(b, m.start(), 'aside')
            continue
        if m[2] == 'ins-src':
            el, i = block_at(b, m.start(), 'div')
            out.append({'t': 'sources', 'items': [{'label': text(l), 'url': u} for u, l in re.findall(r'<a href="(https://[^"]+)"[^>]*>(.*?)</a>', el, re.S)]})
            continue
        if m[2]:
            el, i = block_at(b, m.start(), 'div')
            if m[2] == 'ins-tk':
                out.append({'t': 'brief', 'items': [text(x) for x in re.findall(r'<li>(.*?)</li>', el, re.S)]})
            else:
                out.append(figure(el))
            continue
        tag = m[1]
        el, i = block_at(b, m.start(), tag)
        if tag in ('ul', 'ol'):
            out.append({'t': 'list', 'ordered': tag == 'ol', 'items': [text(x) for x in re.findall(r'<li[^>]*>(.*?)</li>', el, re.S)]})
        elif tag == 'blockquote':
            cite = re.search(r'<cite>(.*?)</cite>', el, re.S)
            out.append({'t': 'quote', 'text': text(re.sub(r'<cite>.*?</cite>', '', el, flags=re.S)), 'cite': text(cite[1]) if cite else ''})
        else:
            tx = text(el)
            if tx: out.append({'t': tag, 'text': tx})
    return out

articles = []
for slug in sorted(os.listdir(SITE)):
    f = os.path.join(SITE, slug, 'index.html')
    if not os.path.isfile(f): continue
    s = open(f, encoding='utf-8').read()
    i = s.find(f'<article class="ins-a on" data-slug="{slug}"')
    if i < 0: sys.exit(f'{slug}: article not found')
    a, _ = block_at(s, i, 'article')
    bi = a.find('<div class="ins-body">')
    body, _ = block_at(a, bi, 'div')
    img = re.search(r'<div class="ins-ahi"><img src="img/([^"]+)" alt="([^"]*)"', a)
    meta = re.search(r'<span class="ins-m"><time datetime="([^"]+)">[^<]*</time> · (\d+) min read', a)
    kicker = re.search(r'<span class="lbl">Insights · (.*?)</span>', a)
    blocks = body_blocks(body[len('<div class="ins-body">'):-len('</div>')])
    # Stop before the site's call to action, if any, at the end of the article.
    articles.append({
        'slug': slug, 'title': text(re.search(r'<h1>(.*?)</h1>', a)[1]), 'dek': text(re.search(r'<p class="ins-dek">(.*?)</p>', a)[1]),
        'kicker': text(kicker[1]) if kicker else '', 'date': meta[1], 'minutes': int(meta[2]),
        'image': img[1] if img else '', 'imageAlt': html.unescape(img[2]) if img else '', 'blocks': blocks,
        'url': f'https://www.entruvant.com/insights/{slug}/',
    })
    if img:
        os.makedirs(OUT_IMG, exist_ok=True)
        shutil.copyfile(os.path.join(IMG, img[1]), os.path.join(OUT_IMG, img[1]))

articles.sort(key=lambda x: x['date'], reverse=True)
ts = ('// Generated by scripts/import-insights.py from the entruvant.com articles. Do not edit by hand.\n'
      "import type { Insight } from './insightTypes';\n\n"
      f'export const INSIGHTS: Insight[] = {json.dumps(articles, ensure_ascii=False, indent=1)};\n')
open(os.path.join(ROOT, 'src', 'insights.ts'), 'w', encoding='utf-8').write(ts)
for x in articles: print(x['date'], x['minutes'], 'min', x['kicker'], '|', x['title'], '|', len(x['blocks']), 'blocks')
