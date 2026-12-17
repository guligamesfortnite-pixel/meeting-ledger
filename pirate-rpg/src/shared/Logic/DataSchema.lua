--!strict
-- The saved player profile: defaults, repair of missing/corrupt fields, and version migration. Pure.

local DataSchema = {}

DataSchema.Version = 1

export type Defaults = { startingMoney: number, startingBounty: number, freeRolls: number, styles: { string } }

function DataSchema.default(d: Defaults): { [string]: any }
	local mastery = {}
	for _, s in d.styles do
		mastery[s] = { level = 1, xp = 0 }
	end
	return {
		version = DataSchema.Version,
		level = 1,
		xp = 0,
		statPoints = 0,
		stats = { Strength = 0, Defense = 0, Energy = 0, Fruit = 0 },
		money = d.startingMoney,
		bounty = d.startingBounty,
		style = d.styles[1],
		mastery = mastery,
		fruit = "",
		fruitMastery = {},
		storedFruits = {},
		willpower = {
			IronWill = { unlocked = false, level = 1, xp = 0 },
			SixthSight = { unlocked = false, level = 1, xp = 0 },
			Sovereign = false,
		},
		rolls = { free = d.freeRolls, paid = 0, failStreak = 0, total = 0 },
		ships = { owned = { Rowboat = true }, selected = "Rowboat" },
		cosmetics = {
			owned = {},
			equipped = {
				Hull = "Oak", Sails = "Canvas", Figurehead = "None", Flag = "Plain", Wake = "Foam", CannonFX = "Classic",
				Outfit = "Own", Hair = "Own", Coat = "None", WeaponSkin = "Standard", Aura = "None",
			},
		},
		crewId = "",
		quest = { id = "", progress = 0 },
		lifetime = { npcKills = 0, playerKills = 0, deaths = 0, bossKills = 0, chests = 0, battlesWon = 0 },
		pvpLog = {},
		receipts = {},
		homeIsland = "Driftwood",
		visited = { Driftwood = true },
		firstJoin = 0,
		lastJoin = 0,
		playSeconds = 0,
	}
end

local function isFinite(n: any): boolean
	return type(n) == "number" and n == n and n ~= math.huge and n ~= -math.huge
end

-- Fills in missing keys and replaces values of the wrong type with defaults.
-- Keys present in `data` but not in `template` are kept (maps such as `owned`).
local function fill(data: { [any]: any }, template: { [any]: any })
	for k, v in template do
		local cur = data[k]
		if cur == nil then
			if type(v) == "table" then
				local copy = {}
				fill(copy, v)
				data[k] = copy
			else
				data[k] = v
			end
		elseif type(v) == "table" then
			if type(cur) ~= "table" then
				local copy = {}
				fill(copy, v)
				data[k] = copy
			else
				fill(cur, v)
			end
		elseif type(cur) ~= type(v) or (type(v) == "number" and not isFinite(cur)) then
			data[k] = v
		end
	end
end

-- Runs older-version upgrades. Add a step here whenever the schema changes.
function DataSchema.migrate(data: { [string]: any }): { [string]: any }
	local v = tonumber(data.version) or 0
	if v < 1 then
		-- v0 -> v1: early test saves stored fruit as nil and had no rolls table.
		data.version = 1
	end
	return data
end

-- Repairs a loaded profile so the rest of the game can trust it.
function DataSchema.reconcile(data: any, d: Defaults, balance: any): { [string]: any }
	if type(data) ~= "table" then
		return DataSchema.default(d)
	end
	data = DataSchema.migrate(data)
	fill(data, DataSchema.default(d))

	data.level = math.clamp(math.floor(data.level), 1, balance.MaxLevel)
	data.xp = math.max(0, math.floor(data.xp))
	data.money = math.max(0, math.floor(data.money))
	data.bounty = math.max(d.startingBounty, math.floor(data.bounty))
	for _, s in balance.StatNames do
		data.stats[s] = math.clamp(math.floor(tonumber(data.stats[s]) or 0), 0, balance.StatCap)
	end
	-- Stat points can never exceed what the level has earned.
	local spent = 0
	for _, s in balance.StatNames do
		spent += data.stats[s]
	end
	local earned = (data.level - 1) * balance.StatPointsPerLevel
	if spent > earned then
		for _, s in balance.StatNames do
			data.stats[s] = 0
		end
		spent = 0
	end
	data.statPoints = math.max(0, earned - spent)

	for _, s in d.styles do
		if type(data.mastery[s]) ~= "table" then
			data.mastery[s] = { level = 1, xp = 0 }
		end
	end
	if table.find(d.styles, data.style) == nil then
		data.style = d.styles[1]
	end
	if type(data.receipts) ~= "table" then
		data.receipts = {}
	end
	data.ships.owned.Rowboat = true
	data.rolls.free = math.max(0, math.floor(data.rolls.free))
	data.rolls.paid = math.max(0, math.floor(data.rolls.paid))
	data.rolls.failStreak = math.max(0, math.floor(data.rolls.failStreak))
	return data
end

-- Purchase receipts we have already granted (bounded list, oldest dropped first).
DataSchema.MaxReceipts = 200

function DataSchema.hasReceipt(data: { [string]: any }, purchaseId: string): boolean
	return table.find(data.receipts, purchaseId) ~= nil
end

function DataSchema.addReceipt(data: { [string]: any }, purchaseId: string)
	table.insert(data.receipts, purchaseId)
	while #data.receipts > DataSchema.MaxReceipts do
		table.remove(data.receipts, 1)
	end
end

-- What the client is allowed to see about its own profile.
function DataSchema.clientView(data: { [string]: any }): { [string]: any }
	local view = table.clone(data)
	view.receipts = nil
	view.pvpLog = nil
	return view
end

return DataSchema
