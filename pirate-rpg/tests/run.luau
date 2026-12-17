-- Runs the pure-logic tests outside Roblox Studio with Lune:  lune run tests/run.luau
local Balance = require("../src/shared/Config/Balance")
local BountyCfg = require("../src/shared/Config/Bounty")
local Willpower = require("../src/shared/Config/Willpower")
local Moves = require("../src/shared/Config/Moves")
local Styles = require("../src/shared/Config/Styles")
local NPCs = require("../src/shared/Config/NPCs")
local World = require("../src/shared/Config/World")
local Quests = require("../src/shared/Config/Quests")
local Ships = require("../src/shared/Config/Ships")
local Cosmetics = require("../src/shared/Config/Cosmetics")
local Products = require("../src/shared/Config/Products")
local CrewsCfg = require("../src/shared/Config/Crews")
local Assets = require("../src/shared/Config/Assets")
local Poses = require("../src/shared/Anim/Poses")

local Progression = require("../src/shared/Logic/Progression")
local DamageCalc = require("../src/shared/Logic/DamageCalc")
local BountyMath = require("../src/shared/Logic/BountyMath")
local RollLogic = require("../src/shared/Logic/RollLogic")
local DataSchema = require("../src/shared/Logic/DataSchema")
local ReceiptLogic = require("../src/shared/Logic/ReceiptLogic")
local SessionLock = require("../src/shared/Logic/SessionLock")
local RateLimiter = require("../src/shared/Logic/RateLimiter")
local Format = require("../src/shared/Logic/Format")
local CrewLogic = require("../src/shared/Logic/CrewLogic")
local SpawnRules = require("../src/shared/Logic/SpawnRules")

local passed, failed = 0, 0


local function test(name: string, fn: () -> ())

	local ok, err = pcall(fn)
	if ok then
		passed += 1
	else
		failed += 1
		print(("FAIL  %s\n      %s"):format(name, tostring(err)))
	end
end

local function eq(a: any, b: any, msg: string?)
	if a ~= b then
		error(("%s: expected %s, got %s"):format(msg or "eq", tostring(b), tostring(a)), 2)
	end
end

local function truthy(v: any, msg: string?)
	if not v then
		error(msg or "expected truthy", 2)
	end
end

local defaults = { startingMoney = Balance.StartingMoney, startingBounty = BountyCfg.Starting, freeRolls = Willpower.Roll.FreeRolls, styles = Styles.Order }

------------------------------------------------------------------ Progression
test("xp curve is increasing", function()
	local prev = 0
	for lvl = 1, Balance.MaxLevel do
		local n = Progression.xpToNext(lvl, Balance.XP)
		truthy(n > prev, "curve not increasing at " .. lvl)
		prev = n
	end
end)

test("addXP levels up and awards stat points", function()
	local rec = { level = 1, xp = 0, statPoints = 0 }
	local need = Progression.xpToNext(1, Balance.XP) + Progression.xpToNext(2, Balance.XP)
	local gained = Progression.addXP(rec, need + 5, Balance)
	eq(gained, 2, "levels")
	eq(rec.level, 3)
	eq(rec.xp, 5)
	eq(rec.statPoints, 2 * Balance.StatPointsPerLevel)
end)

test("addXP stops at max level and rejects bad input", function()
	local rec = { level = Balance.MaxLevel - 1, xp = 0, statPoints = 0 }
	Progression.addXP(rec, 1e15, Balance)
	eq(rec.level, Balance.MaxLevel)
	eq(rec.xp, 0)
	eq(Progression.addXP(rec, 0 / 0, Balance), 0, "nan")
	eq(Progression.addXP(rec, -100, Balance), 0, "negative")
	eq(Progression.addXP({ level = 1, xp = 0, statPoints = 0 }, math.huge, Balance), 0, "inf")
end)

