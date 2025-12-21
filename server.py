import os
import json
import uuid
from datetime import datetime, UTC
from enum import Enum
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)
SESSIONS_DIR = "sessions/"

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/view/<path:template_path>")
def view(template_path):
    return render_template(f"partials/{template_path}.html")

def list_active_sessions():
    active = []
    for filename in os.listdir(SESSIONS_DIR):
        if not filename.endswith(".json"):
            continue
        path = os.path.join(SESSIONS_DIR, filename)
        with open(path, "r") as f:
            data = json.load(f)
            if data.get("state") != "FINISHED":
                active.append({
                    "session_id": data["session_id"],
                    "created_at": data["created_at"],
                    "teams": {k: v["name"] for k, v in data.get("teams", {}).items()},
                    "state": data["state"]
                })
    return active

@app.route("/api/sessions/active")
def api_active_sessions():
    active = list_active_sessions()
    return jsonify(active)

@app.route("/api/session/load/<session_id>")
def load_session(session_id):
    path = os.path.join(SESSIONS_DIR, f"{session_id}.json")
    try:
        with open(path, "r") as f:
            data = json.load(f)
        return jsonify(data)
    except FileNotFoundError:
        return jsonify({"error": "Session not found"}), 404


@app.route("/api/start_session", methods=["POST"])
def create_new_session():
    session_id = str(uuid.uuid4())

    session_data = {
        "session_id": session_id,
        "created_at": datetime.now(UTC).isoformat(),
        "state": "SETUP_01_FINISHED",
        "teams": {},
        "events": []
    }

    with open(f"sessions/{session_id}.json", "w") as f:
        json.dump(session_data, f, indent=2)

    return jsonify({"session_id": session_id})

@app.route("/api/teams/setup/<session_id>", methods=["POST"])
def setup_teams(session_id):
    data = request.json
    path = f"sessions/{session_id}.json"

    with open(path, "r") as f:
        session_data = json.load(f)

    for team_key in ["A", "B"]:
        team = data[team_key]
        players = {}

        for p in team["players"]:
            jersey = str(p["jersey"])

            if jersey in players:
                return {"error": "Duplicate jersey"}, 400

            players[jersey] = {"role": p["role"]}

        session_data["teams"][team_key] = {
            "name": team["name"],
            "players": players
        }
    
    session_data["state"] = "SETUP_02_FINISHED"

    with open(path, "w") as f:
        json.dump(session_data, f, indent=2)

    return jsonify({"status": "ok"})

@app.route("/api/lineup/setup/<session_id>", methods=["POST"])
def setup_lineup(session_id):
    lineup = request.json
    path = f"sessions/{session_id}.json"

    with open(path, "r") as f:
        session_data = json.load(f)

    session_data["lineup"] = lineup
    session_data["state"] = "SETUP_03_FINISHED"

    with open(path, "w") as f:
        json.dump(session_data, f, indent=2)

    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0" , port=5000)
