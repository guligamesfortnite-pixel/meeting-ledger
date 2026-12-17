--!nonstrict
-- Crews: create, invite, join, leave, kick, promote/demote, flag colors, crew bounty.
-- Crew records live in their own DataStore and every change goes through UpdateAsync, so
-- crews stay correct across servers. Names pass Roblox's text filter.

local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextService = game:GetService("TextService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Crews = require(Shared.Config.Crews)
local CrewLogic = require(Shared.Logic.CrewLogic)
local Format = require(Shared.Logic.Format)

local CrewService = {}

local Reg: any
local store: DataStore? = nil
local memory: { [string]: any } = {} -- used when DataStores are unavailable (e.g. Studio without API access)
local cache: { [string]: CrewLogic.Crew } = {}
local invites: { [Player]: { [string]: { expires: number, from: string, name: string } } } = {}
local bountyDirty: { [string]: boolean } = {}
local Roles = Crews.Roles

------------------------------------------------------------------ Storage
local function useMemory(): boolean
	return store == nil or Reg.DataService.isMemoryOnly()
end

-- Atomically transforms a stored record. fn returns the new value (or nil to delete / leave).
local function update(key: string, fn: (any) -> any): (boolean, any)
	if useMemory() then
		-- same contract as UpdateAsync: returning nil leaves the record unchanged
		local ok, result = pcall(fn, memory[key])
		if ok and result ~= nil then
			memory[key] = result
		end
		return ok, if ok then memory[key] else nil
	end
	local result
	for attempt = 1, 4 do
		local ok, err = pcall(function()
			result = (store :: DataStore):UpdateAsync(key, function(old)
				return fn(old)
			end)
		end)
		if ok then
			return true, result
		end
		warn(("[Crew] update %s failed (%d): %s"):format(key, attempt, tostring(err)))
		task.wait(attempt)
	end
	return false, nil
end

local function read(key: string): any
	if useMemory() then
		return memory[key]
	end
	for attempt = 1, 3 do
		local ok, value = pcall(function()
			return (store :: DataStore):GetAsync(key)
		end)
		if ok then
			return value
		end
		task.wait(attempt)
	end
	return nil
end

local function remove(key: string)
	if useMemory() then
		memory[key] = nil
		return
	end
	pcall(function()
		(store :: DataStore):RemoveAsync(key)
	end)
end

------------------------------------------------------------------ Helpers
local function uid(p: Player): string
	return tostring(p.UserId)
end

local function setAttributes(player: Player, crew: CrewLogic.Crew?)
	if crew and crew.members[uid(player)] then
		player:SetAttribute("CrewId", crew.id)
		player:SetAttribute("CrewName", crew.name)
		player:SetAttribute("CrewRole", crew.members[uid(player)].role)
	else
		player:SetAttribute("CrewId", "")
		player:SetAttribute("CrewName", "")
		player:SetAttribute("CrewRole", 0)
	end
end

-- Pushes a crew's latest record to everyone in this server who is in it.
local function refreshMembers(crew: CrewLogic.Crew?, crewId: string)
	for _, p in Players:GetPlayers() do
		local d = Reg.ProfileService.get(p)
		if d and d.crewId == crewId then
			if not crew or not crew.members[uid(p)] then
				d.crewId = ""
				Reg.ProfileService.changed(p)
				setAttributes(p, nil)
			else
				setAttributes(p, crew)
			end
		end
	end
end

local function filterName(name: string, player: Player): (boolean, string)
	local ok, result = pcall(function()
		local filtered = TextService:FilterStringAsync(name, player.UserId, Enum.TextFilterContext.PublicChat)
		return filtered:GetNonChatStringForBroadcastAsync()
	end)
	if not ok then
		if game:GetService("RunService"):IsStudio() then
			return true, name -- the text filter doesn't run in Studio; live servers always filter
		end
		return false, "The name filter is busy. Try again in a moment."
	end
	if result ~= name then
		return false, "That name isn't allowed."
	end
	return true, result
end

function CrewService.get(crewId: string): CrewLogic.Crew?
	if crewId == "" then
		return nil
	end
	return cache[crewId]
end

function CrewService.crewOf(player: Player): CrewLogic.Crew?
	local id = player:GetAttribute("CrewId")
	if type(id) ~= "string" or id == "" then
		return nil
	end
	return cache[id]
end

function CrewService.onlineMembers(crewId: string): { Player }
	local list = {}
	for _, p in Players:GetPlayers() do
		if p:GetAttribute("CrewId") == crewId then
			table.insert(list, p)
		end
	end
	return list
end

function CrewService.totalBounty(crewId: string): number
	local c = cache[crewId]
	return c and CrewLogic.totalBounty(c) or 0
end

function CrewService.memberBountyChanged(player: Player)
	local id = player:GetAttribute("CrewId")
	local d = Reg.ProfileService.get(player)
	if type(id) ~= "string" or id == "" or not d then
		return
	end
	local c = cache[id]
	local m = c and c.members[uid(player)]
	if m then
		m.bounty = d.bounty
		bountyDirty[id] = true
	end
end

function CrewService.recordBattle(crewId: string, won: boolean)
	local ok, crew = update("crew_" .. crewId, function(old)
		if type(old) ~= "table" then
			return nil
		end
		if won then
			old.wins = (old.wins or 0) + 1
		else
			old.losses = (old.losses or 0) + 1
		end
		return old
	end)
	if ok and crew then
		cache[crewId] = crew
	end
end

------------------------------------------------------------------ Operations
local function create(player: Player, rawName: any)
	local d = Reg.ProfileService.get(player)
	if not d then
		return Reg.Remote.fail("Loading")
	end
	if d.crewId ~= "" then
		return Reg.Remote.fail("Leave your crew first")
	end
	if d.level < Crews.CreateLevel then
		return Reg.Remote.fail(("Reach level %d to found a crew"):format(Crews.CreateLevel))
	end
	local valid, why = CrewLogic.validateName(rawName, Crews)
	if not valid then
		return Reg.Remote.fail(why or "Bad name")
	end
	local name = (rawName :: string):match("^%s*(.-)%s*$") :: string
	local okFilter, filtered = filterName(name, player)
	if not okFilter then
		return Reg.Remote.fail(filtered)
	end
	if d.money < Crews.CreateCost then
		return Reg.Remote.fail(("Founding a crew costs %s Doubloons"):format(Format.commas(Crews.CreateCost)))
	end
	local crewId = HttpService:GenerateGUID(false)
	-- claim the name (unique, case-insensitive)
	local nameKey = "name_" .. name:lower()
	local claimed = false
	local okClaim = update(nameKey, function(old)
		claimed = false
		if old ~= nil then
			return nil
		end
		claimed = true
		return crewId
	end)
	if not okClaim then
		return Reg.Remote.fail("Couldn't reach the crew registry. Try again.")
	end
	if not claimed then
		return Reg.Remote.fail("A crew with that name already exists")
	end
	if not Reg.ProfileService.trySpend(player, Crews.CreateCost) then
		remove(nameKey)
		return Reg.Remote.fail("Not enough Doubloons")
	end
	local crew: CrewLogic.Crew = {
		id = crewId,
		name = name,
		members = { [uid(player)] = { role = Roles.Captain, name = player.DisplayName, joined = os.time(), bounty = d.bounty } },
		flag = { primary = 1, secondary = 2 },
		wins = 0,
		losses = 0,
		created = os.time(),
	}
	local ok = update("crew_" .. crewId, function()
		return crew
	end)
	if not ok then
		Reg.ProfileService.addMoney(player, Crews.CreateCost)
		remove(nameKey)
		return Reg.Remote.fail("Couldn't save the crew. Your Doubloons were refunded.")
	end
	cache[crewId] = crew
	d.crewId = crewId
	Reg.ProfileService.changed(player)
	Reg.DataService.save(player)
	setAttributes(player, crew)
	Reg.Remote.notifyAll(("%s founded the crew \"%s\"!"):format(player.DisplayName, name), "info")
	return { ok = true }
end

-- Runs a membership change on the latest stored record.
local function mutate(crewId: string, fn: (CrewLogic.Crew) -> (boolean, string?)): (boolean, string?, CrewLogic.Crew?)
	local err: string? = nil
	local applied = false
	local ok, crew = update("crew_" .. crewId, function(old)
		applied, err = false, nil
		if type(old) ~= "table" then
			err = "That crew no longer exists"
			return nil
		end
		local good, why = fn(old)
		if not good then
			err = why
			return nil -- leave the record unchanged
		end
		applied = true
		return old
	end)
	if not ok then
		return false, "Couldn't reach the crew registry. Try again.", nil
	end
	if not applied then
		return false, err, nil
	end
	-- an empty crew is deleted
	if crew == nil or CrewLogic.memberCount(crew) == 0 then
		remove("crew_" .. crewId)
		cache[crewId] = nil
		refreshMembers(nil, crewId)
		return true, nil, nil
	end
	cache[crewId] = crew
	refreshMembers(crew, crewId)
	return true, nil, crew
end

local function info(crew: CrewLogic.Crew)
	local members = {}
	for id, m in crew.members do
		local online = Players:GetPlayerByUserId(tonumber(id) or 0) ~= nil
		table.insert(members, { userId = tonumber(id), name = m.name, role = m.role, roleName = Crews.RoleNames[m.role], bounty = m.bounty, online = online })
	end
	table.sort(members, function(a, b)
		if a.role ~= b.role then
			return a.role > b.role
		end
		return a.bounty > b.bounty
	end)
	return {
		id = crew.id,
		name = crew.name,
		members = members,
		flag = crew.flag,
		wins = crew.wins,
		losses = crew.losses,
		bounty = CrewLogic.totalBounty(crew),
	}
end

local function loadFor(player: Player, data: { [string]: any })
	if data.crewId == "" then
		setAttributes(player, nil)
		return
	end
	local crew = read("crew_" .. data.crewId)
	if type(crew) ~= "table" or type(crew.members) ~= "table" or not crew.members[uid(player)] then
		-- kicked or disbanded while away
		if crew ~= nil or not useMemory() then
			data.crewId = ""
			Reg.ProfileService.changed(player)
			Reg.Remote.notify(player, "You are no longer in your crew.", "warn")
		end
		setAttributes(player, nil)
		return
	end
	cache[crew.id] = crew
	setAttributes(player, crew)
	CrewService.memberBountyChanged(player)
end

function CrewService.Init(reg: any)
	Reg = reg
	local ok, ds = pcall(function()
		return DataStoreService:GetDataStore("Crews_v1")
	end)
	if ok then
		store = ds
	end
	local R = reg.Remote

	R.onRequest("CreateCrew", function(player, args)
		return create(player, args.name)
	end)

	R.onRequest("GetCrew", function(player, args)
		local id = if type(args.id) == "string" then args.id else player:GetAttribute("CrewId")
		if type(id) ~= "string" or id == "" then
			return { ok = true, crew = nil }
		end
		local crew = cache[id]
		if not crew then
			local stored = read("crew_" .. id)
			if type(stored) == "table" then
				crew = stored
				cache[id] = stored
			end
		end
		if not crew then
			return R.fail("Crew not found")
		end
		return { ok = true, crew = info(crew) }
	end)

	-- Crews with members in this server (for challenges).
	R.onRequest("ListCrews", function(_player)
		local list = {}
		local seen = {}
		for _, p in Players:GetPlayers() do
			local id = p:GetAttribute("CrewId")
			if type(id) == "string" and id ~= "" and not seen[id] and cache[id] then
				seen[id] = true
				local c = cache[id]
				table.insert(list, { id = id, name = c.name, online = #CrewService.onlineMembers(id), bounty = CrewLogic.totalBounty(c), wins = c.wins })
			end
		end
		return { ok = true, crews = list }
	end)

	R.onRequest("CrewInvite", function(player, args)
		local crew = CrewService.crewOf(player)
		local target = args.target
		if not crew then
			return R.fail("You're not in a crew")
		end
		if typeof(target) ~= "Instance" or not target:IsA("Player") or target.Parent ~= Players or target == player then
			return R.fail("Pick a player in this server")
		end
		local tp = target :: Player
		if not CrewLogic.can(crew, uid(player), "invite", nil, Roles) then
			return R.fail("Only the captain and first mates can invite")
		end
		if CrewLogic.memberCount(crew) >= Crews.MaxMembers then
			return R.fail("Your crew is full")
		end
		local td = Reg.ProfileService.get(tp)
		if not td or td.crewId ~= "" then
			return R.fail(tp.DisplayName .. " is already in a crew")
		end
		invites[tp] = invites[tp] or {}
		invites[tp][crew.id] = { expires = os.clock() + Crews.InviteTimeout, from = player.DisplayName, name = crew.name }
		Reg.Remote.fxTo(tp, "CrewInvite", { crewId = crew.id, crewName = crew.name, from = player.DisplayName, timeout = Crews.InviteTimeout })
		return { ok = true }
	end)

	R.onRequest("CrewRespond", function(player, args)
		local id = args.crewId
		local list = invites[player]
		local inv = type(id) == "string" and list and list[id] or nil
		if not inv or os.clock() > inv.expires then
			return R.fail("That invite has expired")
		end
		(list :: any)[id] = nil
		if not args.accept then
			return { ok = true }
		end
		local d = Reg.ProfileService.get(player)
		if not d or d.crewId ~= "" then
			return R.fail("Leave your crew first")
		end
		local ok, err = mutate(id, function(c)
			if CrewLogic.memberCount(c) >= Crews.MaxMembers then
				return false, "That crew is full"
			end
			c.members[uid(player)] = { role = Roles.Member, name = player.DisplayName, joined = os.time(), bounty = d.bounty }
			return true, nil
		end)
		if not ok then
			return R.fail(err or "Couldn't join")
		end
		d.crewId = id
		Reg.ProfileService.changed(player)
		Reg.DataService.save(player)
		refreshMembers(cache[id], id)
		for _, m in CrewService.onlineMembers(id) do
			Reg.Remote.notify(m, ("%s joined the crew!"):format(player.DisplayName), "info")
		end
		return { ok = true }
	end)

	R.onRequest("CrewLeave", function(player)
		local d = Reg.ProfileService.get(player)
		if not d or d.crewId == "" then
			return R.fail("You're not in a crew")
		end
		if player:GetAttribute("InBattle") then
			return R.fail("Finish the crew battle first")
		end
		local id = d.crewId
		local crewName = cache[id] and cache[id].name or "crew"
		local wasLast = false
		local ok, err = mutate(id, function(c)
			local result = CrewLogic.removeMember(c, uid(player), Roles)
			if result == "notMember" then
				return true, nil -- already gone: just clear locally
			end
			wasLast = result == "disbanded"
			return true, nil
		end)
		if not ok and err ~= "That crew no longer exists" then
			return R.fail(err or "Couldn't leave")
		end
		if wasLast then
			remove("name_" .. crewName:lower())
		end
		d.crewId = ""
		Reg.ProfileService.changed(player)
		Reg.DataService.save(player)
		setAttributes(player, nil)
		return { ok = true }
	end)

	local function memberAction(action: string)
		return function(player: Player, args: { [string]: any })
			local crew = CrewService.crewOf(player)
			local targetId = if type(args.userId) == "number" then tostring(math.floor(args.userId)) else nil
			if not crew or not targetId then
				return R.fail("Not allowed")
			end
			local ok, err = mutate(crew.id, function(c)
				if not CrewLogic.can(c, uid(player), action, targetId, Roles) then
					return false, "You don't have the rank for that"
				end
				local m = c.members[targetId]
				if action == "kick" then
					c.members[targetId] = nil
				elseif action == "promote" then
					if m.role >= Roles.FirstMate then
						-- promoting a first mate hands over the captaincy
						m.role = Roles.Captain
						c.members[uid(player)].role = Roles.FirstMate
					else
						m.role += 1
					end
				elseif action == "demote" then
					if m.role <= Roles.Member then
						return false, "Already the lowest rank"
					end
					m.role -= 1
				end
				return true, nil
			end)
			if not ok then
				return R.fail(err or "Couldn't do that")
			end
			if action == "kick" then
				local kicked = Players:GetPlayerByUserId(tonumber(targetId) or 0)
				if kicked then
					Reg.Remote.notify(kicked, "You were removed from the crew.", "warn")
				end
			end
			return { ok = true }
		end
	end
	R.onRequest("CrewKick", memberAction("kick"))
	R.onRequest("CrewPromote", memberAction("promote"))
	R.onRequest("CrewDemote", memberAction("demote"))

	R.onRequest("CrewFlag", function(player, args)
		local crew = CrewService.crewOf(player)
		local a, b = args.primary, args.secondary
		if not crew or type(a) ~= "number" or type(b) ~= "number" then
			return R.fail("Not allowed")
		end
		a, b = math.floor(a), math.floor(b)
		if not Crews.FlagPalette[a] or not Crews.FlagPalette[b] then
			return R.fail("Pick colors from the palette")
		end
		local ok, err = mutate(crew.id, function(c)
			if not CrewLogic.can(c, uid(player), "flag", nil, Roles) then
				return false, "Only officers can change the flag"
			end
			c.flag = { primary = a, secondary = b }
			return true, nil
		end)
		if not ok then
			return R.fail(err or "Couldn't change the flag")
		end
		return { ok = true }
	end)

	R.onRequest("CrewDisband", function(player)
		local crew = CrewService.crewOf(player)
		if not crew then
			return R.fail("You're not in a crew")
		end
		if not CrewLogic.can(crew, uid(player), "disband", nil, Roles) then
			return R.fail("Only the captain can disband the crew")
		end
		if player:GetAttribute("InBattle") then
			return R.fail("Finish the crew battle first")
		end
		local name = crew.name
		local ok, err = mutate(crew.id, function(c)
			if not CrewLogic.can(c, uid(player), "disband", nil, Roles) then
				return false, "Only the captain can disband the crew"
			end
			for id in c.members do
				c.members[id] = nil
			end
			return true, nil
		end)
		if not ok then
			return R.fail(err or "Couldn't disband")
		end
		remove("name_" .. name:lower())
		Reg.Remote.notifyAll(("The crew \"%s\" has disbanded."):format(name), "info")
		return { ok = true }
	end)
end

function CrewService.Start()
	Reg.DataService.ProfileLoaded:Connect(function(player: Player, data)
		task.spawn(loadFor, player, data)
	end)
	Players.PlayerRemoving:Connect(function(p)
		invites[p] = nil
	end)
	-- Save changed member bounties every so often, and pick up changes made in other servers.
	task.spawn(function()
		while true do
			task.wait(90)
			for id, _ in bountyDirty do
				bountyDirty[id] = nil
				local snapshot = {}
				for _, p in CrewService.onlineMembers(id) do
					local d = Reg.ProfileService.get(p)
					if d then
						snapshot[uid(p)] = d.bounty
					end
				end
				local ok, crew = update("crew_" .. id, function(old)
					if type(old) ~= "table" then
						return nil
					end
					for k, b in snapshot do
						if old.members[k] then
							old.members[k].bounty = b
						end
					end
					return old
				end)
				if ok and crew then
					cache[id] = crew
					refreshMembers(crew, id)
				end
			end
		end
	end)
end

return CrewService
