--!strict
-- Crew rules: roles, permissions, names, succession. Pure.

local CrewLogic = {}

export type Crew = {
	id: string,
	name: string,
	members: { [string]: { role: number, name: string, joined: number, bounty: number } },
	flag: { primary: number, secondary: number },
	wins: number,
	losses: number,
	created: number,
}

-- Basic shape check (the text filter runs separately on the server).
function CrewLogic.validateName(name: any, cfg: any): (boolean, string?)
	if type(name) ~= "string" then
		return false, "Name must be text"
	end
	local trimmed = name:match("^%s*(.-)%s*$") or ""
	if #trimmed < cfg.NameMin or #trimmed > cfg.NameMax then
		return false, ("Name must be %d-%d characters"):format(cfg.NameMin, cfg.NameMax)
	end
	if not trimmed:match("^[%w ]+$") then
		return false, "Only letters, numbers and spaces"
	end
	if trimmed:find("  ") then
		return false, "No double spaces"
	end
	return true, nil
end

function CrewLogic.memberCount(crew: Crew): number
	local n = 0
	for _ in crew.members do
		n += 1
	end
	return n
end

function CrewLogic.roleOf(crew: Crew, userId: string): number
	local m = crew.members[userId]
	return m and m.role or 0
end

-- action: "invite" | "kick" | "promote" | "demote" | "flag" | "challenge" | "disband"
function CrewLogic.can(crew: Crew, actorId: string, action: string, targetId: string?, roles: any): boolean
	local r = CrewLogic.roleOf(crew, actorId)
	if r == 0 then
		return false
	end
	if action == "invite" or action == "flag" or action == "challenge" then
		return r >= roles.FirstMate
	elseif action == "kick" then
		if not targetId or targetId == actorId then
			return false
		end
		local t = CrewLogic.roleOf(crew, targetId)
		return t > 0 and r >= roles.FirstMate and t < r
	elseif action == "promote" or action == "demote" then
		if not targetId or targetId == actorId then
			return false
		end
		return r == roles.Captain and CrewLogic.roleOf(crew, targetId) > 0
	elseif action == "disband" then
		return r == roles.Captain
	end
	return false
end

-- Removes a member. If the captain leaves, the highest-ranked (then longest-serving) member takes over.
-- Returns "removed", "disbanded" or "notMember".
function CrewLogic.removeMember(crew: Crew, userId: string, roles: any): string
	local m = crew.members[userId]
	if not m then
		return "notMember"
	end
	local wasCaptain = m.role == roles.Captain
	crew.members[userId] = nil
	if CrewLogic.memberCount(crew) == 0 then
		return "disbanded"
	end
	if wasCaptain then
		local bestId, best = nil, nil
		for id, mem in crew.members do
			if not best or mem.role > best.role or (mem.role == best.role and mem.joined < best.joined) then
				bestId, best = id, mem
			end
		end
		if best and bestId then
			best.role = roles.Captain
		end
	end
	return "removed"
end

function CrewLogic.totalBounty(crew: Crew): number
	local sum = 0
	for _, m in crew.members do
		sum += m.bounty or 0
	end
	return sum
end

return CrewLogic