test("stat allocation validation", function()
	local rec = { statPoints = 5, stats = { Strength = 0, Defense = 0, Energy = 0, Fruit = 0 } }
	truthy(Progression.allocate(rec, "Strength", 3, Balance))
	eq(rec.stats.Strength, 3)
	eq(rec.statPoints, 2)
	eq((Progression.allocate(rec, "Strength", 3, Balance)), false, "over budget")
	eq((Progression.allocate(rec, "Luck", 1, Balance)), false, "unknown stat")
	eq((Progression.allocate(rec, "Defense", 1.5, Balance)), false, "fractional")
	eq((Progression.allocate(rec, "Defense", 0 / 0, Balance)), false, "nan")
	eq((Progression.allocate(rec, "Defense", -1, Balance)), false, "negative")
	local capped = { statPoints = 10, stats = { Strength = Balance.StatCap, Defense = 0, Energy = 0, Fruit = 0 } }
	eq((Progression.allocate(capped, "Strength", 1, Balance)), false, "cap")
end)

test("mastery unlocks skills in order", function()
	local m = Balance.Mastery
	truthy(Progression.skillUnlocked(1, "Z", m))
	truthy(not Progression.skillUnlocked(9, "X", m))
	truthy(Progression.skillUnlocked(10, "X", m))
	truthy(not Progression.skillUnlocked(100, "Q", m))
	local e = { level = 1, xp = 0 }
	Progression.addMastery(e, 1e12, m)
	eq(e.level, m.MaxLevel)
end)

test("npc rewards punish farming low-level npcs", function()
	local xp1 = Progression.npcRewards(50, 50, false, Balance)
	local xp2 = Progression.npcRewards(50, 120, false, Balance)
	truthy(xp2 < xp1)
	local bossXp = Progression.npcRewards(50, 50, true, Balance)
	truthy(bossXp > xp1)
end)

------------------------------------------------------------------ Damage
local function hit(over: { [string]: any }?)
	local i = {
		base = 100, scaling = "Physical", attackerLevel = 1, strength = 0, fruitPower = 0, mastery = 0,
		attackerIronWill = 0, unbound = false, defense = 0, defenderIronWill = 0, blocking = false, pvp = false,
	}
	for k, v in over or {} do
		i[k] = v
	end
	return DamageCalc.compute(i :: any, Balance, Willpower)
end

test("base damage with no modifiers", function()
	eq(hit().damage, 100)
end)

test("strength boosts physical but not fruit damage", function()
	truthy(hit({ strength = 100 }).damage > 100)
	eq(hit({ strength = 100, scaling = "Fruit" }).damage, 100)
	truthy(hit({ fruitPower = 100, scaling = "Fruit" }).damage > 100)
end)

test("defense has diminishing returns and a cap", function()
	local a = hit({ defense = 100 }).damage
	local b = hit({ defense = 200 }).damage
	local huge = hit({ defense = 1e9 }).damage
	truthy(a > b)
	eq(huge, math.floor(100 * (1 - Balance.Damage.MaxReduction) + 0.5))
end)

test("block, pvp and iron will modifiers", function()
	eq(hit({ blocking = true }).damage, 25)
	eq(hit({ pvp = true }).damage, math.floor(100 * Balance.Damage.PvPMultiplier + 0.5))
	truthy(hit({ attackerIronWill = 10 }).damage > 100)
	truthy(hit({ defenderIronWill = 10 }).damage < 100)
	truthy(hit({ unbound = true }).damage > 100, "unbound bonus")
	eq(hit({ unbound = true, scaling = "Fruit" }).damage, 100, "unbound only physical")
end)

test("true damage ignores level, stats, defense and block", function()
	eq(hit({ scaling = "True", attackerLevel = 300, strength = 500, defense = 500, blocking = true }).damage, 100)
	eq(hit({ scaling = "True", pvp = true }).damage, math.floor(100 * Balance.Damage.PvPMultiplier + 0.5))
end)

