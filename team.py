from enum import Enum, auto

print("""
[4] [3] [2]
[5] [6] [1]
""")

class Role(Enum):
    OUTSIDE = "OH"
    OPPOSITE = "OP"
    SETTER = "S"
    MIDDLE = "MB"
    LIBERO = "L"

class Position(Enum):
    Z0 = 0 # Unspecified / 1,5,6 parts
    Z1 = 1 # Zone 1
    Z2 = 2 # Zone 2
    Z3 = 3 # Zone 3
    Z4 = 4 # Zone 4
    Z5 = 5 # Zone 5
    Z6 = 6 # Zone 6

    OZ1 = 1 # Out Zone 1 - Long out
    OZ2 = 2 # Out Zone 2 - left out
    OZ3 = 3 # Out Zone 3 - right out

class Player:
    def __init__(self, player_id: str, name: str, role: Role, jersey: int):
        self.id = player_id
        self.name = name
        self.role = role
        self.jersey = jersey

    def __repr__(self):
        return f"{self.name} ({self.role.value}) #{self.jersey}"

class Team:
    def __init__(self, name: str):
        self.name = name
        self.players: dict[str, Player] = {}
        self.liberos: list[str] = []
        self.active_libero: str | None = None

    def add_player(self, player: Player):
        self.players[player.id] = player
        if player.role == Role.LIBERO:
            self.liberos.append(player.id)
            if self.active_libero is None:
                self.active_libero = player.id

class Rotation:
    def __init__(self, initial_mapping: dict[Position, str]):
        self.current: dict[Position, str] = initial_mapping.copy()

    def rotate(self):
        """Rotate clockwise (side-out rotation)"""
        new = {}
        new[Position.Z1]   = self.current[Position.Z6]
        new[Position.Z2]  = self.current[Position.Z1]
        new[Position.Z3] = self.current[Position.Z2]
        new[Position.Z4]  = self.current[Position.Z3]
        new[Position.Z5]   = self.current[Position.Z4]
        new[Position.Z6]  = self.current[Position.Z5]
        self.current = new

class SubstitutionManager:
    MAX_TEAM_SUBS = 6

    def __init__(self):
        self.team_subs_used = 0
        self.pairs: dict[Position, set[str]] = {}
        self.swaps_used: dict[Position, int] = {}

    def register_starter(self, position: Position, player_id: str):
        self.pairs[position] = {player_id}
        self.swaps_used[position] = 0

    def can_substitute(self, position: Position, player_in: str) -> bool:
        if self.team_subs_used >= self.MAX_TEAM_SUBS:
            return False
        if self.swaps_used[position] >= 2:
            return False
        if len(self.pairs[position]) == 2 and player_in not in self.pairs[position]:
            return False
        return True

    def substitute(self, position: Position, player_in: str):
        self.pairs[position].add(player_in)
        self.swaps_used[position] += 1
        self.team_subs_used += 1
    
class LiberoManager:
    def __init__(self):
        self.active_replacements: dict[Position, str] = {}

    def replace(self, position: Position, original_player_id: str):
        self.active_replacements[position] = original_player_id

    def restore(self, position: Position):
        if position in self.active_replacements:
            del self.active_replacements[position]

class SetState:
    def __init__(self, team: Team, rotation: Rotation):
        self.team = team
        self.rotation = rotation
        self.subs = SubstitutionManager()
        self.libero = LiberoManager()

        # Register starters for substitution logic
        for pos, pid in rotation.current.items():
            self.subs.register_starter(pos, pid)

# Create team
team = Team("Team A")

team.add_player(Player("P1", "Alex", Role.SETTER, 3))
team.add_player(Player("P2", "Ben", Role.OPPOSITE, 12))
team.add_player(Player("P3", "Chris", Role.OUTSIDE, 7))
team.add_player(Player("P4", "Dan", Role.OUTSIDE, 9))
team.add_player(Player("P5", "Evan", Role.MIDDLE, 5))
team.add_player(Player("P6", "Finn", Role.MIDDLE, 11))
team.add_player(Player("L1", "Leo", Role.LIBERO, 1))

# Initial rotation
rotation = Rotation({
    Position.I: "P2",
    Position.II: "P5",
    Position.III: "P6",
    Position.IV: "P3",
    Position.V: "P4",
    Position.VI: "P1"
})

set_state = SetState(team, rotation)
print("Initial Rotation:")
for pos, pid in set_state.rotation.current.items():
    player = team.players[pid]
    print(f"Position {pos.name}: {player}")
# Perform a rotation
set_state.rotation.rotate()
print("\nAfter Rotation:")
for pos, pid in set_state.rotation.current.items():
    player = team.players[pid]
    print(f"Position {pos.name}: {player}")
# Attempt a substitution
position_to_sub = Position.II
player_in_id = "P4"
if set_state.subs.can_substitute(position_to_sub, player_in_id):
    set_state.subs.substitute(position_to_sub, player_in_id)
    set_state.rotation.current[position_to_sub] = player_in_id
    print(f"\nSubstituted in {team.players[player_in_id]} at Position {position_to_sub.name}")
else:
    print(f"\nCannot substitute in {team.players[player_in_id]} at Position {position_to_sub.name}")
print("\nCurrent Rotation after Substitution:")
for pos, pid in set_state.rotation.current.items():
    player = team.players[pid]
    print(f"Position {pos.name}: {player}")