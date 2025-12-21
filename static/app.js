async function loadView(viewName) {
    const response = await fetch(`/view/${viewName}`);
    const html = await response.text();
    document.getElementById("app").innerHTML = html;
}

// Initial screen
loadView("index");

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
    window.currentSessionId = session_id;

    // Load the appropriate view (setup/live)
    if (sessionData.state === "SETUP_02_FINISHED") {
        loadView("setup/lineup").then(() => {
            courtPositions();
            buildLineupCourt(sessionData);
        });
        console.log("Loaded session in lineup setup:", sessionData);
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
        window.currentSessionId = session_id;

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

        loadView("setup/lineup").then(() => {
            courtPositions();
            buildLineupCourt(setupData);
        });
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


// SETUP LINEUP FUNCTIONS //
function courtPositions() {
    document.querySelectorAll("rect.pos").forEach(rect => {
        const svg = rect.ownerSVGElement;

        const x = parseFloat(rect.getAttribute("x"));
        const y = parseFloat(rect.getAttribute("y"));
        const w = parseFloat(rect.getAttribute("width"));
        const h = parseFloat(rect.getAttribute("height"));

        const zone = [...rect.classList].find(c => c.startsWith("z")).replace("z", "");

        const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
        text.setAttribute("x", x + w / 2);
        text.setAttribute("y", y + h / 2);
        text.setAttribute("text-anchor", "middle");
        text.setAttribute("dominant-baseline", "middle");
        text.setAttribute("class", "position-label");
        text.textContent = zone;

        svg.appendChild(text);
    });
}

// Global lineup state
const lineup = { A: {}, B: {} };

/**
 * Build the lineup UI with dropdowns on top of an SVG court.
 * @param {Object} session - Session JSON with teams and players
 */
function buildLineupCourt(session) {
    const overlay = document.getElementById("lineup-overlay");
    overlay.innerHTML = ""; // Clear previous selectors

    const svg = document.getElementById("court-svg");
    const svgRect = svg.getBoundingClientRect();

    const zones = svg.querySelectorAll("rect[id^='left_'], rect[id^='right_']");

    zones.forEach(zone => {
        const rect = zone.getBoundingClientRect();

        const select = document.createElement("select");
        select.dataset.zone = zone.id;

        // Determine team & zone key
        const [side, z] = zone.id.split("_");
        const team = side === "left" ? "A" : "B";
        const zoneKey = z.toUpperCase();

        // Store metadata on the element
        select.dataset.team = team;
        select.dataset.zoneKey = zoneKey;

        // Position over SVG
        select.style.position = "absolute";
        select.style.left = `${rect.left - svgRect.left + 5}px`;
        select.style.top = `${rect.top - svgRect.top + 5}px`;
        select.style.width = `${rect.width - 10}px`;

        // Populate dropdown
        addPlayerOptions(select, session.teams[team].players, session.teams[team].name);

        // Handle selection
        select.addEventListener("change", e => {
            const sel = e.target;
            const team = sel.dataset.team;
            const zoneKey = sel.dataset.zoneKey;

            const newJersey = sel.value || null;
            const prevJersey = sel.dataset.prev || null;

            // No-op
            if (newJersey === prevJersey) return;

            // Check for duplicates
            const duplicateZone = Object.entries(lineup[team])
                .find(([z, j]) => z !== zoneKey && j === newJersey);

            if (duplicateZone) {
                alert(`Player ${newJersey} is already placed in ${duplicateZone[0]}`);
                sel.value = prevJersey || "";
                return;
            }

            // Remove previous assignment
            if (prevJersey) {
                delete lineup[team][zoneKey];
            }

            // Apply new assignment
            if (newJersey) {
                lineup[team][zoneKey] = newJersey;
            }

            // Persist state
            sel.dataset.prev = newJersey;

            console.log("Lineup:", lineup);
        });


        overlay.appendChild(select);
    });
}

/**
 * Add players as options to a <select>
 * @param {HTMLSelectElement} select
 * @param {Object} players - {jersey: {role: string}}
 * @param {string} team - Team name for display
 */
function addPlayerOptions(select, players, team) {
    select.innerHTML = `<option value="">—</option>`;
    Object.entries(players).forEach(([jersey, data]) => {
        const opt = document.createElement("option");
        opt.value = jersey;
        opt.textContent = `${team} - ${jersey} (${data.role})`;
        select.appendChild(opt);
    });
}

function confirmLineup() {
    console.log("Final lineup:", lineup);

    fetch(`/api/lineup/setup/${window.currentSessionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lineup)
    })
    .then(res => res.json())
    .then(data => {
        console.log("Lineup setup response:", data);
        //loadView("live/match");
    })
    .catch(err => {
        console.error("Error confirming lineup:", err);
    });
}