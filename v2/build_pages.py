#!/usr/bin/env python3
"""Inner pages of the v2 prototype, built from the live site's texts.

Input:  _src/cs-content.json  (texts exported from complex-service.com in the browser)
        ../drafts/blog-article-NN.html  (texts of the example articles)
Output: <slug>/index.html for every RU page, so paths match the live URLs 1:1, and 404.html.
Run from prototype-v2/:  python3 build_pages.py
"""
import html, json, re
from pathlib import Path

ROOT = Path(__file__).parent
SRC = json.loads((ROOT / '_src/cs-content.json').read_text())
DRAFTS = ROOT.parent / 'drafts'
LIVE = 'https://complex-service.com'
V = re.search(r'styles\.css\?v=(\d+)', (ROOT / 'index.html').read_text()).group(1)
E = html.escape

SOLUTIONS = [('/proektirovanie-pressform/', 'Проектирование'), ('/izgotovlenie-pressform/', 'Изготовление'),
             ('/zakupki/', 'Закупки'), ('/termoobrabotka/', 'Термообработка'),
             ('/izmerenie/', 'Гарантия качества'), ('/litjo/', 'Испытания форм')]
INDUSTRIES = [('/avtomobilnaja/', 'Автомобилестроение'), ('/korpusnye-izdelija/', 'Промышленность'),
              ('/medecina/', 'Медицина'), ('/upakovka/', 'Упаковка'), ('/customru/', 'Под заказ')]
SECTION = {**{p: ('Решения', SOLUTIONS) for p, _ in SOLUTIONS}, **{p: ('Направления', INDUSTRIES) for p, _ in INDUSTRIES}}
LABEL = dict(SOLUTIONS + INDUSTRIES, **{'/proizvodstvo/': 'Производство', '/vozmozhnosti/': 'Возможности',
                                        '/about/': 'О компании', '/blog/': 'Блог', '/contacty/': 'Контакты'})
# real photos from the live site, decoded from _src/pack/cs-photos.json into img/site/ (map: img/site/_map.json)
SITE = json.loads((ROOT / 'img/site/_map.json').read_text())


def ph(path, i):
    """i-th photo of a live page, as an img/ stem."""
    return 'site/' + SITE['map'][SITE['pageImgs'][path][i]]['file'][:-5]


# Flow stand-in → real photo; used by the homepage, topic pictures and spare pools
REAL = {'step-1': ph('/proektirovanie-pressform/', 0), 'step-2': ph('/proizvodstvo/', 12),
        'step-3': ph('/termoobrabotka/', 0), 'step-4': ph('/izmerenie/', 5), 'step-5': ph('/zakupki/', 0),
        'step-6': ph('/litjo/', 1), 'production': ph('/proizvodstvo/', 14),
        'ind-auto': ph('/avtomobilnaja/', 0), 'ind-housing': ph('/korpusnye-izdelija/', 0),
        'ind-med': ph('/medecina/', 1), 'ind-pack': ph('/upakovka/', 3), 'ind-custom': ph('/customru/', 1),
        'cap-thin': ph('/vozmozhnosti/', 0), 'cap-insert': ph('/vozmozhnosti/', 1),
        'cap-unscrew': ph('/vozmozhnosti/', 2), 'cap-2k': ph('/vozmozhnosti/', 3), 'hero-bg': ph('/proizvodstvo/', 15)}
# page hero photo
PIC = {'/proektirovanie-pressform/': REAL['step-1'], '/izgotovlenie-pressform/': ph('/izgotovlenie-pressform/', 1),
       '/zakupki/': REAL['step-5'], '/termoobrabotka/': REAL['step-3'], '/izmerenie/': REAL['step-4'],
       '/litjo/': REAL['step-6'], '/proizvodstvo/': REAL['production'], '/avtomobilnaja/': REAL['ind-auto'],
       '/korpusnye-izdelija/': REAL['ind-housing'], '/medecina/': REAL['ind-med'], '/upakovka/': REAL['ind-pack'],
       '/customru/': REAL['ind-custom'], '/vozmozhnosti/': ph('/litjo/', 2), '/about/': REAL['hero-bg']}
