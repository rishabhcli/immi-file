"""Lightweight static file server for mock USCIS forms."""

import threading
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

from config import MOCK_USCIS_PORT


_MOCK_DIR = Path(__file__).resolve().parent / "mock_uscis"


class _Handler(SimpleHTTPRequestHandler):
    """Serve files from the mock_uscis directory."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(_MOCK_DIR), **kwargs)

    def log_message(self, format, *args):
        # Suppress request logs to keep console clean
        pass


def start_mock_server(port: int | None = None) -> HTTPServer:
    """Start the mock USCIS server in a daemon thread. Returns the server instance."""
    port = port or MOCK_USCIS_PORT
    server = HTTPServer(("0.0.0.0", port), _Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    print(f"Mock USCIS server started on http://localhost:{port}")
    return server
