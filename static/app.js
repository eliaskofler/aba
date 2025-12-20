async function loadView(viewName) {
    const response = await fetch(`/view/${viewName}`);
    const html = await response.text();
    document.getElementById("app").innerHTML = html;
}

// Initial screen
loadView("start/index");

// LOAD SESSION //
async function loadActiveSessions() {
    const res = await fetch("/api/sessions/active");
    const sessions = await res.json();

    const select = document.getElementById("resume-session-select");
    select.innerHTML = "";

    sessions.forEach(s => {
        const option = document.createElement("option");
        option.value = s.session_id;
        option.text = `${s.teams.A} vs ${s.teams.B} (${s.state})`;
        select.appendChild(option);
    });
}
loadActiveSessions();

async function resumeSession() {
    const select = document.getElementById("resume-session-select");
    const session_id = select.value;

    const res = await fetch(`/api/session/load/${session_id}`);
    const sessionData = await res.json();

    // Store in frontend state
    window.currentSession = sessionData;

    // Load the appropriate view (setup/live)
    if (sessionData.state === "SETUP") {
        loadView("/setup/index");
    } else {
        loadView("/live/index");
    }
}






//  NEW MATCH FUNCTIONS //
function collectTeam(team) {
    const teamName = document.getElementById(`team_${team}_name`).value;
    const rows = document.querySelectorAll(`.team_${team.toLowerCase()} tbody tr`);

    const players = [];

    rows.forEach(row => {
        const jersey = row.querySelector("input[type=number]").value;
        const role = row.querySelector("select").value;

        if (jersey) {
            players.push({
                jersey: parseInt(jersey),
                role: role
            });
        }
    });

    return {
        name: teamName,
        players: players
    };
}

async function submitTeams() {
    try {
        // 1. Start a new session and get the session_id
        const response = await fetch("/api/start_session", { method: "POST" });
        const data = await response.json();
        const session_id = data.session_id;

        if (!session_id) {
            console.error("Failed to get session_id");
            return;
        }

        // 2. Collect both teams
        const payload = {
            A: collectTeam("a"),
            B: collectTeam("b")
        };

        // 3. Send the player data to the server
        const setupResponse = await fetch("/api/teams/setup/" + session_id, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const setupData = await setupResponse.json();
        console.log("Teams setup response:", setupData);

        // Optional: navigate to next view
        //loadView("/lineup/index"); 
    } catch (err) {
        console.error("Error submitting teams:", err);
    }
}






function addRowA() {
    const tbody = document.querySelector(".team_a tbody");
    const rowCount = tbody.children.length + 1;

    const row = document.createElement("tr");
    row.innerHTML = `
        <td><input type="number" name="jersey_a_${rowCount}" min="1" max="99"></td>
        <td>
        <select name="role_a_${rowCount}">
            <option value="UK">Unknown</option>
            <option value="OH">Outside Hitter</option>
            <option value="MB">Middle Blocker</option>
            <option value="OP">Opposite</option>
            <option value="S">Setter</option>
            <option value="L">Libero</option>
        </select>
        </td>
    `;
    tbody.appendChild(row);
}

function addRowB() {
    const tbody = document.querySelector(".team_b tbody");
    const rowCount = tbody.children.length + 1;

    const row = document.createElement("tr");
    row.innerHTML = `
        <td><input type="number" name="jersey_b_${rowCount}" min="1" max="99"></td>
        <td>
        <select name="role_b_${rowCount}">
            <option value="UK">Unknown</option>
            <option value="OH">Outside Hitter</option>
            <option value="MB">Middle Blocker</option>
            <option value="OP">Opposite</option>
            <option value="S">Setter</option>
            <option value="L">Libero</option>
        </select>
        </td>
    `;
    tbody.appendChild(row);
}