# H1 where the live page has none and its first heading is a section name (approved by the client side)
H1 = {'/proizvodstvo/': 'Производство пресс-форм'}
LEAD_IN_BODY = {'/proizvodstvo/'}
# card list pages: photo per heading, in heading order
CHIP_PICS = {'/proizvodstvo/': [ph('/proizvodstvo/', i) for i in (0, 13, 2, 4, 18, 5, 6, 24, 8, 25)],
             '/vozmozhnosti/': [REAL[k] for k in ('cap-thin', 'cap-insert', 'cap-unscrew', 'cap-2k')]}
# example articles built locally (draft number → path); every other post links to the live site
ARTICLES = {52: '/cikl-litya-vremya-i-sokrashchenie/', 51: '/vytalkivanie-detali-iz-press-formy/',
            49: '/litniki-press-formy-tipy-tochka-vpuska/'}
COVER = {52: 'blog-cycle', 51: 'blog-eject', 49: 'blog-sprue'}
LOCAL = set(LABEL) | set(ARTICLES.values())


def href(url, base):
    """Live URL or site path → link inside the prototype when that page is built here."""
    p = url.replace(LIVE, '') or '/'
    if p == '/':
        return base
    if p.startswith('/'):
        return base + p.lstrip('/') if p in LOCAL else LIVE + p
    return url.replace(' ', '')  # tel:/mailto: from the live site carry stray spaces


def sentence(t):
    """'Испытания Форм' → 'Испытания форм'; keeps abbreviations (EROWA, ЭЭО)."""
    words = t.split()
    if len(words) > 1 and sum(w[:1].isupper() for w in words[1:]) >= 1 and not t.isupper():
        words = [words[0][:1].upper() + words[0][1:]] + [w if w.isupper() else w.lower() for w in words[1:]]
    else:
        words[0] = words[0][:1].upper() + words[0][1:]
    return ' '.join(words)


# ---------- shared chrome, cut from the approved home page ----------
home = (ROOT / 'index.html').read_text()
HEADER = re.search(r'<header class="hdr">.*?</header>', home, re.S).group(0)
FOOTER = re.search(r'<footer class="ftr">.*?</footer>', home, re.S).group(0)
DIALOG = re.search(r'<dialog class="req".*?</dialog>', home, re.S).group(0)
ZAYAVKA = re.search(r'<section class="sec sec--dark sec--tight" id="zayavka">.*?</section>', home, re.S).group(0)


def chrome(block, base):
    block = re.sub(rf'href="(?:{LIVE})?(/[^"]*)"', lambda m: f'href="{href(m.group(1), base)}"', block)
    block = re.sub(r'href="\./([a-z0-9-]+/)"', lambda m: f'href="{base}{m.group(1)}"', block)  # home already rewritten
    block = re.sub(r'href="#top" aria-label="Комплекс-Сервис, (на главную|наверх)"', lambda m: f'href="{base}" aria-label="Комплекс-Сервис, на главную"', block)
    return block.replace('src="./img/', f'src="{base}img/')


def page(path, title, desc, body, schema=(), base='../'):
    ld = ''.join(f'<script type="application/ld+json">{s}</script>\n' for s in schema if s)
    return f'''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<meta name="description" content="{E(desc or '')}">
<link rel="canonical" href="{LIVE}{path}">
<meta name="robots" content="noindex">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{base}styles.css?v={V}">
<script src="https://cdn.jsdelivr.net/npm/lucide@1.88.0/dist/umd/lucide.min.js" defer></script>
{ld}</head>
<body>

{chrome(HEADER, base)}

<main id="top">
{body}
</main>

{chrome(FOOTER, base)}

{DIALOG}
<script type="module" src="{base}page.js?v={V}"></script>
</body>
</html>
'''


def crumbs(items, base):
    li = [f'<li><a href="{base}">Главная</a></li>']
    for name, p in items[:-1]:
        li.append(f'<li><a href="{href(p, base)}">{E(name)}</a></li>')
    li.append(f'<li aria-current="page">{E(items[-1][0])}</li>')
    return f'<nav class="crumbs" aria-label="Хлебные крошки"><ol>{"".join(li)}</ol></nav>'


def ld(obj):
    return json.dumps({'@context': 'https://schema.org', **obj}, ensure_ascii=False)


def breadcrumb_ld(items):
    els = [{'@type': 'ListItem', 'position': 1, 'name': 'Главная', 'item': LIVE + '/'}]
    els += [{'@type': 'ListItem', 'position': i, 'name': n, 'item': LIVE + p} for i, (n, p) in enumerate(items, 2)]
    return ld({'@type': 'BreadcrumbList', 'itemListElement': els})


