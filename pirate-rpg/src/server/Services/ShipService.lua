--!nonstrict
-- Ships: building them from parts, sailing (server-simulated physics), cannons, damage, sinking,
-- respawning, cosmetics, dock repair, Navy warship AI, and the crew-battle ships.
--
-- A ship is one unanchored assembly welded to its Hull part. The server drives it with a
-- LinearVelocity (speed + holding the waterline) and an AlignOrientation (heading, gentle sway),
-- so players standing on deck ride along. Whoever sits at the Helm steers by sending ShipInput.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Ships = require(Shared.Config.Ships)
local Cosmetics = require(Shared.Config.Cosmetics)
local World = require(Shared.Config.World)
local Balance = require(Shared.Config.Balance)
local BountyCfg = require(Shared.Config.Bounty)
local BountyMath = require(Shared.Logic.BountyMath)
local Format = require(Shared.Logic.Format)
local Builders = require(Shared.Builders)
local Util = require(Shared.Util)

local ShipService = {}

local Reg: any
local R = Ships.Rules
local folder: Folder
local nextId = 0

export type Ship = {
	id: number,
	model: Model,
	hull: BasePart,
	helm: Seat,
	classKey: string,
	cfg: { [string]: any },
	owner: Player?,
	npc: boolean,
	level: number,
	battle: any?,
	side: string?,
	allowed: (Player) -> boolean,
	hp: number,
	maxHp: number,
	throttle: number,
	steer: number,
	speed: number,
	yaw: number,
	sinking: boolean,
	reload: { Left: number, Right: number },
	muzzles: { Left: { Vector3 }, Right: { Vector3 } },
	lv: LinearVelocity,
	ao: AlignOrientation,
	waterY: number,
	quarry: Player?,
	expires: number?,
	lastAboard: number,
	cannonColor: { number },
	wake: ParticleEmitter?,
	lastRam: number,
	lastHitBy: Player?,
	aiNext: number,
}

local ships: { [Model]: Ship } = {}
local byOwner: { [Player]: Ship } = {}
local spawnReady: { [Player]: number } = {}
local balls: { { pos: Vector3, vel: Vector3, life: number, ship: Ship, shooter: Player?, attacker: Model? } } = {}

------------------------------------------------------------------ Cosmetic lookup
local function item(category: string, id: string?): { [string]: any }
	local list = Cosmetics.Items[category]
	for _, it in list do
		if it.id == id then
			return it
		end
	end
	return list[1]
end

local function equippedShipLook(player: Player?): { [string]: string }
	local d = player and Reg.ProfileService.get(player)
	local e = d and d.cosmetics.equipped or {}
	return {
		Hull = e.Hull or "Oak",
		Sails = e.Sails or "Canvas",
		Figurehead = e.Figurehead or "None",
		Flag = e.Flag or "Plain",
		Wake = e.Wake or "Foam",
		CannonFX = e.CannonFX or "Classic",
	}
end

local function materialOf(name: string?): Enum.Material
	local ok, m = pcall(function()
		return (Enum.Material :: any)[name or "WoodPlanks"]
	end)
	return if ok and m then m else Enum.Material.WoodPlanks
end

------------------------------------------------------------------ Building
local function tagged(p: BasePart, tag: string): BasePart
	p:SetAttribute("Skin", tag)
	return p
end

-- Applies hull/sail/flag colors and rebuilds the figurehead and flag emblem.
local function applyLook(ship: Ship, look: { [string]: string }, flagOverride: { primary: Color3, secondary: Color3 }?)
	local hull = item("Hull", look.Hull)
	local sails = item("Sails", look.Sails)
	local fig = item("Figurehead", look.Figurehead)
	local flag = item("Flag", look.Flag)
	local wake = item("Wake", look.Wake)
	local cannon = item("CannonFX", look.CannonFX)
	for _, p in ship.model:GetDescendants() do
		if p:IsA("BasePart") then
			local tag = p:GetAttribute("Skin")
			if tag == "Hull" then
				p.Color = Util.rgb(hull.color)
				p.Material = materialOf(hull.material)
			elseif tag == "Trim" then
				p.Color = Util.rgb(hull.trim)
			elseif tag == "Sail" then
				p.Color = Util.rgb(sails.color)
				p.Material = if sails.glow then Enum.Material.Neon else Enum.Material.Fabric
			elseif tag == "Stripe" then
				p.Transparency = if sails.stripe then 0 else 1
				p.Color = Util.rgb(sails.stripe, Color3.new(1, 1, 1))
			elseif tag == "Flag" then
				p.Color = if flagOverride then flagOverride.primary else Util.rgb(flag.color)
			end
		end
	end
	-- Figurehead and emblem are rebuilt.
	for _, name in { "Figurehead", "Emblem" } do
		local old = ship.model:FindFirstChild(name)
		if old then
			old:Destroy()
		end
	end
	local cfg = ship.cfg
	local figModel = Instance.new("Model")
	figModel.Name = "Figurehead"
	figModel.Parent = ship.model
	local bow = ship.hull.CFrame * CFrame.new(0, (cfg.deck + 3) / 2 - 0.5, -cfg.length * 0.61)
	Builders.figurehead(figModel, bow, fig.id, Util.rgb(fig.color, Color3.new(1, 1, 1)), fig.glow)
	local emblemModel = Instance.new("Model")
	emblemModel.Name = "Emblem"
	emblemModel.Parent = ship.model
	local flagPart = ship.model:FindFirstChild("FlagCloth", true) :: BasePart?
	if flagPart then
		local emColor = if flagOverride then flagOverride.secondary else Util.rgb(flag.emblemColor)
		Builders.emblem(emblemModel, flagPart.CFrame, flag.emblem or "Skull", emColor, flagPart.Size.Y / 3.2)
		Builders.emblem(emblemModel, flagPart.CFrame * CFrame.Angles(0, math.pi, 0), flag.emblem or "Skull", emColor, flagPart.Size.Y / 3.2)
	end
	for _, m in { figModel, emblemModel } do
		for _, p in m:GetDescendants() do
			if p:IsA("BasePart") then
				p.Anchored = false
				p.CanCollide = false
				p.Massless = true
				Util.weld(ship.hull, p)
			end
		end
	end
	ship.cannonColor = cannon.color
	ship.model:SetAttribute("CannonColor", Util.rgb(cannon.color))
	if ship.wake then
		ship.wake.Color = ColorSequence.new(Util.rgb(wake.color))
	end
