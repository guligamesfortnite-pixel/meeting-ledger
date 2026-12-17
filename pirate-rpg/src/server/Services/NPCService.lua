--!nonstrict
-- Enemy NPCs: building rigs, spawning fairly, AI (patrol, chase, attack, block, dodge, skills,
-- boss leaps), rewards on defeat and respawning.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local NPCs = require(Shared.Config.NPCs)
local Moves = require(Shared.Config.Moves)
local Balance = require(Shared.Config.Balance)
local BountyCfg = require(Shared.Config.Bounty)
local Progression = require(Shared.Logic.Progression)
local BountyMath = require(Shared.Logic.BountyMath)
local SpawnRules = require(Shared.Logic.SpawnRules)
local Format = require(Shared.Logic.Format)
local Builders = require(Shared.Builders)
local Util = require(Shared.Util)

local NPCService = {}

local Reg: any
local rng = Random.new()

export type NPC = {
	key: string,
	def: { [string]: any },
	level: number,
	model: Model,
	humanoid: Humanoid,
	root: BasePart,
	home: Vector3,
	camp: any?,
	target: Model?,
	quarry: Player?, -- hunters chase this player
	nextThink: number,
	lastAttack: number,
	combo: number,
	skillReady: { [string]: number },
	lastCombat: number,
	wanderTo: Vector3?,
	blockUntil: number,
	nextLeap: number,
	nextSovereign: number,
	expires: number?,
	dead: boolean,
}

local byModel: { [Model]: NPC } = {}
local folder: Folder
local templates: { [string]: Model } = {}

local function cfg(def: { [string]: any }, field: string): any
	local v = def[field]
	if v == nil then
		return (NPCs.Defaults :: any)[field]
	end
	return v
end

------------------------------------------------------------------ Rigs
local function r6Rig(colors: { [string]: Color3 }): Model
	local m = Instance.new("Model")
	local function part(name: string, size: Vector3, color: Color3): Part
		local p = Util.part({ Name = name, Size = size, Color = color, Anchored = false, CanCollide = name == "HumanoidRootPart" or name == "Torso" })
		p.Parent = m
		return p
	end
	local root = part("HumanoidRootPart", Vector3.new(2, 2, 1), Color3.new())
	root.Transparency = 1
	local torso = part("Torso", Vector3.new(2, 2, 1), colors.torso)
	local headPart = part("Head", Vector3.new(2, 1, 1), colors.skin)
	local mesh = Instance.new("SpecialMesh")
	mesh.MeshType = Enum.MeshType.Head
	mesh.Scale = Vector3.new(1.25, 1.25, 1.25)
	mesh.Parent = headPart
	local face = Instance.new("Decal")
	face.Name = "face"
	face.Texture = "rbxasset://textures/face.png"
	face.Parent = headPart
	local ra = part("Right Arm", Vector3.new(1, 2, 1), colors.arms)
	local la = part("Left Arm", Vector3.new(1, 2, 1), colors.arms)
	local rl = part("Right Leg", Vector3.new(1, 2, 1), colors.legs)
	local ll = part("Left Leg", Vector3.new(1, 2, 1), colors.legs)
	local function motor(name: string, p0: BasePart, p1: BasePart, c0: CFrame, c1: CFrame)
		local mo = Instance.new("Motor6D")
		mo.Name = name
		mo.Part0 = p0
		mo.Part1 = p1
		mo.C0 = c0
		mo.C1 = c1
		mo.Parent = p0
	end
	motor("RootJoint", root, torso, CFrame.new(0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 1, 0), CFrame.new(0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 1, 0))
	motor("Neck", torso, headPart, CFrame.new(0, 1, 0, -1, 0, 0, 0, 0, 1, 0, 1, 0), CFrame.new(0, -0.5, 0, -1, 0, 0, 0, 0, 1, 0, 1, 0))
	motor("Right Shoulder", torso, ra, CFrame.new(1, 0.5, 0, 0, 0, 1, 0, 1, 0, -1, 0, 0), CFrame.new(-0.5, 0.5, 0, 0, 0, 1, 0, 1, 0, -1, 0, 0))
	motor("Left Shoulder", torso, la, CFrame.new(-1, 0.5, 0, 0, 0, -1, 0, 1, 0, 1, 0, 0), CFrame.new(0.5, 0.5, 0, 0, 0, -1, 0, 1, 0, 1, 0, 0))
	motor("Right Hip", torso, rl, CFrame.new(1, -1, 0, 0, 0, 1, 0, 1, 0, -1, 0, 0), CFrame.new(0.5, 1, 0, 0, 0, 1, 0, 1, 0, -1, 0, 0))
	motor("Left Hip", torso, ll, CFrame.new(-1, -1, 0, 0, 0, -1, 0, 1, 0, 1, 0, 0), CFrame.new(-0.5, 1, 0, 0, 0, -1, 0, 1, 0, 1, 0, 0))
	local hum = Instance.new("Humanoid")
	hum.RigType = Enum.HumanoidRigType.R6
	hum.Parent = m
	local animator = Instance.new("Animator")
	animator.Parent = hum
	m.PrimaryPart = root
	return m