def webpage_ld(path, title, desc):
    return ld({'@type': 'WebPage', 'url': LIVE + path, 'name': title, 'description': desc or '', 'inLanguage': 'ru-RU',
               'isPartOf': {'@type': 'WebSite', 'url': LIVE + '/', 'name': 'Комплекс-Сервис'}})


def inline(text, links, base):
    out = E(text)
    for label, url in links or []:
        if label and E(label) in out:
            out = out.replace(E(label), f'<a href="{href(url, base)}">{E(label)}</a>', 1)
    return out


def prose(blocks, base):
    """Export blocks → article HTML. A 'Вопросы и ответы' section becomes <details> items + FAQPage data."""
    out, ul, faq = [], [], []
    in_faq = False

    def flush():
        if ul:
            out.append('<ul>' + ''.join(ul) + '</ul>')
            ul.clear()
    for b in blocks:
        kind, text, links = b[0], b[1], (b[2] if len(b) > 2 else None)
        if kind in ('img', 'video', 'iframe', 'table'):
            continue
        if kind == 'p' and text.startswith('— '):  # dash-led paragraphs are a list on the live site
            ul.append(f'<li>{inline(text[2:], links, base)}</li>')
            continue
        if kind == 'li':
            ul.append(f'<li>{inline(text, links, base)}</li>')
            continue
        flush()
        if kind in ('h1', 'h2', 'h3', 'h4', 'h5'):
            in_faq = 'Вопросы и ответы' in text
            tag = 'h3' if kind in ('h4', 'h5') else ('h2' if kind == 'h1' else kind)
            out.append(f'<{tag}>{E(sentence(text))}</{tag}>')
            continue
        q = re.match(r'(.+?\?)\s+(.+)', text)
        if in_faq and q:
            faq.append((q.group(1), q.group(2)))
            out.append(f'<details class="faq"><summary>{E(q.group(1))}</summary><p>{E(q.group(2))}</p></details>')
            continue
        out.append(f'<p>{inline(text, links, base)}</p>')
    flush()
    data = ld({'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': a, 'acceptedAnswer': {'@type': 'Answer', 'text': b}} for a, b in faq]}) if faq else None
    return '\n'.join(out), data


CTA = '''<section class="sec sec--dark sec--tight cta">
  <div class="container cta__in">
    <div>
      <h2>Обсудим вашу деталь</h2>
      <p>Пришлите чертёж или 3D-модель: оценим форму и сроки.</p>
    </div>
    <div class="cta__act">
      <a class="btn btn--accent" href="#zayavka" data-req>Отправить запрос <i data-lucide="arrow-right"></i></a>
      <a class="cta__tel" href="tel:+375296862240"><i data-lucide="phone"></i>+375 29 686-22-40</a>
    </div>
  </div>
</section>'''


def related(path, base):
    if path not in SECTION:
        return ''
    name, items = SECTION[path]
    cards = ''.join(f'<li><a class="ind" href="{href(p, base)}"><img src="{base}img/{PIC[p]}.webp" alt="" loading="lazy"><span>{E(l)}</span></a></li>'
                    for p, l in items if p != path)
    return f'''<section class="sec sec--light sec--tight">
  <div class="container">
    <h2 class="rel__h">{"Другие решения" if name == "Решения" else "Другие направления"}</h2>
    <ul class="rel">{cards}</ul>
  </div>
</section>'''


def aside(path, base):
    nav = ''
    if path in SECTION:
        name, items = SECTION[path]
        nav = f'<nav class="side__nav" aria-label="{name}"><p>{name}</p><ul>' + ''.join(
            f'<li><a href="{href(p, base)}"' + (' aria-current="page"' if p == path else '') + f'>{E(l)}</a></li>'
            for p, l in items) + '</ul></nav>'
    return f'''<aside class="side">
  {nav}
  <div class="side__card">
    <p class="side__t">Отдел продаж</p>
    <a href="tel:+375296862240">+375 29 686-22-40</a>
    <a href="mailto:sale@complex-service.com">sale@complex-service.com</a>
    <a class="btn btn--accent btn--sm" href="#zayavka" data-req>Отправить запрос <i data-lucide="arrow-right"></i></a>
  </div>
</aside>'''