end

-- Builds the ship's parts around `cf` (cf = hull center at the waterline, facing -Z = bow).
local function buildModel(cfg: { [string]: any }, cf: CFrame): (Model, BasePart, Seat, { Left: { Vector3 }, Right: { Vector3 } }, ParticleEmitter)
	local L, W, D = cfg.length, cfg.width, cfg.deck
	local m = Instance.new("Model")
	m.Name = cfg.name
	local depth = 3 -- hull below the waterline
	local bodyLen = L * 0.78
	local function add(props: { [string]: any }): Part
		props.Parent = props.Parent or m
		return Util.part(props)
	end
	local hull = add({
		Name = "Hull",
		Size = Vector3.new(W, D + depth, bodyLen),
		CFrame = cf * CFrame.new(0, (D - depth) / 2, L * 0.06),
		Material = Enum.Material.WoodPlanks,
	})
	tagged(hull, "Hull")
	-- Bow: two wedges meeting at a point
	local bowLen = L * 0.22 + 0.01
	local bowCF = cf * CFrame.new(0, (D - depth) / 2, L * 0.06 - bodyLen / 2 - bowLen / 2)
	for _, s in { -1, 1 } do
		local side = add({
			Name = "Bow",
			Size = Vector3.new(1.2, D + depth, math.sqrt((W / 2) ^ 2 + bowLen ^ 2)),
			CFrame = bowCF * CFrame.new(s * W / 4, 0, 0) * CFrame.Angles(0, s * math.atan2(W / 2, bowLen), 0),
			Material = Enum.Material.WoodPlanks,
		})
		tagged(side, "Hull")
	end
	-- bow deck fill
	local fill = add({
		Name = "BowDeck",
		Size = Vector3.new(W * 0.5, 0.6, bowLen * 0.8),
		CFrame = cf * CFrame.new(0, D - 0.3, L * 0.06 - bodyLen / 2 - bowLen * 0.4),
		Material = Enum.Material.WoodPlanks,
	})
	tagged(fill, "Hull")
	-- Rails and trim
	for _, s in { -1, 1 } do
		tagged(add({ Name = "Rail", Size = Vector3.new(0.6, 1.4, bodyLen), CFrame = cf * CFrame.new(s * (W / 2 - 0.3), D + 0.7, L * 0.06) }), "Trim")
		tagged(add({ Name = "Stripe", Size = Vector3.new(0.2, 0.8, bodyLen + 0.2), CFrame = cf * CFrame.new(s * (W / 2 + 0.05), D - 1.2, L * 0.06) }), "Trim")
	end
	tagged(add({ Name = "Rail", Size = Vector3.new(W, 1.4, 0.6), CFrame = cf * CFrame.new(0, D + 0.7, L * 0.06 + bodyLen / 2 - 0.3) }), "Trim")

	-- Sterncastle (raised deck at the back) on big ships
	local helmZ = L * 0.06 + bodyLen / 2 - math.max(3, L * 0.12)
	local helmY = D
	if cfg.sterncastle then
		local scLen = L * 0.22
		local sc = add({ Name = "Sterncastle", Size = Vector3.new(W - 1, 4, scLen), CFrame = cf * CFrame.new(0, D + 2, L * 0.06 + bodyLen / 2 - scLen / 2), Material = Enum.Material.WoodPlanks })
		tagged(sc, "Hull")
		-- stairs
		local front = L * 0.06 + bodyLen / 2 - scLen
		for i = 0, 3 do
			add({ Name = "Stair", Size = Vector3.new(4, 1, 1.6), CFrame = cf * CFrame.new(0, D + 0.5 + i, front - 0.8 - 1.6 * (3 - i)), Color = Color3.fromRGB(110, 80, 50), Material = Enum.Material.WoodPlanks })
		end
		helmY = D + 4
	end

	-- Masts and sails
	local sailWidth = W * 1.4
	for i = 1, cfg.masts do
		local z = L * 0.06 - bodyLen / 2 + bodyLen * (i / (cfg.masts + 1))
		local h = L * 0.55 + 8
		add({ Name = "Mast", Shape = Enum.PartType.Cylinder, Size = Vector3.new(h, 1.4, 1.4), CFrame = cf * CFrame.new(0, D + h / 2, z) * CFrame.Angles(0, 0, math.pi / 2), Color = Color3.fromRGB(95, 65, 40), Material = Enum.Material.Wood })
		for j, frac in { 0.42, 0.75 } do
			local sh = h * (if j == 1 then 0.3 else 0.22)
			local sw = sailWidth * (if j == 1 then 1 else 0.8)
			local y = D + h * frac
			add({ Name = "Yard", Size = Vector3.new(sw + 1, 0.6, 0.6), CFrame = cf * CFrame.new(0, y + sh / 2, z - 0.8), Color = Color3.fromRGB(95, 65, 40), Material = Enum.Material.Wood })
			tagged(add({ Name = "Sail", Size = Vector3.new(sw, sh, 0.4), CFrame = cf * CFrame.new(0, y, z - 1.2), Material = Enum.Material.Fabric }), "Sail")
			tagged(add({ Name = "SailStripe", Size = Vector3.new(sw * 0.98, sh * 0.2, 0.45), CFrame = cf * CFrame.new(0, y, z - 1.25) }), "Stripe")
		end
		if i == 1 then
			-- flag on the first mast top
			local flag = add({ Name = "FlagCloth", Size = Vector3.new(0.2, 3.2, 5), CFrame = cf * CFrame.new(0, D + h + 1.6, z + 2.6), Material = Enum.Material.Fabric })
			tagged(flag, "Flag")
		end
	end
	if cfg.masts == 0 then
		-- rowboat: oars and a small pole flag
		for _, s in { -1, 1 } do
			add({ Name = "Oar", Size = Vector3.new(7, 0.4, 0.8), CFrame = cf * CFrame.new(s * (W / 2 + 2.5), D - 0.5, 0) * CFrame.Angles(0, 0, s * 0.35), Color = Color3.fromRGB(150, 110, 70), Material = Enum.Material.Wood })
		end
		add({ Name = "Pole", Size = Vector3.new(0.4, 6, 0.4), CFrame = cf * CFrame.new(0, D + 3, L * 0.06 + bodyLen / 2 - 1), Color = Color3.fromRGB(95, 65, 40), Material = Enum.Material.Wood })
		tagged(add({ Name = "FlagCloth", Size = Vector3.new(0.2, 1.8, 2.8), CFrame = cf * CFrame.new(0, D + 5, L * 0.06 + bodyLen / 2 + 0.4), Material = Enum.Material.Fabric }), "Flag")
	end

	-- Cannons
	local muzzles = { Left = {} :: { Vector3 }, Right = {} :: { Vector3 } }
	for i = 1, cfg.cannonsPerSide do
		local z = L * 0.06 - bodyLen / 2 + bodyLen * ((i - 0.5) / cfg.cannonsPerSide) * 0.8 + bodyLen * 0.1
		for _, s in { -1, 1 } do
			local x = s * (W / 2 + 0.8)
			add({ Name = "Cannon", Shape = Enum.PartType.Cylinder, Size = Vector3.new(3.4, 1.4, 1.4), CFrame = cf * CFrame.new(x - s * 0.6, D + 0.9, z), Color = Color3.fromRGB(35, 35, 40), Material = Enum.Material.Metal })
			add({ Name = "Carriage", Size = Vector3.new(2, 1, 2), CFrame = cf * CFrame.new(x - s * 2, D + 0.5, z), Color = Color3.fromRGB(90, 60, 35), Material = Enum.Material.Wood })
			local local3 = Vector3.new(x + s * 1.2, D + 0.9, z)
			table.insert(if s > 0 then muzzles.Right else muzzles.Left, local3)
		end
	end

	-- Helm: wheel + seat
	local seat = Instance.new("Seat")
	seat.Name = "Helm"
	seat.Anchored = true
	seat.Size = Vector3.new(2, 1, 2)
	seat.CFrame = cf * CFrame.new(0, helmY + 0.5, helmZ + 2.5)
	seat.Color = Color3.fromRGB(110, 80, 50)
	seat.Material = Enum.Material.WoodPlanks
	seat.TopSurface = Enum.SurfaceType.Smooth
	seat.Parent = m
	add({ Name = "WheelPost", Size = Vector3.new(0.6, 3, 0.6), CFrame = cf * CFrame.new(0, helmY + 1.5, helmZ), Color = Color3.fromRGB(95, 65, 40), Material = Enum.Material.Wood })
	local wheel = add({ Name = "Wheel", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.4, 3.4, 3.4), CFrame = cf * CFrame.new(0, helmY + 3, helmZ + 0.4) * CFrame.Angles(0, math.pi / 2, 0), Color = Color3.fromRGB(130, 90, 55), Material = Enum.Material.Wood })
	for k = 0, 3 do
		add({ Name = "Spoke", Size = Vector3.new(0.3, 4.4, 0.3), CFrame = wheel.CFrame * CFrame.Angles(k * math.pi / 4, 0, 0), Color = Color3.fromRGB(130, 90, 55), Material = Enum.Material.Wood })
	end
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Take the helm"
	prompt.ObjectText = cfg.name
	prompt.MaxActivationDistance = 8
	prompt.RequiresLineOfSight = false
	prompt.Parent = seat

	-- Wake emitter at the stern
	local wakeAtt = Instance.new("Attachment")
	wakeAtt.Name = "Wake"
	wakeAtt.Position = Vector3.new(0, -(D - depth) / 2 + 0.3, bodyLen / 2)
	wakeAtt.Parent = hull
	local wake = Instance.new("ParticleEmitter")
	wake.Texture = "rbxasset://textures/particles/smoke_main.dds"
	wake.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, W * 0.3), NumberSequenceKeypoint.new(1, W * 0.9) })
	wake.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.3), NumberSequenceKeypoint.new(1, 1) })
	wake.Lifetime = NumberRange.new(1.5, 2.5)
	wake.Speed = NumberRange.new(1, 3)
	wake.SpreadAngle = Vector2.new(40, 10)
	wake.Rate = 0
	wake.EmissionDirection = Enum.NormalId.Back
	wake.Parent = wakeAtt

	-- Weld everything to the hull and make it one physics assembly.
	for _, p in m:GetDescendants() do
		if p:IsA("BasePart") then
			if p ~= hull then
				Util.weld(hull, p)
				p.Massless = true
			end
			p.Anchored = false
		end
	end
	m.PrimaryPart = hull
	return m, hull, seat, muzzles, wake
