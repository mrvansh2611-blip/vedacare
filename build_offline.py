"""Build a self-contained, offline copy from the same portal source."""
from base64 import b64encode
from pathlib import Path
import json
import re

root = Path(__file__).resolve().parent
dist = root / "dist"
html = (dist / "index.html").read_text(encoding="utf-8-sig")
css = (dist / "styles.css").read_text(encoding="utf-8-sig")
code = (dist / "data.js").read_text(encoding="utf-8-sig") + "\n" + (dist / "app.js").read_text(encoding="utf-8-sig")
images = {}
for image in (dist / "assets").iterdir():
    mime = "image/svg+xml" if image.suffix == ".svg" else "image/webp"
    key = "/assets/" + image.name
    images[key] = "data:" + mime + ";base64," + b64encode(image.read_bytes()).decode()
    css = css.replace(key, images[key])
html = re.sub(r'<link[^>]+(?:fonts.googleapis.com|styles.css)[^>]*>', '', html)
html = html.replace('/assets/mark.svg', images['/assets/mark.svg'])
html = re.sub(r'<script defer src="[^"]+"></script>', '', html)
html = html.replace('</head>', '<style>' + css + '</style></head>')
adapter = """
const embeddedAssets = ASSETS;
function hydrateOffline(node) {
    if (node.nodeType !== 1) return;
    const children = [node, ...node.querySelectorAll('img, a[href]')];
    for (const el of children) {
        if (el.tagName === 'IMG' && embeddedAssets[el.getAttribute('src')]) {
            el.src = embeddedAssets[el.getAttribute('src')];
        }
        if (el.tagName === 'A' && el.getAttribute('href')?.startsWith('/')) {
            el.dataset.route = el.getAttribute('href');
            el.href = '#' + el.dataset.route;
        }
    }
}
new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) hydrateOffline(node);
}).observe(document.body, {childList:true,subtree:true});
""".replace("ASSETS",json.dumps(images))
html = html.replace('</body>', '<script>' + adapter + '\n' + code.replace('</script', '<\\/script') + '</script></body>')
(root / 'VedaCare.html').write_text(html,encoding='utf-8')