def split_head(p):
    """H1 + lead + remaining blocks. Headings before the H1 on the live page are section labels: dropped."""
    blocks = [b if not (b[0].startswith('h') and len(b[1]) > 120) else ['p', *b[1:]] for b in p['blocks']]
    h1 = H1.get(p['path']) or (p['h1'][0] if p['h1'] else next((b[1] for b in blocks if b[0].startswith('h')), None))
    if not h1 or len(h1) > 80:
        h1 = LABEL[p['path']]
    i = next((k for k, b in enumerate(blocks) if b[0].startswith('h') and b[1] == h1), -1)
    rest = blocks[i + 1:] if i >= 0 else [b for b in blocks if not (b[0].startswith('h') and b[1] == h1)]
    lead = next((b for b in rest[:2] if b[0] == 'p' and len(b[1]) > 60), None)
    if lead:
        rest = [b for b in rest if b is not lead]
    return sentence(h1), lead, rest


# stand-in picture by topic; first matching rule wins. shortcut: Flow stand-ins, swap for real site photos once exported
TOPIC = [('закладн', 'cap-insert'), ('скручив', 'cap-unscrew'), ('резьб', 'cap-unscrew'), ('двух', 'cap-2k'),
         ('2к', 'cap-2k'), ('тонкостен', 'cap-thin'), ('автомоб', 'ind-auto'), ('капот', 'ind-auto'),
         ('салон', 'ind-auto'), ('медицин', 'ind-med'), ('фармац', 'ind-med'), ('лаборатор', 'ind-med'),
         ('упаков', 'ind-pack'), ('тары', 'ind-pack'), ('флип', 'ind-pack'), ('выдув', 'ind-pack'),
         ('корпус', 'ind-housing'), ('прибор', 'ind-housing'), ('электротех', 'ind-housing'),
         ('термообр', 'step-3'), ('сталь', 'step-3'), ('сталей', 'step-3'), ('измер', 'step-4'), ('контрол', 'step-4'),
         ('валидац', 'step-4'), ('нормал', 'step-5'), ('поставк', 'step-5'), ('сборк', 'step-5'),
         ('проектир', 'step-1'), ('чертёж', 'step-1'), ('задание', 'step-1'), ('фрезер', 'step-2'),
         ('токар', 'step-2'), ('шлиф', 'step-2'), ('сверл', 'step-2'), ('полиров', 'step-2'),
         ('электрод', 'step-2'), ('эрози', 'step-2'), ('ээо', 'step-2'), ('дефект', 'step-6'),
         ('текстур', 'step-6'), ('материал', 'step-6'), ('износ', 'step-3'), ('кейс', 'step-6')]
SPARE = ['production', 'step-2', 'step-6', 'step-1', 'step-4', 'ind-custom']


def topic_pic(text, i):
    t = text.lower()
    return REAL[next((pic for key, pic in TOPIC if key in t), SPARE[i % len(SPARE)])]


def chips(rest, base, fixed=None):
    """A page that is only a list of headings (Производство, Возможности) reads better as a card list."""
    pics = fixed if fixed and len(fixed) == len(rest) else [topic_pic(b[1], i) for i, b in enumerate(rest)]
    pics = [p if p not in pics[:i] else None for i, p in enumerate(pics)]  # a picture only once per block
    spare = iter(REAL[x] for x in SPARE + ['step-3', 'step-5', 'hero-bg', 'ind-housing'] if REAL[x] not in pics)
    items = [f'<li><img src="{base}img/{p or next(spare)}.webp" alt="" loading="lazy"><span>{E(sentence(b[1]))}</span></li>'
             for p, b in zip(pics, rest)]
    return '<ul class="chips">' + ''.join(items) + '</ul>'


def gallery(path, base, body):
    """The page's own photos from the live site that the hero and cards don't already show."""
    if path in ('/about/', '/contacty/'):  # customer logos, certificate, messenger icons: not photos
        return ''
    seen, items = {PIC.get(path)}, []
    for u in SITE['pageImgs'].get(path, []):
        m, stem = SITE['map'][u], ph(path, SITE['pageImgs'][path].index(u))
        if m['w'] < 600 or stem in seen or f'img/{stem}.webp' in body:
            continue
        seen.add(stem)
        items.append(f'<li><img src="{base}img/{stem}.webp" alt="" loading="lazy" width="{m["w"]}" height="{m["h"]}"></li>')
    if len(items) < 2:
        return ''
    return f'''<section class="sec sec--tight">
  <div class="container">
    <h2 class="rel__h">Фото</h2>
    <ul class="gal">{''.join(items)}</ul>
  </div>
</section>'''