end

------------------------------------------------------------------ Spawning
local function aboardPlayers(ship: Ship): { Player }
	local list = {}
	for _, p in Players:GetPlayers() do
		local r = Util.root(p.Character)
		if r and Util.alive(p.Character) then
			local lp = ship.hull.CFrame:PointToObjectSpace(r.Position)
			if math.abs(lp.X) < ship.cfg.width / 2 + 3 and math.abs(lp.Z) < ship.cfg.length / 2 + 4 and lp.Y > -4 and lp.Y < 30 then
				table.insert(list, p)
			end
		end
	end
	return list
end
ShipService.aboardPlayers = aboardPlayers

function ShipService.spawn(classKey: string, cf: CFrame, opts: { [string]: any }): Ship?
	local cfg = Ships.Classes[classKey]
	if not cfg then
		return nil
	end
	nextId += 1
	local flat = CFrame.lookAt(Vector3.new(cf.X, 0, cf.Z), Vector3.new(cf.X, 0, cf.Z) + Util.flat(cf.LookVector))
	local model, hull, seat, muzzles, wake = buildModel(cfg, flat)
	local att = Instance.new("Attachment")
	att.Name = "Drive"
	att.Parent = hull
	local lv = Instance.new("LinearVelocity")
	lv.Attachment0 = att
	lv.RelativeTo = Enum.ActuatorRelativeTo.World
	lv.VelocityConstraintMode = Enum.VelocityConstraintMode.Vector
	lv.MaxForce = math.huge
	lv.VectorVelocity = Vector3.zero
	lv.Parent = hull
	local ao = Instance.new("AlignOrientation")
	ao.Mode = Enum.OrientationAlignmentMode.OneAttachment
	ao.Attachment0 = att
	ao.MaxTorque = math.huge
	ao.Responsiveness = 25
	ao.CFrame = flat.Rotation
	ao.Parent = hull

	local _, yaw, _ = flat:ToEulerAnglesYXZ()
	local level = opts.level or 1
	local maxHp = cfg.hp * (opts.hpMult or 1)
	local ship: Ship = {
		id = nextId,
		model = model,
		hull = hull,
		helm = seat,
		classKey = classKey,
		cfg = cfg,
		owner = opts.owner,
		npc = opts.npc == true,
		level = level,
		battle = opts.battle,
		side = opts.side,
		allowed = opts.allowed or function()
			return true
		end,
		hp = maxHp,
		maxHp = maxHp,
		throttle = 0,
		steer = 0,
		speed = 0,
		yaw = yaw,
		sinking = false,
		reload = { Left = 0, Right = 0 },
		muzzles = muzzles,
		lv = lv,
		ao = ao,
		waterY = hull.Position.Y,
		quarry = opts.quarry,
		expires = opts.expires,
		lastAboard = os.clock(),
		cannonColor = { 255, 200, 120 },
		wake = wake,
		lastRam = 0,
		lastHitBy = nil,
		aiNext = 0,
	}
	model:SetAttribute("Ship", true)
	model:SetAttribute("ShipId", ship.id)
	model:SetAttribute("Class", classKey)
	model:SetAttribute("HP", ship.hp)
	model:SetAttribute("MaxHP", ship.maxHp)
	model:SetAttribute("Owner", if opts.owner then opts.owner.UserId else 0)
	model:SetAttribute("OwnerName", opts.displayName or (if opts.owner then opts.owner.DisplayName .. "'s " .. cfg.name else cfg.name))
	model:SetAttribute("NPCShip", ship.npc)
	model:SetAttribute("Side", opts.side or "")
	applyLook(ship, opts.look or equippedShipLook(opts.owner), opts.flagColors)
	model.Parent = folder
	pcall(function()
		hull:SetNetworkOwner(nil)
	end)
	ships[model] = ship

	-- Only allowed sailors may take the helm.
	local prompt = seat:FindFirstChildOfClass("ProximityPrompt")
	if prompt then
		prompt.Triggered:Connect(function(player: Player)
			local hum = Util.humanoid(player.Character)
			if not hum or ship.sinking or seat.Occupant then
				return
			end
			if not ship.allowed(player) then
				Reg.Remote.notify(player, "Only the captain and their crew can steer this ship.", "warn")
				return
			end
			seat:Sit(hum)
		end)
	end
	seat:GetPropertyChangedSignal("Occupant"):Connect(function()
		local occ = seat.Occupant
		if not occ then
			ship.throttle, ship.steer = 0, 0
			return
		end
		local p = Players:GetPlayerFromCharacter(occ.Parent)
		if not p or not ship.allowed(p) then
			task.defer(function()
				local weld = seat:FindFirstChild("SeatWeld")
				if weld then
					weld:Destroy()
				end
				occ.Sit = false
			end)
		end
	end)
	return ship
