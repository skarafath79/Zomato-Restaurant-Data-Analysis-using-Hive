import os
from flask import Flask
from flask_cors import CORS
from routes.api import api_bp


def create_app() -> Flask:
    app = Flask(__name__)
    CORS(app)
    app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024
    app.register_blueprint(api_bp)
    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("FLASK_PORT", "5000"))
    print(f"Zomato Analytics Flask API running on http://localhost:{port}")
    app.run(host="0.0.0.0", port=port, debug=True)
