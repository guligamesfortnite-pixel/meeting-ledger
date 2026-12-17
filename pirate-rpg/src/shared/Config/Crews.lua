--!nonstrict
-- Crew rules.

local Crews = {}

Crews.CreateCost = 500_000
Crews.CreateLevel = 15
Crews.MaxMembers = 12
Crews.NameMin = 3
Crews.NameMax = 20
Crews.InviteTimeout = 60
Crews.Roles = { Member = 1, FirstMate = 2, Captain = 3 }
Crews.RoleNames = { [1] = "Member", [2] = "First Mate", [3] = "Captain" }

-- Flag colors a crew can pick from (primary and secondary).
Crews.FlagPalette = {
	{ 20, 20, 20 }, { 240, 240, 240 }, { 160, 20, 30 }, { 30, 60, 140 }, { 30, 120, 60 },
	{ 230, 180, 40 }, { 110, 40, 140 }, { 240, 120, 30 }, { 60, 180, 190 }, { 120, 80, 50 },
}

Crews.Battle = {
	ChallengeTimeout = 30,
	Duration = 360,
	LivesPerMember = 2,
	ShipClass = "Brigantine", -- both crews sail the same class so battles are fair
	MinMembers = 1,
	Cooldown = 180, -- seconds before the same crew can battle again
	MaxPerSide = 8,
}

return Crews