end

local function despawn(ship: Ship)
	ships[ship.model] = nil
	if ship.owner and byOwner[ship.owner] == ship then
		byOwner[ship.owner] = nil
	end
	ship.model:Destroy()
end
ShipService.despawn = despawn

local function sink(ship: Ship, by: Player?)
	if ship.sinking then
		return
	end
	ship.sinking = true
	ship.hp = 0
	ship.model:SetAttribute("HP", 0)
	ship.model:SetAttribute("Sinking", true)
	local seatWeld = ship.helm:FindFirstChild("SeatWeld")
	if seatWeld then
		seatWeld:Destroy()
	end
	Reg.Remote.fx("ShipSink", { ship = ship.model, pos = ship.hull.Position })
	if ship.owner then
		spawnReady[ship.owner] = os.clock() + R.SinkRespawnCooldown
		Reg.Remote.notify(ship.owner, ("Your %s sank! You can launch another in %ds."):format(ship.cfg.name, R.SinkRespawnCooldown), "warn")
	end
	if by then
		if ship.npc then
			local d = Reg.ProfileService.get(by)
			if d then
				local bounty = BountyMath.npcReward(ship.level, "Hunter", false, nil, d.level, BountyCfg) * 2
				local money = math.floor(ship.level * 2500)
				Reg.ProfileService.addBounty(by, bounty, "Sank a Navy warship")
				Reg.ProfileService.addMoney(by, money)
				Reg.ProfileService.addXP(by, ship.level * 400)
				Reg.Remote.notifyAll(("%s sank a Navy warship!"):format(by.DisplayName), "boss")
			end
			Reg.HunterService.onWarshipSunk(ship)
		elseif ship.owner and ship.owner ~= by then
			Reg.Remote.notify(by, ("You sank %s's %s!"):format(ship.owner.DisplayName, ship.cfg.name), "bounty")
		end
	elseif ship.npc then
		Reg.HunterService.onWarshipSunk(ship)
	end
	if ship.battle then
		Reg.CrewBattleService.onShipSunk(ship)
	end
	task.delay(R.SinkTime, function()
		if ships[ship.model] == ship then
			despawn(ship)
		end
	end)
end

function ShipService.damage(ship: Ship, amount: number, by: Player?)
	if ship.sinking or amount ~= amount or amount <= 0 then
		return
	end
	ship.hp = math.max(0, ship.hp - amount)
	ship.model:SetAttribute("HP", math.floor(ship.hp))
	ship.model:SetAttribute("LastHitAt", os.clock())
	if by then
		ship.lastHitBy = by
	end
	Reg.Remote.fx("ShipHit", { ship = ship.model, damage = math.floor(amount) })
	if ship.hp <= 0 then
		sink(ship, by)
	end
