from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
import webbrowser

if __name__=='__main__':
    root=Path(__file__).resolve().parent/'public'
    handler=partial(SimpleHTTPRequestHandler,directory=str(root))
    server=ThreadingHTTPServer(('127.0.0.1',8080),handler)
    print('AKB: http://localhost:8080 — Ctrl+C to stop')
    webbrowser.open('http://localhost:8080')
    try: server.serve_forever()
    except KeyboardInterrupt: server.server_close()