# customer logos on the live /about/ page: photo index → name as written on the logo
LOGOS = [(1, 'hem'), (2, 'Аргус-Спектр'), (3, 'Polyefir'), (4, 'Альпина Пласт'), (5, 'Силтэк'), (6, 'DKC'),
         (7, 'Эфферон'), (8, 'Громин'), (9, 'ЕКТ'), (10, 'Frebor'), (11, 'Логотип заказчика'),
         (12, 'Белита-Витэкс'), (13, 'АвтоВАЗ'), (14, 'AVAR')]


def logos(base):
    return '<ul class="logos">' + ''.join(
        f'<li><img src="{base}img/{ph("/about/", i)}.webp" alt="{E(n)}" loading="lazy"></li>' for i, n in LOGOS) + '</ul>'


def inner(p):
    base, path = '../', p['path']
    h1, lead, rest = split_head(p)
    trail = [(SECTION[path][0], SECTION[path][1][0][0]), (h1, path)] if path in SECTION else [(h1, path)]
    only_heads = rest and all(b[0].startswith('h') for b in rest if b[0] not in ('video', 'img'))
    text, faq = ('', None) if only_heads else prose(rest, base)
    body = chips([b for b in rest if b[0].startswith('h')], base, CHIP_PICS.get(path)) if only_heads else text
    if path == '/about/':  # the live page shows customer logos under this heading
        body = body.replace('<h2>Наши заказчики</h2>', '<h2>Наши заказчики</h2>' + logos(base))
        body = body.replace('IS0 9001', 'ISO 9001')  # zero instead of O on the live page; fix approved for the prototype
        cert = f'{base}img/{ph("/about/", 0)}.webp'  # ISO 9001 certificate from the live page
        body = re.sub(r'(<p>Система качества.*?</p>)', lambda m: f'<div class="iso">{m.group(1)}<a href="{cert}" target="_blank" rel="noopener">'
                      f'<img src="{cert}" alt="Сертификат ISO 9001:2015 ПК «Комплекс-Сервис»" loading="lazy" width="670" height="1667"></a></div>', body, count=1)
    if path in LEAD_IN_BODY and lead:  # long intro reads better above the cards than in the hero
        body, lead = f'<p>{inline(lead[1], lead[2] if len(lead) > 2 else None, base)}</p>' + body, None
    content = f'''<section class="phero">
  <div class="container phero__in">
    <div class="phero__text">
      {crumbs(trail, base)}
      <h1>{E(h1)}</h1>
      {f'<p class="phero__lead">{inline(lead[1], lead[2] if len(lead) > 2 else None, base)}</p>' if lead else ''}
      <div class="hero__actions"><a class="btn btn--accent" href="#zayavka" data-req>Отправить запрос <i data-lucide="arrow-right"></i></a></div>
    </div>
    <figure class="phero__pic"><img src="{base}img/{PIC[path]}.webp" alt=""></figure>
  </div>
</section>
{f"""<section class="sec sec--light">
  <div class="container doc">
    <div class="prose">{body}</div>
    {aside(path, base)}
  </div>
</section>""" if body.strip() else ''}
{gallery(path, base, body)}
{related(path, base)}
{CTA}'''
    return page(path, p['seoTitle'], p.get('desc'), content,
                [webpage_ld(path, p['seoTitle'], p.get('desc')), breadcrumb_ld(trail), faq])


# ---------- blog ----------
POSTS = sorted(SRC['posts'], key=lambda x: x['date'], reverse=True)


def dmy(iso):
    y, m, d = iso[:10].split('-')
    return f'{d}.{m}.{y}'


def post_card(x, base, img=True, i=0):
    num = next((n for n, pth in ARTICLES.items() if pth == x['path']), None)
    src = COVER[num] if num else topic_pic(x['title'], i)
    pic = f'<img src="{base}img/{src}.webp" alt="" loading="lazy">' if img else ''
    return (f'<li><a class="post{"" if pic else " post--text"}" href="{href(x["path"], base)}">{pic}<span class="post__b">'
            f'<time datetime="{x["date"]}">{dmy(x["date"])}</time><span>{E(x["title"])}</span></span></a></li>')