end

function ShipService.shipOf(player: Player): Ship?
	return byOwner[player]
end

-- The ship a part belongs to, if any.
function ShipService.fromPart(inst: Instance): Ship?
	local cur: Instance? = inst
	while cur and cur ~= folder do
		if cur:IsA("Model") and ships[cur :: Model] then
			return ships[cur :: Model]
		end
		cur = cur.Parent
	end
	return nil
end

function ShipService.get(model: Model): Ship?
	return ships[model]
end

function ShipService.all(): { Ship }
	local list = {}
	for _, s in ships do
		table.insert(list, s)
	end
	return list
end

-- The ship this player is standing on (or steering), if any.
function ShipService.aboard(player: Player): Ship?
	local r = Util.root(player.Character)
	if not r then
		return nil
	end
	for _, s in ships do
		local lp = s.hull.CFrame:PointToObjectSpace(r.Position)
		if math.abs(lp.X) < s.cfg.width / 2 + 3 and math.abs(lp.Z) < s.cfg.length / 2 + 4 and lp.Y > -4 and lp.Y < 30 then
			return s
		end
	end
	return nil
end

------------------------------------------------------------------ Who may shoot whom
local function sameCrew(a: Player, b: Player): boolean
	local ca, cb = a:GetAttribute("CrewId"), b:GetAttribute("CrewId")
	return type(ca) == "string" and ca ~= "" and ca == cb
end

function ShipService.canHitShip(shooter: Player?, shooterShip: Ship?, target: Ship): boolean
	if target.sinking or target == shooterShip then
		return false
	end
	if Reg.WorldService.inSafeZone(target.hull.Position) then
		return false
	end
	if not shooter then
		-- Navy guns only target player ships outside battles
		return not target.npc and target.battle == nil
	end
	if target.npc then
		return not shooter:GetAttribute("InBattle")
	end
	if target.battle or (shooterShip and shooterShip.battle) then
		return shooterShip ~= nil and target.battle == shooterShip.battle and target.side ~= shooterShip.side
	end
	if shooter:GetAttribute("InBattle") then
		return false
	end
	local owner = target.owner
	if not owner or owner == shooter or sameCrew(owner, shooter) then
		return false
	end
	if (shooter:GetAttribute("Level") or 1) < Balance.PvP.MinLevel or (owner:GetAttribute("Level") or 1) < Balance.PvP.MinLevel then
		return false
	end
	return true
end

------------------------------------------------------------------ Cannons
local function fire(ship: Ship, side: string, aimDir: Vector3, shooter: Player?)
	local now = os.clock()
	if now < ship.reload[side] or ship.sinking then
		return false
	end
	local muzzles = ship.muzzles[side]
	if #muzzles == 0 then
		return false
	end
	ship.reload[side] = now + R.CannonReload
	local normal = if side == "Right" then ship.hull.CFrame.RightVector else -ship.hull.CFrame.RightVector
	local flat = Util.flat(aimDir)
	-- keep shots within 40 degrees of the broadside
	if flat:Dot(normal) < math.cos(math.rad(40)) then
		local fwd = ship.hull.CFrame.LookVector
		local s = if flat:Dot(fwd) > 0 then 1 else -1
		flat = (normal * math.cos(math.rad(40)) + fwd * s * math.sin(math.rad(40))).Unit
	end
	local pitch = math.clamp(math.asin(math.clamp(aimDir.Unit.Y, -1, 1)) + math.rad(4), math.rad(-5), math.rad(25))
	local dir = (flat * math.cos(pitch) + Vector3.new(0, math.sin(pitch), 0)).Unit
	local shipVel = ship.hull.AssemblyLinearVelocity
	local attacker = if shooter then shooter.Character else ship.model
	local life = R.CannonRange / R.CannonSpeed * 1.8
	for i, lp in muzzles do
		local from = ship.hull.CFrame:PointToWorldSpace(lp - Vector3.new(0, (ship.cfg.deck - 3) / 2, 0) + Vector3.new(0, 0, -0.06 * ship.cfg.length))
		local spread = Vector3.new((i % 2 - 0.5) * 0.02, 0, 0)
		local vel = (dir + spread).Unit * R.CannonSpeed + Vector3.new(shipVel.X, 0, shipVel.Z)
		table.insert(balls, { pos = from, vel = vel, life = life, ship = ship, shooter = shooter, attacker = attacker })
		Reg.Remote.fx("Cannon", { from = from, vel = vel, g = R.CannonGravity, life = life, color = ship.cannonColor, ship = ship.model })
	end
	return true
end
ShipService.fire = fire

local function explode(ball: { [string]: any }, at: Vector3, hitShip: Ship?)
	local shooter: Player? = ball.shooter
	if hitShip and ShipService.canHitShip(shooter, ball.ship, hitShip) then
		local dmg = R.CannonShipDamage * (if ball.ship.npc then 1 + ball.ship.level / 400 else 1)
		ShipService.damage(hitShip, dmg, shooter)
	end
	local attacker: Model? = ball.attacker
	if attacker and attacker.Parent then
		local level = if shooter then (shooter:GetAttribute("Level") or 1) else ball.ship.level
		local victims = Reg.CombatService.targetsInSphere(at, R.CannonBlastRadius, attacker)
		for _, v in victims do
			Reg.CombatService.applyHit(attacker, v, {
				base = R.CannonCharacterDamage + R.CannonCharacterDamagePerLevel * level,
				scaling = "True",
				kind = "Cannon",
				knockback = 45,
				stun = 0.4,
				origin = at,
				color = ball.ship.cannonColor,
			})
		end
	end
	Reg.Remote.fx("Boom", { pos = at, color = ball.ship.cannonColor, water = at.Y <= World.SeaLevel + 0.5 })
end

