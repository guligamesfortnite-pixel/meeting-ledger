--!nonstrict
-- The Navy hunts high bounties. The higher your bounty, the stronger the squad: patrols, pursuit
-- units, warships, and finally the named admirals. Hunters spawn fairly (away from you, never in
-- a safe zone) and give up after a while. On land a squad lands; at sea a warship comes for you.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local BountyCfg = require(Shared.Config.Bounty)
local NPCs = require(Shared.Config.NPCs)
local World = require(Shared.Config.World)
local BountyMath = require(Shared.Logic.BountyMath)
local Util = require(Shared.Util)

local HunterService = {}

local Reg: any
local H = BountyCfg.Hunt

type Hunt = {
	player: Player,
	tier: any,
	npcs: { any },
	warship: any?,
	expires: number,
	landed: boolean,
	sailed: boolean,
}

local hunts: { [Player]: Hunt } = {}
local npcHunt: { [any]: Hunt } = {}
local nextHunt: { [Player]: number } = {}

local function endHunt(h: Hunt, reason: string)
	if hunts[h.player] ~= h then
		return
	end
	hunts[h.player] = nil
	nextHunt[h.player] = os.clock() + H.PlayerCooldown
	for _, npc in h.npcs do
		npcHunt[npc] = nil
		if not npc.dead then
			Reg.NPCService.despawn(npc)
		end
	end
	if h.warship and not h.warship.sinking then
		Reg.ShipService.despawn(h.warship)
	end
	if h.player.Parent then
		if reason == "won" then
			Reg.Remote.notify(h.player, ("You fought off the %s!"):format(h.tier.name), "bounty")
		elseif reason == "timeout" then
			Reg.Remote.notify(h.player, "The Navy lost your trail.", "info")
		elseif reason == "caught" then
			Reg.Remote.notify(h.player, ("The %s brought you down."):format(h.tier.name), "warn")
		end
	end
end

local function onLand(player: Player): (boolean, Vector3?)
	local r = Util.root(player.Character)
	if not r then
		return false, nil
	end
	local pos = r.Position
	return Reg.WorldService.islandAt(pos) ~= nil and pos.Y > World.SeaLevel + 1, pos
end

local function landSquad(h: Hunt, pos: Vector3)
	local level = (Reg.ProfileService.level(h.player) :: number)
	for _, key in h.tier.squad do
		local def = NPCs.Types[key]
		local spot = Reg.NPCService.fairPoint(pos, H.SpawnMax, H.SpawnMin)
		if def and spot then
			local npc = Reg.NPCService.spawn(key, spot, {
				level = math.clamp(level + (def.levelBonus or 0), 1, 330),
				quarry = h.player,
				home = spot,
				expires = h.expires,
				quiet = true,
			})
			if npc then
				table.insert(h.npcs, npc)
				npcHunt[npc] = h
			end
		end
	end
	if #h.npcs > 0 then
		h.landed = true
		local boss = NPCs.Types[h.tier.squad[1]]
		if boss and boss.boss then
			Reg.Remote.notifyAll(("%s has come for %s!"):format(boss.name, h.player.DisplayName), "boss")
		else
			Reg.Remote.notify(h.player, ("A %s is hunting you!"):format(h.tier.name), "boss")
		end
	end
end

local function sendWarship(h: Hunt, pos: Vector3)
	local level = (Reg.ProfileService.level(h.player) :: number)
	local ship = Reg.ShipService.spawnNavyWarship(pos, h.player, level, h.expires - os.clock())
	if ship then
		h.warship = ship
		h.sailed = true
		Reg.Remote.notify(h.player, "A Navy warship is closing in on you!", "boss")
	end
end

local function startHunt(player: Player, tier: any)
	local h: Hunt = {
		player = player,
		tier = tier,
		npcs = {},
		warship = nil,
		expires = os.clock() + H.Lifetime,
		landed = false,
		sailed = false,
	}
	hunts[player] = h
	nextHunt[player] = os.clock() + H.PlayerCooldown
end

-- Each check, an active hunt reaches the player wherever they are.
local function progressHunt(h: Hunt)
	if os.clock() > h.expires then
		endHunt(h, "timeout")
		return
	end
	local player = h.player
	local char = player.Character
	if not char or not Util.alive(char) or player:GetAttribute("InBattle") then
		return
	end
	local r = Util.root(char) :: BasePart
	if Reg.WorldService.inSafeZone(r.Position) then
		return
	end
	local land, pos = onLand(player)
	if not pos then
		return
	end
	if land and not h.landed then
		landSquad(h, pos)
	elseif not land and not h.sailed and h.tier.warship then
		sendWarship(h, pos)
	end
	-- a hunt with nothing left alive is over
	if h.landed or h.sailed then
		local alive = false
		for _, npc in h.npcs do
			if not npc.dead then
				alive = true
			end
		end
		if h.warship and not h.warship.sinking then
			alive = true
		end
		if not alive and (h.landed or not h.tier.warship or h.sailed) then
			endHunt(h, "won")
		end
	end
end

function HunterService.onPlayerDefeated(player: Player, _killerModel: Model?)
	local h = hunts[player]
	if h then
		endHunt(h, "caught")
	end
end

function HunterService.onNPCDied(npc: any)
	local h = npcHunt[npc]
	if not h then
		return
	end
	npcHunt[npc] = nil
	task.defer(progressHunt, h)
end

function HunterService.onWarshipSunk(ship: any)
	for _, h in hunts do
		if h.warship == ship then
			h.warship = nil
			task.defer(progressHunt, h)
		end
	end
end

function HunterService.activeHunt(player: Player): string?
	local h = hunts[player]
	return h and h.tier.name or nil
end

function HunterService.Init(reg: any)
	Reg = reg
end

function HunterService.Start()
	Players.PlayerRemoving:Connect(function(p)
		local h = hunts[p]
		if h then
			endHunt(h, "left")
		end
		nextHunt[p] = nil
	end)
	task.spawn(function()
		local sinceCheck = 0
		while true do
			task.wait(5)
			sinceCheck += 5
			for _, h in hunts do
				progressHunt(h)
			end
			if sinceCheck >= H.CheckInterval then
				sinceCheck = 0
				for _, p in Players:GetPlayers() do
					local d = Reg.ProfileService.get(p)
					if d and not hunts[p] and os.clock() >= (nextHunt[p] or 0) and not p:GetAttribute("InBattle") then
						local _, tier = BountyMath.hunterTier(d.bounty, BountyCfg.HunterTiers)
						if tier then
							startHunt(p, tier)
						end
					end
				end
			end
		end
	end)
end

return HunterService
