--!nonstrict
-- Quests from each island's quest giver: defeat enemies, defeat the island boss, or open chests.
-- One active quest at a time. Progress and rewards are server-side only.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Quests = require(Shared.Config.Quests)
local World = require(Shared.Config.World)
local NPCs = require(Shared.Config.NPCs)
local Format = require(Shared.Logic.Format)
local Util = require(Shared.Util)

local QuestService = {}

local Reg: any
local byId: { [string]: any } = {}
for _, q in Quests.List do
	byId[q.id] = q
end

local GIVER_RANGE = 30

local function giverPosition(island: string): Vector3?
	local isl = World.Islands[island]
	if not isl or not isl.questGiver then
		return nil
	end
	return Util.at(isl.center, isl.questGiver, World.GroundHeight)
end

local function nearGiver(player: Player, island: string): boolean
	local r = Util.root(player.Character)
	local at = giverPosition(island)
	if not r or not at then
		return false
	end
	local p = r.Position
	return (Vector3.new(p.X, 0, p.Z) - Vector3.new(at.X, 0, at.Z)).Magnitude <= GIVER_RANGE
end

local function describe(q: any): string
	if q.kind == "Chest" then
		return ("Open %d treasure chests"):format(q.count)
	end
	local def = NPCs.Types[q.target]
	local name = def and def.name or q.target
	if q.kind == "Boss" then
		return ("Defeat %s"):format(name)
	end
	return ("Defeat %d %s"):format(q.count, name)
end
QuestService.describe = describe

local function complete(player: Player, q: any)
	local d = Reg.ProfileService.get(player)
	if not d then
		return
	end
	d.quest.id = ""
	d.quest.progress = 0
	Reg.ProfileService.addXP(player, q.xp)
	Reg.ProfileService.addMoney(player, q.money)
	if q.bounty > 0 then
		Reg.ProfileService.addBounty(player, q.bounty, "Quest complete")
	end
	Reg.Remote.notify(player, ("Quest complete! +%s XP, +%s Doubloons"):format(Format.commas(q.xp), Format.commas(q.money)), "level")
	Reg.Remote.fxTo(player, "Reward", { xp = q.xp, money = q.money })
	Reg.ProfileService.changed(player)
end

local function advance(player: Player, matches: (any) -> boolean)
	local d = Reg.ProfileService.get(player)
	if not d or d.quest.id == "" then
		return
	end
	local q = byId[d.quest.id]
	if not q then
		d.quest.id = ""
		return
	end
	if not matches(q) then
		return
	end
	d.quest.progress = math.min(q.count, d.quest.progress + 1)
	if d.quest.progress >= q.count then
		complete(player, q)
	else
		Reg.Remote.fxTo(player, "QuestProgress", { text = describe(q), progress = d.quest.progress, count = q.count })
		Reg.ProfileService.changed(player)
	end
end

function QuestService.onKill(player: Player, npcKey: string, isBoss: boolean)
	advance(player, function(q)
		return (q.kind == "Kill" or (q.kind == "Boss" and isBoss)) and q.target == npcKey
	end)
end

function QuestService.onChest(player: Player)
	advance(player, function(q)
		return q.kind == "Chest"
	end)
end

function QuestService.Init(reg: any)
	Reg = reg

	-- Quests offered on an island, with whether the player can take each.
	reg.Remote.onRequest("GetQuests", function(player, args)
		local d = Reg.ProfileService.get(player)
		local island = args.island
		if not d or type(island) ~= "string" or not Quests.Givers[island] then
			return reg.Remote.fail("Unknown quest giver")
		end
		local list = {}
		for _, q in Quests.List do
			if q.island == island then
				table.insert(list, {
					id = q.id,
					text = describe(q),
					minLevel = q.minLevel,
					xp = q.xp,
					money = q.money,
					bounty = q.bounty,
					available = d.level >= q.minLevel,
				})
			end
		end
		return { ok = true, giver = Quests.Givers[island].name, quests = list, active = d.quest.id }
	end)

	reg.Remote.onRequest("AcceptQuest", function(player, args)
		local d = Reg.ProfileService.get(player)
		local q = type(args.id) == "string" and byId[args.id] or nil
		if not d or not q then
			return reg.Remote.fail("Unknown quest")
		end
		if not nearGiver(player, q.island) then
			return reg.Remote.fail("Talk to the quest giver to take this quest")
		end
		if d.level < q.minLevel then
			return reg.Remote.fail(("Reach level %d first"):format(q.minLevel))
		end
		d.quest.id = q.id
		d.quest.progress = 0
		Reg.ProfileService.changed(player)
		Reg.Remote.fxTo(player, "QuestProgress", { text = describe(q), progress = 0, count = q.count })
		return { ok = true }
	end)

	reg.Remote.onRequest("AbandonQuest", function(player)
		local d = Reg.ProfileService.get(player)
		if not d then
			return reg.Remote.fail("Loading")
		end
		d.quest.id = ""
		d.quest.progress = 0
		Reg.ProfileService.changed(player)
		return { ok = true }
	end)
end

function QuestService.Start() end

return QuestService