local function shipAtPoint(p: Vector3, exclude: Ship): Ship?
	for _, s in ships do
		if s ~= exclude and not s.sinking then
			local lp = s.hull.CFrame:PointToObjectSpace(p)
			if math.abs(lp.X) < s.cfg.width / 2 + 0.5 and math.abs(lp.Z) < s.cfg.length / 2 and lp.Y < s.cfg.deck + 8 and lp.Y > -6 then
				return s
			end
		end
	end
	return nil
end

local function stepBalls(dt: number)
	for i = #balls, 1, -1 do
		local b = balls[i]
		local a = b.pos
		b.vel -= Vector3.new(0, R.CannonGravity * dt, 0)
		local nb = a + b.vel * dt
		b.life -= dt
		local done = false
		local hitShip = shipAtPoint(nb, b.ship)
		if hitShip then
			explode(b, nb, hitShip)
			done = true
		else
			local chars = Reg.CombatService.targetsAlongSegment(a, nb, 3, b.attacker)
			if #chars > 0 then
				explode(b, nb, nil)
				done = true
			else
				local ray = Reg.CombatService.worldRay(a, nb - a)
				if ray and not (ray.Instance:IsDescendantOf(b.ship.model)) then
					explode(b, ray.Position, ShipService.fromPart(ray.Instance))
					done = true
				elseif nb.Y < World.SeaLevel then
					explode(b, Vector3.new(nb.X, World.SeaLevel, nb.Z), nil)
					done = true
				end
			end
		end
		b.pos = nb
		if done or b.life <= 0 then
			table.remove(balls, i)
		end
	end
end

------------------------------------------------------------------ Sailing
local islandCircles: { { c: Vector3, r: number } } = {}
for _, isl in World.Islands do
	table.insert(islandCircles, { c = Vector3.new(isl.center[1], 0, isl.center[2]), r = isl.radius })
end

local function keepOffLand(ship: Ship, pos: Vector3, vel: Vector3): Vector3
	local margin = ship.cfg.width / 2 + 6
	for _, isl in islandCircles do
		local d = Vector3.new(pos.X - isl.c.X, 0, pos.Z - isl.c.Z)
		local limit = isl.r + margin
		if d.Magnitude < limit then
			local out = if d.Magnitude > 0.01 then d.Unit else Vector3.new(1, 0, 0)
			local inward = vel:Dot(-out)
			if inward > 0 then
				vel += out * inward
			end
			vel += out * (limit - d.Magnitude) * 2
			ship.speed *= 0.95
		end
	end
	local b = World.SeaBounds
	local push = Vector3.zero
	if pos.X < b.minX + 40 then
		push += Vector3.new(30, 0, 0)
	elseif pos.X > b.maxX - 40 then
		push -= Vector3.new(30, 0, 0)
	end
	if pos.Z < b.minZ + 40 then
		push += Vector3.new(0, 0, 30)
	elseif pos.Z > b.maxZ - 40 then
		push -= Vector3.new(0, 0, 30)
	end
	if ship.battle then
		local ac = Vector3.new(World.BattleArena.center[1], 0, World.BattleArena.center[2])
		local d = Vector3.new(pos.X, 0, pos.Z) - ac
		if d.Magnitude > World.BattleArena.radius then
			push -= d.Unit * 25
		end
	end
	return vel + push
end

local function drive(ship: Ship, dt: number, t: number)
	local cfg = ship.cfg
	if ship.sinking then
		ship.lv.VectorVelocity = Vector3.new(0, -2.5, 0) + ship.hull.CFrame.LookVector * ship.speed * 0.3
		ship.speed *= 0.98
		ship.ao.CFrame = CFrame.Angles(0, ship.yaw, 0) * CFrame.Angles(math.rad(-18), 0, math.rad(12))
		return
	end
	local target = if ship.throttle >= 0 then ship.throttle * cfg.speed else ship.throttle * cfg.speed * 0.4
	local accel = cfg.speed * 0.45
	if ship.speed < target then
		ship.speed = math.min(target, ship.speed + accel * dt)
	else
		ship.speed = math.max(target, ship.speed - accel * 1.3 * dt)
	end
	local turnFactor = 0.35 + 0.65 * math.min(1, math.abs(ship.speed) / cfg.speed)
	ship.yaw -= ship.steer * cfg.turn * 0.55 * turnFactor * dt
	local sway = math.sin(t * 0.9 + ship.id) * 0.025
	local pitch = math.sin(t * 0.7 + ship.id * 2) * 0.012
	ship.ao.CFrame = CFrame.Angles(0, ship.yaw, 0) * CFrame.Angles(pitch, 0, sway - ship.steer * 0.04 * turnFactor)
	local pos = ship.hull.Position
	local fwd = Vector3.new(-math.sin(ship.yaw), 0, -math.cos(ship.yaw))
	local vel = fwd * ship.speed
	vel = keepOffLand(ship, pos, vel)
	local bob = math.sin(t * 1.3 + ship.id) * 0.25
	local yErr = (ship.waterY + bob) - pos.Y
	ship.lv.VectorVelocity = Vector3.new(vel.X, yErr * 4, vel.Z)
end

-- Ships that ram each other both take damage.
local function checkRams(now: number)
	local list = ShipService.all()
	for i = 1, #list do
		local a = list[i]
		for j = i + 1, #list do
			local b = list[j]
			if not a.sinking and not b.sinking then
				local d = (a.hull.Position - b.hull.Position) * Vector3.new(1, 0, 1)
				local reach = (math.min(a.cfg.length, b.cfg.length) * 0.5 + math.max(a.cfg.width, b.cfg.width) * 0.5)
				if d.Magnitude < reach and now - a.lastRam > 1.5 and now - b.lastRam > 1.5 then
					local rel = (a.hull.AssemblyLinearVelocity - b.hull.AssemblyLinearVelocity).Magnitude
					if rel > 18 then
						a.lastRam, b.lastRam = now, now
						local dmg = rel * R.CollisionDamagePerSpeed
						local aDriver = a.helm.Occupant and Players:GetPlayerFromCharacter((a.helm.Occupant :: Humanoid).Parent)
						local bDriver = b.helm.Occupant and Players:GetPlayerFromCharacter((b.helm.Occupant :: Humanoid).Parent)
						if ShipService.canHitShip(aDriver, a, b) or (a.npc and ShipService.canHitShip(nil, a, b)) then
							ShipService.damage(b, dmg, aDriver)
						end
						if ShipService.canHitShip(bDriver, b, a) or (b.npc and ShipService.canHitShip(nil, b, a)) then
							ShipService.damage(a, dmg, bDriver)
						end
						a.speed *= 0.3
						b.speed *= 0.3
					end
				end
			end
		end
	end