end

-- Builds a humanoid rig with the given colors. Uses a real R15 body when possible.
function NPCService.buildRig(shirt: { number }, pants: { number }, scale: number?): Model
	local skinTones = { { 255, 220, 190 }, { 230, 185, 150 }, { 190, 140, 100 }, { 140, 95, 65 }, { 95, 65, 45 } }
	local skin = Util.rgb(skinTones[rng:NextInteger(1, #skinTones)])
	local torso, legs = Util.rgb(shirt), Util.rgb(pants)
	local ok, model = pcall(function()
		local desc = Instance.new("HumanoidDescription")
		desc.HeadColor = skin
		desc.TorsoColor = torso
		desc.LeftArmColor = torso
		desc.RightArmColor = torso
		desc.LeftLegColor = legs
		desc.RightLegColor = legs
		if scale then
			desc.HeightScale = scale
			desc.WidthScale = scale
			desc.DepthScale = scale
			desc.HeadScale = scale
		end
		return Players:CreateHumanoidModelFromDescription(desc, Enum.HumanoidRigType.R15)
	end)
	if ok and model then
		local anim = model:FindFirstChild("Animate")
		if anim then
			anim:Destroy() -- NPC walking is animated procedurally on clients
		end
		return model
	end
	local rig = r6Rig({ skin = skin, torso = torso, arms = torso, legs = legs })
	if scale and scale ~= 1 then
		rig:ScaleTo(scale)
	end
	return rig
end

local function template(key: string): Model
	local t = templates[key]
	if t then
		return t
	end
	local def = NPCs.Types[key]
	local rig = NPCService.buildRig(def.shirt, def.pants, cfg(def, "scale"))
	rig.Name = def.name
	Builders.hat(rig, def.hat)
	local storage = ServerStorage:FindFirstChild("NPCTemplates")
	if not storage then
		storage = Instance.new("Folder")
		;(storage :: Folder).Name = "NPCTemplates"
		;(storage :: Folder).Parent = ServerStorage
	end
	rig.Parent = storage
	templates[key] = rig
	return rig
end

------------------------------------------------------------------ Spawning
local function playerPositions(): { Vector3 }
	local list = {}
	for _, p in Players:GetPlayers() do
		local r = p.Character and Util.root(p.Character)
		if r then
			table.insert(list, r.Position)
		end
	end
	return list
end

local function maxHealth(def: { [string]: any }, level: number): number
	return math.floor((NPCs.HpBase + NPCs.HpPerLevel * level) * cfg(def, "hpMult"))
end

-- Spawns an NPC of `key` at `pos`. opts: { level, camp, quarry, expires, home, ignoreRules }
function NPCService.spawn(key: string, pos: Vector3, opts: { [string]: any }?): NPC?
	local def = NPCs.Types[key]
	if not def then
		return nil
	end
	local o = opts or {}
	local level = o.level or def.level
	local model = template(key):Clone()
	local hum = Util.humanoid(model) :: Humanoid
	local root = Util.root(model) :: BasePart
	model.Name = def.name
	hum.MaxHealth = maxHealth(def, level)
	hum.Health = hum.MaxHealth
	hum.WalkSpeed = def.speed
	hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	hum.BreakJointsOnDeath = false
	model:SetAttribute("NPC", true)
	model:SetAttribute("NPCType", key)
	model:SetAttribute("Level", level)
	model:SetAttribute("Faction", def.faction)
	model:SetAttribute("Boss", def.boss == true)
	model:SetAttribute("BaseSpeed", def.speed)
	model:SetAttribute("DisplayName", def.name)
	model:PivotTo(CFrame.new(pos + Vector3.new(0, 4, 0)) * CFrame.Angles(0, rng:NextNumber() * math.pi * 2, 0))
	local weapon = def.weapon
	if weapon ~= "Fists" then
		Builders.equipWeapon(model, weapon, nil)
	end
	model.Parent = folder
	pcall(function()
		root:SetNetworkOwner(nil)
	end)

	local npc: NPC = {
		key = key,
		def = def,
		level = level,
		model = model,
		humanoid = hum,
		root = root,
		home = o.home or pos,
		camp = o.camp,
		target = nil,
		quarry = o.quarry,
		nextThink = 0,
		lastAttack = 0,
		combo = 0,
		skillReady = {},
		lastCombat = 0,
		wanderTo = nil,
		blockUntil = 0,
		nextLeap = 0,
		nextSovereign = os.clock() + 8,
		expires = o.expires,
		dead = false,
	}
	byModel[model] = npc
	hum.Died:Connect(function()
		NPCService.onDied(npc)
	end)
	if def.boss and not o.quiet then
		Reg.Remote.notifyAll(("%s (Lv. %d) has appeared!"):format(def.name, level), "boss")
	end
	return npc
end

function NPCService.despawn(npc: NPC)
	npc.dead = true
	byModel[npc.model] = nil
	npc.model:Destroy()
end

function NPCService.get(model: Model?): NPC?
	if not model then
		return nil
	end
	return byModel[model]
end

function NPCService.models(): { Model }
	local list = {}
	for m in byModel do
		table.insert(list, m)
	end
	return list
end

function NPCService.all(): { NPC }
	local list = {}
	for _, n in byModel do
		table.insert(list, n)
	end
	return list
end

-- Finds a fair spawn point around `center`: not in a safe zone, not near players.
function NPCService.fairPoint(center: Vector3, radius: number, minDist: number?): Vector3?
	local candidates = {}
	for _ = 1, 10 do
		local a = rng:NextNumber() * math.pi * 2
		local r = rng:NextNumber() * radius
		local p = center + Vector3.new(math.cos(a) * r, 0, math.sin(a) * r)
		local hit = Reg.CombatService.worldRay(p + Vector3.new(0, 60, 0), Vector3.new(0, -140, 0))
		if hit and hit.Position.Y > Balance.Water.SeaLevel + 0.5 then
			table.insert(candidates, hit.Position)
		end
	end
	return SpawnRules.pick(candidates, playerPositions(), Reg.WorldService.safeZoneList(), minDist or NPCs.MinSpawnDistanceFromPlayers, 1)
end

-- Camps keep their headcount topped up, spawning only at fair positions.
local function campLoop(camp: { [string]: any })
	while true do
		local alive = 0
		for _, n in camp.members do
			if not n.dead then
				alive += 1
			end
		end
		if alive < camp.count and os.clock() >= camp.nextSpawn then
			local pos = NPCService.fairPoint(camp.center, camp.radius)
			if pos then
				local npc = NPCService.spawn(camp.npc, pos, { camp = camp, home = camp.center })
				if npc then
					table.insert(camp.members, npc)
				end
				camp.nextSpawn = os.clock() + 1.5
			else
				camp.nextSpawn = os.clock() + 4 -- players are standing on the spawn area; try later
			end
		end
		for i = #camp.members, 1, -1 do
			if camp.members[i].dead then
				table.remove(camp.members, i)
			end
		end
		task.wait(2)
	end
end

function NPCService.addCamp(npcKey: string, center: Vector3, count: number, radius: number)
	local camp = { npc = npcKey, center = center, count = count, radius = radius, members = {}, nextSpawn = 0 }
	task.spawn(campLoop, camp)
	return camp
end

------------------------------------------------------------------ Rewards
function NPCService.onDied(npc: NPC)
	if npc.dead then
		return
	end
	npc.dead = true
	local _, killer = Reg.StatusService.killer(npc.model)
	if killer and Reg.ProfileService.get(killer) then
		local d = Reg.ProfileService.get(killer)
		local isBoss = npc.def.boss == true
		local xp, money = Progression.npcRewards(npc.level, d.level, isBoss, Balance)
		local kind = if npc.def.kind == "Hunter" then "Hunter" else npc.def.faction
		local bounty = BountyMath.npcReward(npc.level, kind, isBoss, npc.def.bounty, d.level, BountyCfg)
		Reg.ProfileService.addXP(killer, xp)
		Reg.ProfileService.addMoney(killer, money)
		Reg.ProfileService.addBounty(killer, bounty, "Defeated " .. npc.def.name)
		local mode = killer:GetAttribute("Mode")
		local masteryKey = if mode == "Fruit" then d.fruit else mode
		if masteryKey and masteryKey ~= "" then
			Reg.ProfileService.addMastery(killer, masteryKey, Balance.Mastery.XPPerKill)
		end
		d.lifetime.npcKills += 1
		if isBoss then
			d.lifetime.bossKills += 1
			Reg.Remote.notifyAll(("%s defeated %s! Bounty +%s"):format(killer.DisplayName, npc.def.name, Format.short(bounty)), "boss")
		end
		Reg.QuestService.onKill(killer, npc.key, isBoss)
		Reg.Remote.fxTo(killer, "Reward", { xp = xp, money = money })
	end
	Reg.HunterService.onNPCDied(npc)
	task.delay(NPCs.DespawnCorpseTime, function()
		byModel[npc.model] = nil
		npc.model:Destroy()
	end)
end

------------------------------------------------------------------ Reactions
-- Someone started an attack with a windup: nearby NPCs may block or dodge.
function NPCService.onThreat(attacker: Model, windup: number)
	if not Players:GetPlayerFromCharacter(attacker) then
		return
	end
	local ar = Util.root(attacker)
	if not ar then
		return
	end
	for _, npc in byModel do
		if not npc.dead and npc.target == attacker and (npc.root.Position - ar.Position).Magnitude < 22 and not Reg.StatusService.isImpaired(npc.model) then
			local roll = rng:NextNumber()
			if roll < cfg(npc.def, "dodgeChance") then
				task.delay(math.max(0, windup - 0.15), function()
					if npc.dead or Reg.StatusService.isImpaired(npc.model) then
						return
					end
					local side = npc.root.CFrame.RightVector * (if rng:NextNumber() < 0.5 then 1 else -1)
					Reg.StatusService.iframes(npc.model, 0.3)
					Reg.CombatService.applyVelocity(npc.model, side * 70, 0.18)
					Reg.Remote.fx("Dash", { actor = npc.model, dir = side })
				end)
			elseif roll < cfg(npc.def, "dodgeChance") + cfg(npc.def, "blockChance") then
				npc.blockUntil = os.clock() + windup + 0.35
				Reg.StatusService.setBlocking(npc.model, true)
				Reg.Remote.fx("Block", { actor = npc.model, on = true })
			end
		end
	end
end

function NPCService.onDamaged(victim: Model, attacker: Model)
	local npc = byModel[victim]
	if not npc or npc.dead then
		return
	end
	npc.lastCombat = os.clock()
	if Players:GetPlayerFromCharacter(attacker) and (not npc.target or not npc.quarry) then
		npc.target = attacker
	end
	-- Getting hit makes guarded fighters raise their guard for a moment.
	if rng:NextNumber() < cfg(npc.def, "blockChance") * 0.5 then
		npc.blockUntil = os.clock() + 0.8
		task.delay(Balance.Combat.HitStun, function()
			if not npc.dead and os.clock() < npc.blockUntil then
				Reg.StatusService.setBlocking(npc.model, true)
			end
		end)
	end
end

------------------------------------------------------------------ AI
local function validTarget(npc: NPC, m: Model?): boolean
	if not m or not Util.alive(m) then
		return false
	end
	local p = Players:GetPlayerFromCharacter(m)
	if not p then
		return false
	end
	if Reg.CombatService.inSafeZone(m) then
		return false
	end
	if m:GetAttribute("InBattle") then
		return false
	end
	local r = Util.root(m) :: BasePart
	if not npc.quarry and (r.Position - npc.home).Magnitude > cfg(npc.def, "leashRadius") then
		return false
	end
	if r.Position.Y < Balance.Water.SeaLevel - 2 and not npc.quarry then
		return false
	end
	return true
end

local function findTarget(npc: NPC): Model?
	if npc.quarry then
		local c = npc.quarry.Character
		if c and validTarget(npc, c) then
			return c
		end
		return nil
	end
	local best, bestD = nil, cfg(npc.def, "aggroRadius")
	for _, p in Players:GetPlayers() do
		local c = p.Character
		if c and validTarget(npc, c) then
			local d = ((Util.root(c) :: BasePart).Position - npc.root.Position).Magnitude
			if d < bestD then
				best, bestD = c, d
			end
		end
	end
	return best
end

local function face(npc: NPC, pos: Vector3)
	local from = npc.root.Position
	local flat = Vector3.new(pos.X, from.Y, pos.Z)
	if (flat - from).Magnitude > 0.1 then
		npc.root.CFrame = CFrame.lookAt(from, flat)
	end
end

local function trySkill(npc: NPC, targetPos: Vector3, dist: number): boolean
	local now = os.clock()
	for _, id in npc.def.moves do
		local mv = Moves[id]
		if mv and now >= (npc.skillReady[id] or 0) then
			local hb = mv.hitbox
			local reach = hb.range or hb.length or hb.distance or hb.fwd or hb.radius or 10
			if dist <= reach * 0.9 and rng:NextNumber() < cfg(npc.def, "skillChance") then
				npc.skillReady[id] = now + mv.cooldown * 1.4
				face(npc, targetPos)
				local aim = (targetPos - npc.root.Position)
				aim = if aim.Magnitude > 0.1 then aim.Unit else npc.root.CFrame.LookVector
				Reg.MoveService.execute(npc.model, mv, aim, { targetPos = targetPos })
				npc.lastAttack = now
				return true
			end
		end
	end
	return false
end

local function think(npc: NPC, now: number)
	local model = npc.model
	if Reg.StatusService.isImpaired(model) then
		return
	end
	if now >= npc.blockUntil and Reg.StatusService.get(model).blocking then
		Reg.StatusService.setBlocking(model, false)
		Reg.Remote.fx("Block", { actor = model, on = false })
	end
	if not validTarget(npc, npc.target) then
		npc.target = findTarget(npc)
	end
	local hum = npc.humanoid
	local target = npc.target
	if not target then
		-- Patrol near home; heal when out of combat.
		local distHome = (npc.root.Position - npc.home).Magnitude
		if distHome > 30 then
			hum:MoveTo(npc.home)
		elseif not npc.wanderTo or (npc.root.Position - npc.wanderTo).Magnitude < 4 or rng:NextNumber() < 0.02 then
			local a = rng:NextNumber() * math.pi * 2
			npc.wanderTo = npc.home + Vector3.new(math.cos(a) * 18, 0, math.sin(a) * 18)
			hum:MoveTo(npc.wanderTo :: Vector3)
		end
		if now - npc.lastCombat > 6 and hum.Health < hum.MaxHealth then
			hum.Health = math.min(hum.MaxHealth, hum.Health + hum.MaxHealth * 0.05 * NPCs.AIRate * 4)
		end
		return
	end
	npc.lastCombat = now
	local tpos = (Util.root(target) :: BasePart).Position
	local dist = (tpos - npc.root.Position).Magnitude
	local def = npc.def
	if Reg.StatusService.isBusy(model) then
		return
	end

	-- Bosses with Sovereign Will use it when players crowd them.
	if def.sovereign and now >= npc.nextSovereign and dist < 30 then
		npc.nextSovereign = now + 40
		Reg.StatusService.setBusy(model, 1)
		Reg.WillpowerService.sovereignWave(model, npc.level)
		return
	end
	-- Leaping bosses close big gaps.
	if def.leaper and dist > 35 and dist < 170 and now >= npc.nextLeap then
		npc.nextLeap = now + 6
		local flat = Util.flat(tpos - npc.root.Position)
		local horiz = (Vector3.new(tpos.X, 0, tpos.Z) - Vector3.new(npc.root.Position.X, 0, npc.root.Position.Z)).Magnitude
		Reg.StatusService.iframes(model, 0.5)
		Reg.CombatService.applyVelocity(model, flat * math.min(160, horiz / 0.8) + Vector3.new(0, 70, 0), 0.8)
		Reg.Remote.fx("Leap", { actor = model })
		return
	end

	if trySkill(npc, tpos, dist) then
		return
	end

	local ranged = def.ranged == true
	local range = if ranged then cfg(def, "rangedRange") * 0.6 else cfg(def, "attackRange")
	if dist > range then
		hum:MoveTo(tpos)
		return
	end
	if ranged and dist < 12 then
		-- back off to shooting range
		hum:MoveTo(npc.root.Position - Util.flat(tpos - npc.root.Position) * 10)
	else
		hum:MoveTo(npc.root.Position)
	end
	face(npc, tpos)
	local light = NPCs.LightBase + NPCs.LightPerLevel * npc.level
	if ranged then
		if now - npc.lastAttack > 2.2 then
			npc.lastAttack = now
			local rifle = Moves.Navy_Rifle
			local aim = (tpos - npc.root.Position).Unit
			local shot = table.clone(rifle)
			shot.damage = light * 1.4
			Reg.MoveService.execute(model, shot, aim, { targetPos = tpos })
		end
		return
	end
	if now - npc.lastAttack > 0.5 then
		npc.lastAttack = now
		local aim = Util.flat(tpos - npc.root.Position)
		if npc.combo >= 3 and rng:NextNumber() < 0.35 then
			npc.combo = 0
			Reg.CombatService.doHeavy(model, aim, light * 2.4)
		else
			npc.combo = npc.combo % 4 + 1
			Reg.StatusService.setBusy(model, 0.3)
			Reg.CombatService.doLight(model, aim, npc.combo, light * (if npc.combo == 4 then 1.6 else 1))
		end
	end
end

function NPCService.Init(reg: any)
	Reg = reg
	folder = Instance.new("Folder")
	folder.Name = "NPCs"
	folder.Parent = Workspace
end

function NPCService.Start()
	task.spawn(function()
		while true do
			local now = os.clock()
			for _, npc in byModel do
				if not npc.dead then
					if npc.expires and now > npc.expires then
						NPCService.despawn(npc)
					else
						local ok, err = pcall(think, npc, now)
						if not ok then
							warn("[NPC] " .. tostring(err))
						end
					end
				end
			end
			task.wait(NPCs.AIRate)
		end
	end)
end

return NPCService
