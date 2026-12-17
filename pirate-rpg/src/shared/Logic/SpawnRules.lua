--!strict
-- Fair spawning: never on top of a player, never inside a safe zone. Pure.
-- Positions are anything with X / Y / Z fields (Vector3 in game, tables in tests).

local SpawnRules = {}

local function dist2D(a: any, b: any): number
	local dx, dz = a.X - b.X, a.Z - b.Z
	return math.sqrt(dx * dx + dz * dz)
end
SpawnRules.dist2D = dist2D

-- zones: list of {center = position, radius = number}
function SpawnRules.inSafeZone(pos: any, zones: { any }): boolean
	for _, z in zones do
		if dist2D(pos, z.center) <= z.radius then
			return true
		end
	end
	return false
end

function SpawnRules.isClear(pos: any, playerPositions: { any }, minDistance: number): boolean
	for _, p in playerPositions do
		if dist2D(pos, p) < minDistance then
			return false
		end
	end
	return true
end

function SpawnRules.isAllowed(pos: any, playerPositions: { any }, zones: { any }, minDistance: number): boolean
	return not SpawnRules.inSafeZone(pos, zones) and SpawnRules.isClear(pos, playerPositions, minDistance)
end

-- Picks the first allowed candidate, starting at a random index. Returns nil if none is allowed.
function SpawnRules.pick(candidates: { any }, playerPositions: { any }, zones: { any }, minDistance: number, startIndex: number): any?
	local n = #candidates
	if n == 0 then
		return nil
	end
	for i = 0, n - 1 do
		local c = candidates[((startIndex - 1 + i) % n) + 1]
		if SpawnRules.isAllowed(c, playerPositions, zones, minDistance) then
			return c
		end
	end
	return nil
end

return SpawnRules