end

------------------------------------------------------------------ Navy warship AI
local function aiThink(ship: Ship)
	local q = ship.quarry
	local target: Vector3? = nil
	if q and q.Parent then
		local qs = ShipService.aboard(q)
		local r = Util.root(q.Character)
		if qs and not qs.sinking then
			target = qs.hull.Position
		elseif r and r.Position.Y < World.SeaLevel + 3 and not Reg.WorldService.islandAt(r.Position) then
			target = r.Position
		end
	end
	if not target or Reg.WorldService.inSafeZone(target) then
		ship.throttle = 0.4
		ship.steer = 0.3
		return
	end
	local pos = ship.hull.Position
	local to = Vector3.new(target.X - pos.X, 0, target.Z - pos.Z)
	local dist = to.Magnitude
	local dir = if dist > 0.1 then to.Unit else Vector3.new(0, 0, -1)
	local fwd = ship.hull.CFrame.LookVector
	local right = ship.hull.CFrame.RightVector
	local desired: Vector3
	if dist > 150 then
		desired = dir
		ship.throttle = 1
	else
		-- turn broadside to the target
		local perp = Vector3.new(-dir.Z, 0, dir.X)
		desired = if perp:Dot(fwd) >= 0 then perp else -perp
		ship.throttle = 0.55
	end
	local cross = fwd:Cross(desired).Y
	ship.steer = math.clamp(-cross * 2.5, -1, 1)
	-- fire the side facing the target
	if dist < R.CannonRange * 0.85 then
		local sideDot = dir:Dot(right)
		if math.abs(sideDot) > 0.65 then
			local v = R.CannonSpeed
			local s = math.clamp(dist * R.CannonGravity / (v * v), 0, 1)
			local angle = 0.5 * math.asin(s)
			local aim = (dir * math.cos(angle) + Vector3.new(0, math.sin(angle) - math.rad(4), 0)).Unit
			fire(ship, if sideDot > 0 then "Right" else "Left", aim, nil)
		end
	end
end

function ShipService.spawnNavyWarship(near: Vector3, quarry: Player, level: number, lifetime: number): Ship?
	-- find a spot of open water 160-220 studs away, outside safe zones and off land
	local rng = Random.new()
	for _ = 1, 12 do
		local a = rng:NextNumber() * math.pi * 2
		local p = near + Vector3.new(math.cos(a), 0, math.sin(a)) * rng:NextNumber(160, 220)
		p = Vector3.new(p.X, 0, p.Z)
		local onLand = false
		for _, isl in islandCircles do
			if (Vector3.new(p.X, 0, p.Z) - isl.c).Magnitude < isl.r + 50 then
				onLand = true
			end
		end
		local b = World.SeaBounds
		local inside = p.X > b.minX + 60 and p.X < b.maxX - 60 and p.Z > b.minZ + 60 and p.Z < b.maxZ - 60
		if not onLand and inside and not Reg.WorldService.inSafeZone(p) then
			local cf = CFrame.lookAt(p, Vector3.new(near.X, 0, near.Z))
			return ShipService.spawn("NavyWarship", cf, {
				npc = true,
				level = level,
				hpMult = 1 + level / 150,
				quarry = quarry,
				expires = os.clock() + lifetime,
				displayName = "Navy Warship",
				look = { Hull = "NavyBlue", Sails = "Canvas", Figurehead = "Gull", Flag = "Anchor", Wake = "Foam", CannonFX = "Classic" },
				allowed = function()
					return false
				end,
			})
		end
	end
	return nil
end

------------------------------------------------------------------ Player requests
local function nearDock(player: Player, range: number): string?
	local r = Util.root(player.Character)
	if not r then
		return nil
	end
	local key, dist = Reg.WorldService.nearestDock(r.Position)
	if key and dist <= range then
		return key
	end
	return nil
end

local function spawnFor(player: Player, classKey: string): (boolean, string?)
	local d = Reg.ProfileService.get(player)
	if not d then
		return false, "Loading"
	end
	if player:GetAttribute("InBattle") then
		return false, "You're in a crew battle"
	end
	if not d.ships.owned[classKey] or not Ships.Classes[classKey] or Ships.Classes[classKey].npcOnly then
		return false, "You don't own that ship"
	end
	local now = os.clock()
	if now < (spawnReady[player] or 0) then
		return false, ("Your shipwright needs %ds more"):format(math.ceil((spawnReady[player] or 0) - now))
	end
	local island = nearDock(player, R.MaxDistanceToSpawn)
	if not island then
		return false, "Go to an island's dock to launch your ship"
	end
	local cf = Reg.WorldService.shipSpawnCFrame(island)
	if not cf then
		return false, "This island has no harbor"
	end
	local old = byOwner[player]
	if old then
		despawn(old)
	end
	-- don't spawn inside another ship: slide along the coast until clear
	local spot = cf
	for i = 0, 6 do
		local offset = (if i % 2 == 0 then 1 else -1) * math.ceil(i / 2) * 40
		local candidate = cf * CFrame.new(0, 0, offset)
		local clear = true
		for _, s in ships do
			if (s.hull.Position * Vector3.new(1, 0, 1) - candidate.Position * Vector3.new(1, 0, 1)).Magnitude < (s.cfg.length + Ships.Classes[classKey].length) / 2 then
				clear = false
			end
		end
		if clear then
			spot = candidate
			break
		end
	end
	local ship = ShipService.spawn(classKey, spot, {
		owner = player,
		allowed = function(p: Player)
			return p == player or sameCrew(p, player)
		end,
	})
	if not ship then
		return false, "Couldn't launch"
	end
	byOwner[player] = ship
	spawnReady[player] = now + R.SpawnCooldown
	d.ships.selected = classKey
	Reg.ProfileService.changed(player)
	return true, nil