def blog(p):
    base = '../'
    h1 = p['h1'][0]
    content = f'''<section class="phero phero--short">
  <div class="container">
    {crumbs([(h1, '/blog/')], base)}
    <h1>{E(h1)}</h1>
    <p class="phero__lead">{len(POSTS)} статей о проектировании, изготовлении и испытаниях пресс-форм.</p>
  </div>
</section>
<section class="sec sec--light">
  <div class="container">
    <ul class="posts posts--all">{"".join(post_card(x, base, i=i) for i, x in enumerate(POSTS))}</ul>
  </div>
</section>
{CTA}'''
    items = [{'@type': 'ListItem', 'position': i, 'url': LIVE + x['path'], 'name': x['title']} for i, x in enumerate(POSTS, 1)]
    return page('/blog/', p['seoTitle'], p['desc'], content,
                [webpage_ld('/blog/', p['seoTitle'], p['desc']), breadcrumb_ld([(h1, '/blog/')]), ld({'@type': 'ItemList', 'itemListElement': items})])


def article(num, path):
    base = '../'
    x = next(q for q in POSTS if q['path'] == path)
    raw = (DRAFTS / f'blog-article-{num}.html').read_text()
    raw = re.sub(r'<h1[^>]*>.*?</h1>', '', raw, flags=re.S)
    toc, n = [], 0

    def anchor(m):
        nonlocal n
        n += 1
        toc.append(f'<li><a href="#s{n}">{re.sub(r"<[^>]+>", "", m.group(2))}</a></li>')
        return f'<h2 id="s{n}"{m.group(1)}>{m.group(2)}</h2>'
    raw = re.sub(r'<h2([^>]*)>(.*?)</h2>', anchor, raw, flags=re.S)
    raw = re.sub(rf'href="{LIVE}(/[^"]*)"', lambda m: f'href="{href(m.group(1), base)}"', raw)
    title = x['title']
    trail = [('Блог', '/blog/'), (title, path)]
    others = [q for q in POSTS if q['path'] in ARTICLES.values() and q['path'] != path]
    upd = f' · Обновлено <time datetime="{x["modified"]}">{dmy(x["modified"])}</time>' if x['modified'] != x['date'] else ''
    content = f'''<section class="phero phero--short">
  <div class="container">
    {crumbs(trail, base)}
    <h1>{E(title)}</h1>
    <p class="meta">Опубликовано <time datetime="{x["date"]}">{dmy(x["date"])}</time>{upd}</p>
  </div>
</section>
<section class="sec sec--light">
  <div class="container doc">
    <article class="prose">
      <img class="prose__cover" src="{base}img/{COVER[num]}.webp" alt="">
      {raw}
    </article>
    <aside class="side">
      <nav class="toc" aria-label="Содержание"><p>Содержание</p><ol>{"".join(toc)}</ol></nav>
      <div class="side__card">
        <p class="side__t">Нужна пресс-форма?</p>
        <a href="tel:+375296862240">+375 29 686-22-40</a>
        <a class="btn btn--accent btn--sm" href="#zayavka" data-req>Отправить запрос <i data-lucide="arrow-right"></i></a>
      </div>
    </aside>
  </div>
</section>
<section class="sec sec--light sec--tight">
  <div class="container">
    <h2 class="rel__h">Читайте также</h2>
    <ul class="posts">{"".join(post_card(q, base) for q in others)}</ul>
  </div>
</section>
{CTA}'''
    art = ld({'@type': 'Article', 'headline': title, 'description': x['excerpt'], 'datePublished': x['date'], 'dateModified': x['modified'],
              'mainEntityOfPage': LIVE + path, 'inLanguage': 'ru-RU',
              'author': {'@type': 'Organization', 'name': 'ПК «Комплекс-Сервис»', 'url': LIVE + '/'},
              'publisher': {'@type': 'Organization', 'name': 'ПК «Комплекс-Сервис»', 'url': LIVE + '/'}})
    return page(path, f'{title} | Комплекс-Сервис', x['excerpt'], content, [art, breadcrumb_ld(trail)])


