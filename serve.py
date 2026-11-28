"""Run python serve.py, then open the printed VedaCare URL."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import sys

ROOT = Path(__file__).resolve().parent / "dist"

class PortalHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        route = urlsplit(self.path).path.strip("/")
        if route.split("/", 1)[0] in {"blogs", "diseases", "consult", "login", "dashboard", "search"}:
            self.path = "/index.html"
        super().do_GET()

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8124
    print(f"VedaCare: http://127.0.0.1:{port}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), partial(PortalHandler, directory=str(ROOT))).serve_forever()

