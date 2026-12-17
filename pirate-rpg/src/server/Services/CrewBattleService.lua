--!nonstrict
-- Crew vs crew battles at sea. A captain or first mate challenges another crew in the server;
-- if they accept, both crews get identical Brigantines in the battle ring, each fighter gets a
-- few lives, and they fight with cannons, boarding and deck brawls.
-- Win by sinking the enemy ship or knocking out every enemy life. At the time limit the side with
-- more lives left wins (ship health breaks ties). Winners split part of the losers' crew bounty.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Crews = require(Shared.Config.Crews)
local World = require(Shared.Config.World)
local BountyCfg = require(Shared.Config.Bounty)
local BountyMath = require(Shared.Logic.BountyMath)
local Util = require(Shared.Util)

local CrewBattleService = {}

local Reg: any
local B = Crews.Battle
local nextBattleId = 0

type Side = {
	key: string, -- "A" | "B"
	crewId: string,
	crewName: string,
	lives: { [Player]: number },
	ship: any?,
}

type Battle = {
	id: number,
	sides: { A: Side, B: Side },
	endsAt: number,
	over: boolean,
}

local battles: { [number]: Battle } = {}
local playerBattle: { [Player]: Battle } = {}
local challenges: { [string]: { from: string, fromName: string, expires: number } } = {} -- target crewId -> challenge
local cooldown: { [string]: number } = {}

local function sideOf(b: Battle, p: Player): Side?
	if b.sides.A.lives[p] ~= nil then
		return b.sides.A
	elseif b.sides.B.lives[p] ~= nil then
		return b.sides.B
	end
	return nil
end

local function other(b: Battle, s: Side): Side
	return if s.key == "A" then b.sides.B else b.sides.A
end

local function livesLeft(s: Side): number
	local n = 0
	for p, l in s.lives do
		if p.Parent then
			n += l
		end
	end
	return n
end

local function deckCFrame(ship: any): CFrame?
	if not ship or ship.sinking or not ship.hull.Parent then
		return nil
	end
	local rng = Random.new()
	local x = rng:NextNumber(-ship.cfg.width / 4, ship.cfg.width / 4)
	local z = rng:NextNumber(-ship.cfg.length / 5, ship.cfg.length / 5)
	return ship.hull.CFrame * CFrame.new(x, (ship.cfg.deck + 3) / 2 + 3, z)
end

------------------------------------------------------------------ Rules used by other services
-- nil = no battle involved; true/false = the battle decides.
function CrewBattleService.pvpRule(a: Player, v: Player): boolean?
	local ba, bv = playerBattle[a], playerBattle[v]
	if not ba and not bv then
		return nil
	end
	if ba ~= bv or not ba then
		return false
	end
	local sa, sv = sideOf(ba, a), sideOf(ba, v)
	return sa ~= nil and sv ~= nil and sa ~= sv
end

function CrewBattleService.respawnCFrame(player: Player): CFrame?
	local b = playerBattle[player]
	if not b or b.over then
		return nil
	end
	local s = sideOf(b, player)
	if not s or (s.lives[player] or 0) <= 0 then
		return nil
	end
	return deckCFrame(s.ship)
end

------------------------------------------------------------------ Ending
local function release(p: Player)
	playerBattle[p] = nil
	if p.Parent then
		p:SetAttribute("InBattle", nil)
		p:SetAttribute("BattleSide", nil)
	end
end

