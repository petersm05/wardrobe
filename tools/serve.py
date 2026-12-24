import http.server, os, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=root, **k)
    def translate_path(self, p):
        return os.path.join(root, 'tools', 'make-labels.html') if p == '/make-labels' else super().translate_path(p)
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def do_POST(self):
        if self.path != '/save-labels': return self.send_error(404)
        open(os.path.join(root, 'labels.json'), 'wb').write(self.rfile.read(int(self.headers['Content-Length'])))
        self.send_response(204); self.end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), H).serve_forever()