end

function ShipService.refreshLook(player: Player)
	local s = byOwner[player]
	if s and not s.sinking then
		applyLook(s, equippedShipLook(player), nil)
	end
end

function ShipService.Init(reg: any)
	Reg = reg
	local existing = Workspace:FindFirstChild("Ships")
	if existing and existing:IsA("Folder") then
		folder = existing
	else
		local f = Instance.new("Folder")
		f.Name = "Ships"
		f.Parent = Workspace
		folder = f
	end

	reg.Remote.onRequest("SpawnShip", function(player, args)
		local d = Reg.ProfileService.get(player)
		if not d then
			return reg.Remote.fail("Loading")
		end
		local classKey = if type(args.class) == "string" then args.class else d.ships.selected
		local ok, err = spawnFor(player, classKey)
		if not ok then
			return reg.Remote.fail(err or "Can't launch")
		end
		return { ok = true }
	end)

	reg.Remote.onRequest("DespawnShip", function(player)
		local s = byOwner[player]
		if not s then
			return reg.Remote.fail("You have no ship out")
		end
		if os.clock() - (s.model:GetAttribute("LastHitAt") or -100) < 10 then
			return reg.Remote.fail("Can't dock during a fight")
		end
		despawn(s)
		return { ok = true }
	end)

	reg.Remote.onRequest("BuyShip", function(player, args)
		local d = Reg.ProfileService.get(player)
		local classKey = args.class
		local cfg = type(classKey) == "string" and Ships.Classes[classKey] or nil
		if not d or not cfg or cfg.npcOnly then
			return reg.Remote.fail("Unknown ship")
		end
		if d.ships.owned[classKey] then
			return reg.Remote.fail("You already own this ship")
		end
		if d.level < cfg.level then
			return reg.Remote.fail(("Reach level %d first"):format(cfg.level))
		end
		if not Reg.ProfileService.trySpend(player, cfg.price) then
			return reg.Remote.fail(("Costs %s Doubloons"):format(Format.commas(cfg.price)))
		end
		d.ships.owned[classKey] = true
		d.ships.selected = classKey
		Reg.ProfileService.changed(player)
		Reg.DataService.save(player)
		Reg.Remote.notify(player, ("You bought a %s!"):format(cfg.name), "money")
		return { ok = true }
	end)

	reg.Remote.onRequest("SelectShip", function(player, args)
		local d = Reg.ProfileService.get(player)
		if not d or type(args.class) ~= "string" or not d.ships.owned[args.class] then
			return reg.Remote.fail("You don't own that ship")
		end
		d.ships.selected = args.class
		Reg.ProfileService.changed(player)
		return { ok = true }
	end)

	reg.Remote.onAction("ShipInput", function(player, args)
		local throttle, steer = args.throttle, args.steer
		if type(throttle) ~= "number" or type(steer) ~= "number" then
			return
		end
		local hum = Util.humanoid(player.Character)
		if not hum then
			return
		end
		local seat = hum.SeatPart
		if not seat or seat.Name ~= "Helm" then
			return
		end
		local ship = ships[seat.Parent :: Model]
		if not ship or not ship.allowed(player) then
			return
		end
		ship.throttle = math.clamp(throttle, -1, 1)
		ship.steer = math.clamp(steer, -1, 1)
	end)

	reg.Remote.onAction("ShipFire", function(player, args)
		local aim = args.aim
		if not Util.isFiniteVector(aim) or (aim :: Vector3).Magnitude < 0.1 then
			return
		end
		local char = player.Character
		if not char or not Util.alive(char) or Reg.StatusService.isImpaired(char) then
			return
		end
		local ship = ShipService.aboard(player)
		if not ship or ship.npc or not ship.allowed(player) then
			return
		end
		local dir = (aim :: Vector3).Unit
		local side = if Util.flat(dir):Dot(ship.hull.CFrame.RightVector) >= 0 then "Right" else "Left"
		if fire(ship, side, dir, player) then
			Reg.Remote.fxTo(player, "Cooldown", { id = "Cannon" .. side, duration = R.CannonReload })
		end
	end)
end

function ShipService.Start()
	local t = 0
	RunService.Heartbeat:Connect(function(dt)
		t += dt
		for _, s in ships do
			if s.hull.Parent then
				drive(s, dt, t)
			end
		end
		stepBalls(dt)
	end)

	-- slower housekeeping
	task.spawn(function()
		while true do
			task.wait(0.25)
			local now = os.clock()
			checkRams(now)
			for _, s in ShipService.all() do
				if not s.hull.Parent then
					ships[s.model] = nil
				elseif s.npc and not s.sinking then
					if (s.expires and now > s.expires) or not (s.quarry and s.quarry.Parent) then
						Reg.HunterService.onWarshipSunk(s)
						despawn(s)
					else
						aiThink(s)
					end
				elseif not s.sinking then
					-- crew and owners aboard?
					if #aboardPlayers(s) > 0 then
						s.lastAboard = now
					elseif now - s.lastAboard > R.IdleDespawn and not s.battle then
						despawn(s)
					end
					-- repair near a dock while slow
					if math.abs(s.speed) < 5 and s.hp < s.maxHp then
						local _, dist = Reg.WorldService.nearestDock(s.hull.Position)
						if dist < 160 then
							s.hp = math.min(s.maxHp, s.hp + s.maxHp * R.RepairPerSecondAtDock * 0.25)
							s.model:SetAttribute("HP", math.floor(s.hp))
						end
					end
				end
				if s.wake then
					s.wake.Rate = math.clamp(math.abs(s.speed) * 0.8, 0, 40)
				end
			end
		end
	end)

	Players.PlayerRemoving:Connect(function(p)
		spawnReady[p] = nil
		local s = byOwner[p]
		if s then
			task.delay(R.OwnerLeaveDespawn, function()
				if ships[s.model] == s then
					despawn(s)
				end
			end)
		end
	end)
end

return ShipService