def contacts(p):
    base = '../'
    h1 = p['h1'][0]
    addr = '220018, г. Минск, ул. Шаранговича, 13, корп. 2'
    content = f'''<section class="phero phero--short">
  <div class="container">
    {crumbs([('Контакты', '/contacty/')], base)}
    <h1>{E(h1)}</h1>
    <p class="phero__lead">ПК «Комплекс-Сервис», {E(addr)}, Республика Беларусь</p>
  </div>
</section>
<section class="sec sec--light">
  <div class="container duo">
    <div class="duo__card">
      <h2>Пресс-формы</h2>
      <p>Менеджер по продажам</p>
      <a href="tel:+375296862240"><i data-lucide="phone"></i>+375 29 686-22-40 (A1)</a>
      <a href="tel:+375173970583"><i data-lucide="phone"></i>+375 17 397-05-83</a>
      <a href="mailto:sale@complex-service.com"><i data-lucide="mail"></i>sale@complex-service.com</a>
    </div>
    <div class="duo__card">
      <h2>Термообработка</h2>
      <p>Заказы на термообработку</p>
      <a href="tel:+375297524413"><i data-lucide="phone"></i>+375 29 752-44-13 (A1)</a>
      <a href="mailto:Termo@complex-service.com"><i data-lucide="mail"></i>Termo@complex-service.com</a>
    </div>
    <div class="duo__card duo__card--wide">
      <h2>Адрес</h2>
      <p>{E(addr)}. Факс: +375 17 397-05-77</p>
      <iframe class="map" title="Комплекс-Сервис на карте" loading="lazy" src="https://yandex.ru/map-widget/v1/?text={E('Минск, улица Шаранговича, 13к2')}&amp;z=16"></iframe>
    </div>
  </div>
</section>
{ZAYAVKA}'''
    org = ld({'@type': 'Organization', 'name': 'ПК «Комплекс-Сервис»', 'url': LIVE + '/', 'email': 'sale@complex-service.com',
              'telephone': '+375296862240', 'faxNumber': '+375173970577',
              'address': {'@type': 'PostalAddress', 'postalCode': '220018', 'addressLocality': 'Минск',
                          'streetAddress': 'ул. Шаранговича, 13, корп. 2', 'addressCountry': 'BY'}})
    return page('/contacty/', p['seoTitle'], p['desc'], content,
                [webpage_ld('/contacty/', p['seoTitle'], p['desc']), breadcrumb_ld([('Контакты', '/contacty/')]), org])


def not_found():
    content = '''<section class="phero phero--404">
  <div class="container">
    <p class="big404">404</p>
    <h1>Такой страницы нет</h1>
    <p class="phero__lead">Возможно, адрес набран с ошибкой или страница переехала.</p>
    <div class="hero__actions">
      <a class="btn btn--accent" href="./">На главную <i data-lucide="arrow-right"></i></a>
      <a class="btn btn--ghost" href="./blog/">Блог</a>
    </div>
  </div>
</section>'''
    return page('/404/', 'Страница не найдена | Комплекс-Сервис', '', content, base='./')


def write(path, text):
    out = ROOT / path.strip('/') / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text)


for p in SRC['pages']:
    write(p['path'], blog(p) if p['path'] == '/blog/' else contacts(p) if p['path'] == '/contacty/' else inner(p))
for num, path in ARTICLES.items():
    write(path, article(num, path))
(ROOT / '404.html').write_text(not_found())

# the home page links to the local copies too
(ROOT / 'index.html').write_text(re.sub(rf'href="{LIVE}(/[^"]*)"', lambda m: f'href="{href(m.group(1), "./")}"', home))

# self-check: every page exists, has one H1, and every local link resolves
missing = [p for p in LOCAL if not (ROOT / p.strip('/') / 'index.html').exists()]
assert not missing, f'not built: {missing}'
broken = []
for f in [ROOT / 'index.html', ROOT / '404.html', *[ROOT / p.strip('/') / 'index.html' for p in LOCAL]]:
    t = f.read_text()
    assert t.count('<h1') == 1, f'{f}: {t.count("<h1")} H1'
    for h in re.findall(r'href="((?:\./|\.\./)[^"#?]*)"', t):
        target = (f.parent / h).resolve()
        if not (target / 'index.html').exists() and not target.is_file():
            broken.append((f.relative_to(ROOT), h))
assert not broken, broken
print(f'{len(LOCAL)} pages + 404 built, links ok')