test("damage never below minimum and never NaN", function()
	eq(hit({ base = 0 }).damage, Balance.Damage.MinDamage)
	eq(hit({ base = -50 }).damage, Balance.Damage.MinDamage)
	local d = hit({ base = 1e6, strength = 600, attackerLevel = 300 }).damage
	truthy(d == d and d < math.huge)
end)

test("elemental phasing rules", function()
	truthy(DamageCalc.shouldPhase(true, "Physical", 0, 0.35, 0.1))
	truthy(not DamageCalc.shouldPhase(true, "Physical", 0, 0.35, 0.5), "roll above chance")
	truthy(not DamageCalc.shouldPhase(true, "Physical", 5, 0.35, 0.0), "iron will always connects")
	truthy(not DamageCalc.shouldPhase(true, "Fruit", 0, 0.35, 0.0), "fruit hits connect")
	truthy(not DamageCalc.shouldPhase(false, "Physical", 0, 0.35, 0.0), "non-elemental")
end)

test("frontal block check", function()
	local p = { X = 0, Y = 0, Z = 0 }
	local look = { X = 0, Y = 0, Z = -1 }
	truthy(DamageCalc.isFrontal(p, look, { X = 0, Y = 0, Z = -5 }, 0.1))
	truthy(not DamageCalc.isFrontal(p, look, { X = 0, Y = 0, Z = 5 }, 0.1))
end)

test("a fruitless fighter can match a fruit user of equal level and stats", function()
	-- Same build investment: one puts points in Strength, the other in Fruit.
	local phys = hit({ base = Moves.Swordsman_V.damage, strength = 200, attackerLevel = 150, unbound = true, mastery = 60 }).damage
	local fruit = hit({ base = Moves.Cinder_V.damage, scaling = "Fruit", fruitPower = 200, attackerLevel = 150, mastery = 60 }).damage
	-- Compare damage per second of cooldown for the ultimate skills.
	local physDps = phys / Moves.Swordsman_V.cooldown
	-- Rain skills scatter blasts over an area; assume half of them land on a single target.
	local fruitDps = fruit * (Moves.Cinder_V.hitbox.count or 1) * 0.5 / Moves.Cinder_V.cooldown
	truthy(physDps > fruitDps * 0.8, ("physical ult too weak: %.1f vs %.1f"):format(physDps, fruitDps))
	truthy(fruitDps > physDps * 0.6, ("fruit ult too weak: %.1f vs %.1f"):format(fruitDps, physDps))
end)

------------------------------------------------------------------ Bounty
test("npc bounty rewards", function()
	eq(BountyMath.npcReward(10, "Pirate", false, nil, 10, BountyCfg), 250_000)
	eq(BountyMath.npcReward(10, "Navy", false, nil, 10, BountyCfg), 312_500)
	eq(BountyMath.npcReward(10, "Pirate", false, nil, 100, BountyCfg), 25_000, "low-level penalty")
	eq(BountyMath.npcReward(300, "Navy", true, 1_200_000_000, 300, BountyCfg), 1_200_000_000)
end)