local function finish(b: Battle, winner: Side?, reason: string)
	if b.over then
		return
	end
	b.over = true
	battles[b.id] = nil
	local A, Bs = b.sides.A, b.sides.B
	cooldown[A.crewId] = os.clock() + B.Cooldown
	cooldown[Bs.crewId] = os.clock() + B.Cooldown

	if winner then
		local loser = other(b, winner)
		local winners = {}
		for p in winner.lives do
			if p.Parent then
				table.insert(winners, p)
			end
		end
		local gain = BountyMath.crewBattleGain(Reg.CrewService.totalBounty(loser.crewId), #winners, BountyCfg)
		for _, p in winners do
			Reg.ProfileService.addBounty(p, gain, "Crew battle victory")
			Reg.ProfileService.addMoney(p, BountyCfg.CrewBattle.MoneyPrize)
			local d = Reg.ProfileService.get(p)
			if d then
				d.lifetime.battlesWon += 1
			end
			Reg.Remote.fxTo(p, "BattleResult", { won = true, reason = reason, bounty = gain, money = BountyCfg.CrewBattle.MoneyPrize })
		end
		for p in loser.lives do
			if p.Parent then
				Reg.Remote.fxTo(p, "BattleResult", { won = false, reason = reason })
			end
		end
		Reg.CrewService.recordBattle(winner.crewId, true)
		Reg.CrewService.recordBattle(loser.crewId, false)
		Reg.Remote.notifyAll(("Crew \"%s\" defeated \"%s\" in a sea battle! (%s)"):format(winner.crewName, loser.crewName, reason), "boss")
	else
		for _, s in { A, Bs } do
			for p in s.lives do
				if p.Parent then
					Reg.Remote.fxTo(p, "BattleResult", { won = false, draw = true, reason = reason })
				end
			end
		end
		Reg.Remote.notifyAll(("The battle between \"%s\" and \"%s\" ended in a draw."):format(A.crewName, Bs.crewName), "info")
	end

	-- Send everyone home and clear the ring after a short victory lap.
	task.delay(6, function()
		for _, s in { A, Bs } do
			for p in s.lives do
				release(p)
				if p.Parent and p.Character then
					p:LoadCharacter()
				end
			end
			if s.ship and Reg.ShipService.get(s.ship.model) then
				Reg.ShipService.despawn(s.ship)
			end
		end
	end)
end

local function checkEnd(b: Battle)
	if b.over then
		return
	end
	local la, lb = livesLeft(b.sides.A), livesLeft(b.sides.B)
	if la <= 0 and lb <= 0 then
		finish(b, nil, "both crews fell")
	elseif la <= 0 then
		finish(b, b.sides.B, "every enemy defeated")
	elseif lb <= 0 then
		finish(b, b.sides.A, "every enemy defeated")
	end
end

function CrewBattleService.onDeath(player: Player, _killer: Player?)
	local b = playerBattle[player]
	if not b or b.over then
		return
	end
	local s = sideOf(b, player)
	if not s then
		return
	end
	s.lives[player] = math.max(0, (s.lives[player] or 0) - 1)
	player:SetAttribute("Lives", s.lives[player])
	if s.lives[player] <= 0 then
		Reg.Remote.notify(player, "You're out of lives. Your crew fights on!", "warn")
	end
	checkEnd(b)
	if s.lives[player] <= 0 and not b.over then
		-- out of the fight: respawn at home and stop counting as a fighter
		release(player)
	end
end

function CrewBattleService.onShipSunk(ship: any)
	local b = ship.battle
	if not b or b.over then
		return
	end
	local sunk: Side = if b.sides.A.ship == ship then b.sides.A else b.sides.B
	finish(b, other(b, sunk), "sank the enemy ship")
end

------------------------------------------------------------------ Starting
local function startBattle(crewA: string, crewB: string)
	local ca, cb = Reg.CrewService.get(crewA), Reg.CrewService.get(crewB)
	if not ca or not cb then
		return false, "A crew is missing"
	end
	nextBattleId += 1
	local b: Battle = {
		id = nextBattleId,
		sides = {
			A = { key = "A", crewId = crewA, crewName = ca.name, lives = {}, ship = nil },
			B = { key = "B", crewId = crewB, crewName = cb.name, lives = {}, ship = nil },
		},
		endsAt = os.clock() + B.Duration,
		over = false,
	}
	for _, s in { b.sides.A, b.sides.B } do
		local count = 0
		for _, p in Reg.CrewService.onlineMembers(s.crewId) do
			if count < B.MaxPerSide and not playerBattle[p] and p.Character and Util.alive(p.Character) then
				count += 1
				s.lives[p] = B.LivesPerMember
			end
		end
		if count < B.MinMembers then
			return false, "Not enough crew members are ready"
		end
	end
	battles[b.id] = b

	local center = Vector3.new(World.BattleArena.center[1], 0, World.BattleArena.center[2])
	local gap = World.BattleArena.radius * 0.55
	local Palette = Crews.FlagPalette
	for i, s in { b.sides.A, b.sides.B } do
		local dir = if i == 1 then 1 else -1
		local at = center + Vector3.new(0, 0, dir * gap)
		local cf = CFrame.lookAt(at, at + Vector3.new(1, 0, 0) * dir)
		local crew = Reg.CrewService.get(s.crewId)
		local flag = crew and crew.flag or { primary = 1, secondary = 2 }
		local side = s
		s.ship = Reg.ShipService.spawn(B.ShipClass, cf, {
			battle = b,
			side = s.key,
			displayName = s.crewName,
			look = { Hull = if i == 1 then "Oak" else "Ebony", Sails = "Canvas", Figurehead = "None", Flag = "Plain", Wake = "Foam", CannonFX = "Classic" },
			flagColors = { primary = Util.rgb(Palette[flag.primary]), secondary = Util.rgb(Palette[flag.secondary]) },
			allowed = function(p: Player)
				return side.lives[p] ~= nil and (side.lives[p] or 0) > 0
			end,
		})
		for p in s.lives do
			playerBattle[p] = b
			p:SetAttribute("InBattle", true)
			p:SetAttribute("BattleSide", s.key)
			p:SetAttribute("Lives", B.LivesPerMember)
			local own = Reg.ShipService.shipOf(p)
			if own then
				Reg.ShipService.despawn(own)
			end
			local spot = deckCFrame(s.ship)
			if spot and p.Character then
				p.Character:PivotTo(spot)
			end
			Reg.Remote.fxTo(p, "BattleStart", { enemy = other(b, s).crewName, duration = B.Duration, lives = B.LivesPerMember })
		end
	end
	Reg.Remote.notifyAll(("Sea battle! \"%s\" vs \"%s\""):format(ca.name, cb.name), "boss")
	return true, nil
end

function CrewBattleService.Init(reg: any)
	Reg = reg
	local R = reg.Remote

	R.onRequest("ChallengeCrew", function(player, args)
		local crew = Reg.CrewService.crewOf(player)
		local target = args.crewId
		if not crew or type(target) ~= "string" then
			return R.fail("You're not in a crew")
		end
		if (player:GetAttribute("CrewRole") or 0) < Crews.Roles.FirstMate then
			return R.fail("Only the captain and first mates can challenge")
		end
		if target == crew.id then
			return R.fail("You can't challenge your own crew")
		end
		local tc = Reg.CrewService.get(target)
		if not tc or #Reg.CrewService.onlineMembers(target) < B.MinMembers then
			return R.fail("That crew isn't here right now")
		end
		local now = os.clock()
		if (cooldown[crew.id] or 0) > now or (cooldown[target] or 0) > now then
			return R.fail("One of the crews is still recovering from a battle")
		end
		for _, p in Reg.CrewService.onlineMembers(crew.id) do
			if playerBattle[p] then
				return R.fail("Your crew is already in a battle")
			end
		end
		for _, p in Reg.CrewService.onlineMembers(target) do
			if playerBattle[p] then
				return R.fail("They are already in a battle")
			end
		end
		challenges[target] = { from = crew.id, fromName = crew.name, expires = now + B.ChallengeTimeout }
		for _, p in Reg.CrewService.onlineMembers(target) do
			if (p:GetAttribute("CrewRole") or 0) >= Crews.Roles.FirstMate then
				Reg.Remote.fxTo(p, "CrewChallenge", { crewId = crew.id, crewName = crew.name, timeout = B.ChallengeTimeout })
			end
		end
		return { ok = true }
	end)

	R.onRequest("RespondChallenge", function(player, args)
		local crew = Reg.CrewService.crewOf(player)
		if not crew then
			return R.fail("You're not in a crew")
		end
		if (player:GetAttribute("CrewRole") or 0) < Crews.Roles.FirstMate then
			return R.fail("Only the captain and first mates can answer")
		end
		local c = challenges[crew.id]
		if not c or os.clock() > c.expires or c.from ~= args.crewId then
			return R.fail("That challenge has expired")
		end
		challenges[crew.id] = nil
		if not args.accept then
			for _, p in Reg.CrewService.onlineMembers(c.from) do
				Reg.Remote.notify(p, ("\"%s\" declined your challenge."):format(crew.name), "info")
			end
			return { ok = true }
		end
		local ok, err = startBattle(c.from, crew.id)
		if not ok then
			return R.fail(err or "Couldn't start the battle")
		end
		return { ok = true }
	end)
end

function CrewBattleService.Start()
	Players.PlayerRemoving:Connect(function(p)
		local b = playerBattle[p]
		if b then
			local s = sideOf(b, p)
			if s then
				s.lives[p] = nil
			end
			playerBattle[p] = nil
			checkEnd(b)
		end
	end)
	task.spawn(function()
		while true do
			task.wait(1)
			local now = os.clock()
			for _, b in battles do
				if now >= b.endsAt then
					local la, lb = livesLeft(b.sides.A), livesLeft(b.sides.B)
					if la == lb then
						local ha = if b.sides.A.ship then b.sides.A.ship.hp / b.sides.A.ship.maxHp else 0
						local hb = if b.sides.B.ship then b.sides.B.ship.hp / b.sides.B.ship.maxHp else 0
						if math.abs(ha - hb) < 0.01 then
							finish(b, nil, "time ran out")
						else
							finish(b, if ha > hb then b.sides.A else b.sides.B, "time ran out — healthier ship")
						end
					else
						finish(b, if la > lb then b.sides.A else b.sides.B, "time ran out — more fighters left")
					end
				else
					for _, s in { b.sides.A, b.sides.B } do
						for p in s.lives do
							if p.Parent then
								p:SetAttribute("BattleTime", math.ceil(b.endsAt - now))
							end
						end
					end
				end
			end
		end
	end)
end

return CrewBattleService