test("pvp transfer with anti-farm", function()
	local now = 10_000
	local g1, l1, h1 = BountyMath.pvpTransfer(5e6, 100e6, 100, 100, nil, now, BountyCfg)
	eq(g1, 8_000_000)
	eq(l1, 4_000_000)
	eq(#h1, 1)
	local g2, _, h2 = BountyMath.pvpTransfer(5e6, 100e6, 100, 100, h1, now + 10, BountyCfg)
	eq(g2, 4_000_000, "second kill halved")
	local g3, l3, h3 = BountyMath.pvpTransfer(5e6, 100e6, 100, 100, h2, now + 20, BountyCfg)
	eq(g3, 0, "third kill gives nothing")
	eq(l3, 0, "victim loses nothing when farmed")
	local g4 = BountyMath.pvpTransfer(5e6, 100e6, 100, 100, h3, now + 20 + BountyCfg.PvP.FarmWindow + 1, BountyCfg)
	eq(g4, 8_000_000, "window expired")
end)

test("pvp transfer respects level gap, caps and floor", function()
	local g = BountyMath.pvpTransfer(5e6, 100e6, 200, 50, nil, 0, BountyCfg)
	eq(g, 0, "victim far below killer")
	local big = BountyMath.pvpTransfer(5e6, 50e9, 300, 300, nil, 0, BountyCfg)
	eq(big, BountyCfg.PvP.MaxGain)
	local _, loss = BountyMath.pvpTransfer(5e6, BountyCfg.Starting, 10, 10, nil, 0, BountyCfg)
	eq(loss, 0, "victim at starting bounty loses nothing")
	local nearMax = BountyMath.pvpTransfer(BountyCfg.Max - 10, 100e6, 10, 10, nil, 0, BountyCfg)
	eq(nearMax, 10, "never above max")
end)

test("bounty clamp and hunter tiers", function()
	eq(BountyMath.clamp(0, BountyCfg), BountyCfg.Starting)
	eq(BountyMath.clamp(1e15, BountyCfg), BountyCfg.Max)
	eq(BountyMath.clamp(0 / 0, BountyCfg), BountyCfg.Starting)
	eq((BountyMath.hunterTier(10e6, BountyCfg.HunterTiers)), nil)
	eq((BountyMath.hunterTier(250e6, BountyCfg.HunterTiers)), 2)
	eq((BountyMath.hunterTier(20e9, BountyCfg.HunterTiers)), #BountyCfg.HunterTiers)
end)

test("trimLog bounds the per-victim log", function()
	local log = {}
	for i = 1, 100 do
		log[tostring(i)] = { 1000 }
	end
	local trimmed = BountyMath.trimLog(log, 1001, BountyCfg)
	local n = 0
	for _ in trimmed do
		n += 1
	end
	eq(n, BountyCfg.PvP.MaxTrackedVictims)
	local expired = BountyMath.trimLog(log, 1000 + BountyCfg.PvP.FarmWindow + 5, BountyCfg)
	eq(next(expired), nil)
end)

test("crew battle gain", function()
	eq(BountyMath.crewBattleGain(1e9, 2, BountyCfg), math.floor(1e9 * 0.05 / 2 + BountyCfg.CrewBattle.FlatPrize))
	eq(BountyMath.crewBattleGain(1e9, 0, BountyCfg), 0)
end)

------------------------------------------------------------------ Rolls
test("roll spends free rolls first and respects pity", function()
	local cfg = Willpower.Roll
	local st = { free = 3, paid = 100, failStreak = 0, total = 0 }
	for i = 1, cfg.PityAt - 1 do
		local ok, success = RollLogic.roll(st, false, 0.99, cfg)
		truthy(ok)
		truthy(not success, "unexpected success at " .. i)
	end
	eq(st.free, 0)
	eq(st.paid, 100 - (cfg.PityAt - 1 - 3))
	truthy(RollLogic.odds(st, cfg).nextGuaranteed)
	local ok, success = RollLogic.roll(st, false, 0.99, cfg)
	truthy(ok and success, "pity roll must succeed")
	eq(st.failStreak, 0)
end)

test("roll refuses when unlocked, empty or bad random", function()
	local cfg = Willpower.Roll
	eq((RollLogic.roll({ free = 1, paid = 0, failStreak = 0, total = 0 }, true, 0.0, cfg)), false)
	eq((RollLogic.roll({ free = 0, paid = 0, failStreak = 0, total = 0 }, false, 0.0, cfg)), false)
	eq((RollLogic.roll({ free = 1, paid = 0, failStreak = 0, total = 0 }, false, 0 / 0, cfg)), false)
	eq((RollLogic.roll({ free = 1, paid = 0, failStreak = 0, total = 0 }, false, 1.0, cfg)), false)
	local st = { free = 1, paid = 0, failStreak = 0, total = 0 }
	local _, success = RollLogic.roll(st, false, cfg.BaseChance - 0.001, cfg)
	truthy(success)
end)

test("observed success rate matches the shown odds", function()
	local cfg = { BaseChance = 0.04, PityAt = 1e9 }
	math.randomseed(12345)
	local function rnd()
		return math.random()
	end
	local wins = 0
	local st = { free = 0, paid = 200000, failStreak = 0, total = 0 }
	for _ = 1, 200000 do
		local _, s = RollLogic.roll(st, false, rnd(), cfg)
		if s then
			wins += 1
		end
	end
	local rate = wins / 200000
	truthy(math.abs(rate - 0.04) < 0.003, "rate " .. rate)
end)

------------------------------------------------------------------ Data
test("default profile is valid and reconcile is idempotent", function()
	local d = DataSchema.default(defaults)
	eq(d.level, 1)
	eq(d.bounty, BountyCfg.Starting)
	eq(d.rolls.free, Willpower.Roll.FreeRolls)
	local r = DataSchema.reconcile(d, defaults, Balance)
	eq(r.money, Balance.StartingMoney)
	eq(r.ships.owned.Rowboat, true)
end)

test("reconcile repairs corrupt and missing data", function()
	local bad = {
		level = 0 / 0, money = -500, bounty = "lots", stats = { Strength = 9999, Defense = -3 },
		ships = "broken", mastery = { Swordsman = 5 }, style = "Wizard", receipts = nil,
		rolls = { free = -2, paid = 1.7, failStreak = 0 / 0 },
	}
	local r = DataSchema.reconcile(bad, defaults, Balance)
	eq(r.level, 1)
	eq(r.money, 0)
	eq(r.bounty, BountyCfg.Starting)
	eq(r.stats.Strength, 0, "points over budget are refunded")
	eq(r.stats.Defense, 0)
	eq(r.statPoints, 0)
	eq(type(r.ships), "table")
	eq(r.ships.owned.Rowboat, true)
	eq(type(r.mastery.Swordsman), "table")
	eq(r.style, "Swordsman")
	eq(r.rolls.free, 0)
	eq(r.rolls.paid, 1)
	eq(r.rolls.failStreak, 0)
	eq(type(r.receipts), "table")
end)

test("reconcile keeps valid progress and unknown owned items", function()
	local d = DataSchema.default(defaults)
	d.level = 50
	d.stats.Strength = 100
	d.money = 123456
	d.cosmetics.owned["Hull:Gilded"] = true
	local r = DataSchema.reconcile(d, defaults, Balance)
	eq(r.level, 50)
	eq(r.stats.Strength, 100)
	eq(r.statPoints, 49 * 3 - 100)
	eq(r.money, 123456)
	eq(r.cosmetics.owned["Hull:Gilded"], true)
end)

test("receipt list is bounded", function()
	local d = DataSchema.default(defaults)
	for i = 1, DataSchema.MaxReceipts + 50 do
		DataSchema.addReceipt(d, "r" .. i)
	end
	eq(#d.receipts, DataSchema.MaxReceipts)
	truthy(DataSchema.hasReceipt(d, "r" .. (DataSchema.MaxReceipts + 50)))
	truthy(not DataSchema.hasReceipt(d, "r1"))
	eq(DataSchema.clientView(d).receipts, nil)
end)

------------------------------------------------------------------ Purchases
local function receiptDeps(profile, saveResults: { boolean })
	local grants = 0
	local saveCalls = 0
	local deps = {
		profile = profile,
		pending = {},
		hasReceipt = DataSchema.hasReceipt,
		addReceipt = DataSchema.addReceipt,
		lookup = function(id)
			return id == 42 and { kind = "Roll", amount = 1 } or nil
		end,
		grant = function(p, product)
			grants += 1
			p.rolls.paid += product.amount
			return true
		end,
		save = function()
			saveCalls += 1
			local r = saveResults[saveCalls]
			if r == nil then
				return true
			end
			return r
		end,
	}
	return deps, function()
		return grants, saveCalls
	end
end

test("receipt granted exactly once", function()
	local p = DataSchema.default(defaults)
	local deps, stats = receiptDeps(p, {})
	eq(ReceiptLogic.process({ PurchaseId = "A", ProductId = 42 }, deps), "PurchaseGranted")
	eq(ReceiptLogic.process({ PurchaseId = "A", ProductId = 42 }, deps), "PurchaseGranted")
	local grants = stats()
	eq(grants, 1)
	eq(p.rolls.paid, 1)
end)

test("receipt with failed save is retried without double grant", function()
	local p = DataSchema.default(defaults)
	local deps, stats = receiptDeps(p, { false, false, true })
	eq(ReceiptLogic.process({ PurchaseId = "B", ProductId = 42 }, deps), "NotProcessedYet")
	eq(ReceiptLogic.process({ PurchaseId = "B", ProductId = 42 }, deps), "NotProcessedYet")
	eq(ReceiptLogic.process({ PurchaseId = "B", ProductId = 42 }, deps), "PurchaseGranted")
	eq(ReceiptLogic.process({ PurchaseId = "B", ProductId = 42 }, deps), "PurchaseGranted")
	local grants, saves = stats()
	eq(grants, 1)
	eq(saves, 3)
	eq(p.rolls.paid, 1)
end)

test("receipt is not lost when the player is missing or product unknown", function()
	local deps = receiptDeps(nil, {})
	eq(ReceiptLogic.process({ PurchaseId = "C", ProductId = 42 }, deps), "NotProcessedYet")
	local p = DataSchema.default(defaults)
	local deps2, stats = receiptDeps(p, {})
	eq(ReceiptLogic.process({ PurchaseId = "D", ProductId = 999 }, deps2), "NotProcessedYet")
	eq((stats()), 0)
	truthy(not DataSchema.hasReceipt(p, "D"))
end)

test("receipt survives a server switch (saved receipt in fresh session)", function()
	local saved = DataSchema.default(defaults)
	local deps = receiptDeps(saved, {})
	ReceiptLogic.process({ PurchaseId = "E", ProductId = 42 }, deps)
	-- New server loads the saved copy; pending table is empty there.
	local copy = DataSchema.reconcile(saved, defaults, Balance)
	local deps2, stats = receiptDeps(copy, {})
	eq(ReceiptLogic.process({ PurchaseId = "E", ProductId = 42 }, deps2), "PurchaseGranted")
	eq((stats()), 0)
	eq(copy.rolls.paid, 1)
end)

------------------------------------------------------------------ Session lock
test("session lock states", function()
	eq(SessionLock.evaluate(nil, 100, "A", 600), "free")
	eq(SessionLock.evaluate({ jobId = "A", time = 50 }, 100, "A", 600), "ours")
	eq(SessionLock.evaluate({ jobId = "B", time = 50 }, 100, "A", 600), "locked")
	eq(SessionLock.evaluate({ jobId = "B", time = 50 }, 1000, "A", 600), "stale")
	eq(SessionLock.evaluate({ jobId = 5 }, 1000, "A", 600), "free")
	truthy(not SessionLock.canTake("locked"))
	truthy(SessionLock.canTake("stale"))
end)

------------------------------------------------------------------ Rate limiter
test("rate limiter allows bursts then throttles and refills", function()
	local t = 0
	local rl = RateLimiter.new(2, 3, function()
		return t
	end)
	truthy(rl:allow("p"))
	truthy(rl:allow("p"))
	truthy(rl:allow("p"))
	truthy(not rl:allow("p"), "burst exhausted")
	truthy(rl:allow("q"), "separate key")
	t = 0.5
	truthy(rl:allow("p"), "refilled one token")
	truthy(not rl:allow("p"))
	rl:remove("p")
	truthy(rl:allow("p"))
end)

------------------------------------------------------------------ Format
test("number formatting", function()
	eq(Format.commas(3000000), "3,000,000")
	eq(Format.commas(999), "999")
	eq(Format.commas(1234567890123), "1,234,567,890,123")
	eq(Format.short(3_000_000), "3M")
	eq(Format.short(1_250_000_000), "1.25B")
	eq(Format.short(12_345_678), "12.3M")
	eq(Format.short(999), "999")
	eq(Format.short(450_000_000_000), "450B")
	eq(Format.time(125), "2:05")
	eq(Format.percent(0.04), "4.0%")
end)

------------------------------------------------------------------ Crews
local roles = CrewsCfg.Roles
local function crew()
	return {
		id = "c", name = "Test", flag = { primary = 1, secondary = 2 }, wins = 0, losses = 0, created = 0,
		members = {
			["1"] = { role = roles.Captain, name = "cap", joined = 1, bounty = 10 },
			["2"] = { role = roles.FirstMate, name = "mate", joined = 2, bounty = 20 },
			["3"] = { role = roles.Member, name = "m3", joined = 3, bounty = 30 },
			["4"] = { role = roles.Member, name = "m4", joined = 4, bounty = 40 },
		},
	}
end

test("crew names", function()
	truthy(CrewLogic.validateName("Salt Wolves", CrewsCfg))
	eq((CrewLogic.validateName("ab", CrewsCfg)), false)
	eq((CrewLogic.validateName("Bad<Name>", CrewsCfg)), false)
	eq((CrewLogic.validateName(string.rep("a", 30), CrewsCfg)), false)
	eq((CrewLogic.validateName(nil, CrewsCfg)), false)
end)

test("crew permissions", function()
	local c = crew()
	truthy(CrewLogic.can(c, "2", "invite", nil, roles))
	truthy(not CrewLogic.can(c, "3", "invite", nil, roles))
	truthy(CrewLogic.can(c, "2", "kick", "3", roles))
	truthy(not CrewLogic.can(c, "2", "kick", "1", roles), "mate cannot kick captain")
	truthy(not CrewLogic.can(c, "3", "kick", "4", roles))
	truthy(CrewLogic.can(c, "1", "promote", "3", roles))
	truthy(not CrewLogic.can(c, "2", "promote", "3", roles))
	truthy(not CrewLogic.can(c, "9", "invite", nil, roles), "non-member")
end)

test("captain succession and disband", function()
	local c = crew()
	eq(CrewLogic.removeMember(c, "1", roles), "removed")
	eq(c.members["2"].role, roles.Captain, "first mate takes over")
	eq(CrewLogic.totalBounty(c), 90)
	CrewLogic.removeMember(c, "2", roles)
	eq(c.members["3"].role, roles.Captain, "longest-serving member takes over")
	CrewLogic.removeMember(c, "3", roles)
	eq(CrewLogic.removeMember(c, "4", roles), "disbanded")
	eq(CrewLogic.removeMember(c, "4", roles), "notMember")
end)

------------------------------------------------------------------ Spawning
test("fair spawn rules", function()
	local zones = { { center = { X = 0, Y = 0, Z = 0 }, radius = 100 } }
	local players = { { X = 300, Y = 0, Z = 0 } }
	truthy(not SpawnRules.isAllowed({ X = 50, Y = 0, Z = 0 }, players, zones, 40), "inside safe zone")
	truthy(not SpawnRules.isAllowed({ X = 320, Y = 0, Z = 0 }, players, zones, 40), "on top of player")
	truthy(SpawnRules.isAllowed({ X = 400, Y = 0, Z = 0 }, players, zones, 40))
	local cands = { { X = 50, Y = 0, Z = 0 }, { X = 310, Y = 0, Z = 0 }, { X = 500, Y = 0, Z = 0 } }
	eq(SpawnRules.pick(cands, players, zones, 40, 1), cands[3])
	eq(SpawnRules.pick({ cands[1] }, players, zones, 40, 1), nil)
end)

------------------------------------------------------------------ Config integrity
test("every move is well-formed", function()
	local shapes = { Box = true, Sphere = true, Self = true, Projectile = true, Line = true, Dash = true, Ground = true, Rain = true, Buff = true }
	for id, m in Moves do
		truthy(shapes[m.hitbox.shape], id .. " bad shape")
		truthy(m.cooldown > 0, id .. " cooldown")
		truthy(m.damage >= 0, id .. " damage")
		truthy(type(m.fx.kind) == "string" and #m.fx.color == 3, id .. " fx")
		truthy(Assets.Sounds[m.sound] ~= nil, id .. " sound slot " .. tostring(m.sound))
		truthy(Poses.Moves[id] ~= nil or m.owner == "NPC", id .. " has no animation")
	end
end)

test("every style and fruit has exactly Z X C V", function()
	local owners = table.clone(Styles.Order)
	for _, f in Styles.FruitOrder do
		table.insert(owners, f)
		truthy(Styles.Fruits[f], f)
	end
	truthy(#Styles.FruitOrder >= 8, "at least 8 fruits")
	for _, o in owners do
		for _, slot in { "Z", "X", "C", "V" } do
			local m = Moves[o .. "_" .. slot]
			truthy(m and m.owner == o and m.slot == slot, o .. "_" .. slot)
		end
	end
end)

test("npc, quest, world and hunter references resolve", function()
	for id, n in NPCs.Types do
		for _, mv in n.moves do
			truthy(Moves[mv], id .. " unknown move " .. mv)
		end
	end
	for _, key in World.IslandOrder do
		local isl = World.Islands[key]
		for _, c in isl.camps do
			truthy(NPCs.Types[c.npc], key .. " camp " .. c.npc)
		end
		truthy(NPCs.Types[isl.boss.npc], key .. " boss")
		truthy(Quests.Givers[key], key .. " quest giver")
	end
	for _, q in Quests.List do
		truthy(World.Islands[q.island], q.id)
		if q.target then
			truthy(NPCs.Types[q.target], q.id .. " target")
		end
	end
	for _, t in BountyCfg.HunterTiers do
		for _, n in t.squad do
			truthy(NPCs.Types[n], "hunter " .. n)
		end
	end
	truthy(Ships.Classes[CrewsCfg.Battle.ShipClass], "battle ship class")
end)

test("every robux product points at a real item and vice versa", function()
	for key, p in Products.Items do
		if p.kind == "Cosmetic" then
			local found = false
			for _, it in Cosmetics.Items[p.category] do
				if it.id == p.item then
					found = true
					eq(it.product, key, key .. " back-reference")
				end
			end
			truthy(found, key)
		elseif p.kind == "Fruit" then
			truthy(Styles.Fruits[p.item], key)
		elseif p.kind == "Roll" then
			truthy(p.amount and p.amount > 0, key)
		end
		eq(p.id, 0, key .. " ships with a placeholder id")
	end
	for cat, list in Cosmetics.Items do
		for _, it in list do
			if it.product then
				truthy(Products.Items[it.product], cat .. "/" .. it.id .. " product missing")
			end
			truthy(it.free or it.money or it.product, cat .. "/" .. it.id .. " has no price")
		end
	end
	for _, f in Styles.FruitOrder do
		truthy(Products.Items["Fruit_" .. f], "robux product for fruit " .. f)
	end
end)

test("emotes have animations", function()
	for _, e in Cosmetics.Items.Emote do
		truthy(Poses.Emotes[e.id], "emote anim " .. e.id)
	end
end)

print(("\n%d passed, %d failed"):format(passed, failed))
if failed > 0 then
	error("tests failed")
end
