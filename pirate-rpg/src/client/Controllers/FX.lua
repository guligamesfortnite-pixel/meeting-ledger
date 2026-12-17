--!nonstrict
-- Draws everything the server reports: attack animations, skills (by hitbox shape, tinted by
-- element), hits (flash, damage numbers, particles, hit-stop, camera shake), parries, dodges,
-- willpower, cannons, explosions, level ups. UI-type messages are passed on to the HUD.

local Debris = game:GetService("Debris")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Net = require(Shared.Net)
local Moves = require(Shared.Config.Moves)
local Assets = require(Shared.Config.Assets)
local Styles = require(Shared.Config.Styles)
local Poses = require(Shared.Anim.Poses)
local Format = require(Shared.Logic.Format)
local Util = require(Shared.Util)

local FX = {}

local C: any
local Animator: any
local player = Players.LocalPlayer
local rng = Random.new()
local folder: Folder
local uiEvent = Instance.new("BindableEvent")
FX.UIEvent = uiEvent.Event -- (kind, data) for the HUD and menus

local UI_KINDS = {
	Cooldown = true, Reward = true, Bounty = true, QuestProgress = true, FruitGet = true,
	CrewInvite = true, CrewChallenge = true, BattleStart = true, BattleResult = true, Blind = true,
}

------------------------------------------------------------------ Helpers
local function rgb(c: { number }?, fallback: Color3?): Color3
	return Util.rgb(c, fallback)
end

local function fxPart(props: { [string]: any }, life: number?): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Material = Enum.Material.Neon
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in props do
		(p :: any)[k] = v
	end
	p.Parent = folder
	if life then
		Debris:AddItem(p, life)
	end
	return p
end

local function fade(inst: BasePart, t: number, grow: Vector3?)
	local goal: { [string]: any } = { Transparency = 1 }
	if grow then
		goal.Size = grow
	end
	C.UI.tween(inst, t, goal)
	Debris:AddItem(inst, t + 0.05)
end

function FX.sound(name: string?, at: Instance | Vector3 | nil, volume: number?)
	local id = name and Assets.Sounds[name]
	if not id or id == "" then
		return
	end
	local s = Instance.new("Sound")
	s.SoundId = id
	s.Volume = volume or 0.6
	s.PlaybackSpeed = rng:NextNumber(0.94, 1.06)
	if typeof(at) == "Instance" then
		s.Parent = at
	elseif typeof(at) == "Vector3" then
		local holder = fxPart({ Size = Vector3.one, Transparency = 1, CFrame = CFrame.new(at) }, 4)
		s.Parent = holder
	else
		s.Parent = SoundService
	end
	s:Play()
	Debris:AddItem(s, 4)
end

local function burst(at: Vector3, color: Color3, count: number, speed: number, size: number?, texture: string?)
	local holder = fxPart({ Size = Vector3.one * 0.2, Transparency = 1, CFrame = CFrame.new(at) }, 2)
	local e = Instance.new("ParticleEmitter")
	e.Texture = texture or "rbxasset://textures/particles/sparkles_main.dds"
	e.Color = ColorSequence.new(color)
	e.LightEmission = 0.8
	e.Speed = NumberRange.new(speed * 0.5, speed)
	e.SpreadAngle = Vector2.new(180, 180)
	e.Lifetime = NumberRange.new(0.25, 0.6)
	e.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, size or 0.8), NumberSequenceKeypoint.new(1, 0) })
	e.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0), NumberSequenceKeypoint.new(1, 1) })
	e.Rate = 0
	e.Parent = holder
	e:Emit(count)
end

local function ring(at: Vector3, color: Color3, from: number, to: number, t: number, thickness: number?)
	local p = fxPart({
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(thickness or 0.4, from, from),
		CFrame = CFrame.new(at) * CFrame.Angles(0, 0, math.rad(90)),
		Color = color,
		Transparency = 0.15,
	})
	fade(p, t, Vector3.new(thickness or 0.4, to, to))
end

local function sphere(at: Vector3, color: Color3, from: number, to: number, t: number, transparency: number?)
	local p = fxPart({ Shape = Enum.PartType.Ball, Size = Vector3.one * from, CFrame = CFrame.new(at), Color = color, Transparency = transparency or 0.3 })
	fade(p, t, Vector3.one * to)
end

local function isLocal(model: Instance?): boolean
	return model ~= nil and model == player.Character
end

------------------------------------------------------------------ Camera shake
local shake = 0
function FX.shake(amount: number)
	shake = math.max(shake, amount)
end

------------------------------------------------------------------ Damage numbers / flashes
local function damageNumber(victim: Model, amount: number, color: Color3, big: boolean?)
	local head = victim:FindFirstChild("Head") or victim.PrimaryPart
	if not head then
		return
	end
	local bb = Instance.new("BillboardGui")
	bb.Size = UDim2.fromOffset(if big then 120 else 90, if big then 48 else 34)
	bb.StudsOffset = Vector3.new(rng:NextNumber(-1.5, 1.5), 2, 0)
	bb.AlwaysOnTop = true
	bb.MaxDistance = 120
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Size = UDim2.fromScale(1, 1)
	t.Font = Enum.Font.GothamBlack
	t.TextScaled = true
	t.TextColor3 = color
	t.TextStrokeTransparency = 0.2
	t.Text = Format.short(amount)
	t.Parent = bb
	bb.Parent = head
	C.UI.tween(bb, 0.7, { StudsOffset = bb.StudsOffset + Vector3.new(0, 3, 0) })
	task.delay(0.35, function()
		C.UI.tween(t, 0.35, { TextTransparency = 1, TextStrokeTransparency = 1 })
	end)
	Debris:AddItem(bb, 0.75)
end

local function popText(model: Model, text: string, color: Color3)
	local head = model:FindFirstChild("Head")
	if not head then
		return
	end
	local bb = Instance.new("BillboardGui")
	bb.Size = UDim2.fromOffset(140, 36)
	bb.StudsOffset = Vector3.new(0, 3.2, 0)
	bb.AlwaysOnTop = true
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Size = UDim2.fromScale(1, 1)
	t.Font = Enum.Font.GothamBlack
	t.TextScaled = true
	t.TextColor3 = color
	t.TextStrokeTransparency = 0.2
	t.Text = text
	t.Parent = bb
	bb.Parent = head
	C.UI.tween(bb, 0.8, { StudsOffset = Vector3.new(0, 5, 0) })
	task.delay(0.5, function()
		C.UI.tween(t, 0.3, { TextTransparency = 1, TextStrokeTransparency = 1 })
	end)
	Debris:AddItem(bb, 0.85)
end
FX.popText = popText

local function flash(model: Model, color: Color3, t: number)
	local h = Instance.new("Highlight")
	h.FillColor = color
	h.FillTransparency = 0.25
	h.OutlineTransparency = 1
	h.DepthMode = Enum.HighlightDepthMode.Occluded
	h.Parent = model
	C.UI.tween(h, t, { FillTransparency = 1 })
	Debris:AddItem(h, t + 0.05)
end

local function afterimage(model: Model, color: Color3)
	for _, p in model:GetChildren() do
		if p:IsA("BasePart") and p.Transparency < 1 and p.Name ~= "HumanoidRootPart" then
			local g = fxPart({ Size = p.Size, CFrame = p.CFrame, Color = color, Transparency = 0.45, Material = Enum.Material.ForceField })
			fade(g, 0.35)
		end
	end
end

------------------------------------------------------------------ Element flavor
local function elementOf(id: string?): string
	local m = id and Moves[id]
	local owner = m and m.owner or ""
	local f = Styles.Fruits[owner]
	return f and f.element or owner
end

local function flavor(at: Vector3, element: string, color: Color3, scale: number)
	if element == "Magma" then
		local h = fxPart({ Size = Vector3.one * scale, Transparency = 1, CFrame = CFrame.new(at) }, 1.2)
		local f = Instance.new("Fire")
		f.Size = scale * 2
		f.Heat = 15
		f.Color = color
		f.SecondaryColor = Color3.fromRGB(255, 220, 120)
		f.Parent = h
		task.delay(0.5, function()
			f.Enabled = false
		end)
	elseif element == "Smoke" then
		local h = fxPart({ Size = Vector3.one * scale, Transparency = 1, CFrame = CFrame.new(at) }, 2)
		local s = Instance.new("Smoke")
		s.Size = scale * 1.5
		s.Color = color
		s.Opacity = 0.4
		s.RiseVelocity = 3
		s.Parent = h
		task.delay(0.7, function()
			s.Enabled = false
		end)
	elseif element == "Storm" then
		-- a jagged bolt
		local top = at + Vector3.new(rng:NextNumber(-3, 3), 18, rng:NextNumber(-3, 3))
		local prev = top
		for i = 1, 5 do
			local nextP = top:Lerp(at, i / 5) + (if i < 5 then Vector3.new(rng:NextNumber(-2, 2), 0, rng:NextNumber(-2, 2)) else Vector3.zero)
			local len = (nextP - prev).Magnitude
			local seg = fxPart({ Size = Vector3.new(0.35, 0.35, len), CFrame = CFrame.lookAt((prev + nextP) / 2, nextP), Color = color })
			fade(seg, 0.25)
			prev = nextP
		end
	elseif element == "Frost" then
		for _ = 1, 4 do
			local shard = fxPart({ Size = Vector3.new(0.8, rng:NextNumber(2, 4), 0.8), CFrame = CFrame.new(at + Vector3.new(rng:NextNumber(-scale, scale), 0, rng:NextNumber(-scale, scale))) * CFrame.Angles(rng:NextNumber(-0.5, 0.5), rng:NextNumber() * 6, rng:NextNumber(-0.5, 0.5)), Color = color, Material = Enum.Material.Glass, Transparency = 0.2 })
			fade(shard, 0.9)
		end
	elseif element == "Shadow" or element == "Gravity" then
		sphere(at, Color3.fromRGB(15, 5, 25), scale * 0.5, scale * 1.4, 0.45, 0.4)
	end
end

------------------------------------------------------------------ Skill rendering by hitbox shape
local function projectile(actor: Model, move: any, origin: Vector3, dir: Vector3)
	local hb = move.hitbox
	local color = rgb(move.fx.color)
	local color2 = rgb(move.fx.color2, Color3.new(1, 1, 1))
	local size = math.max(0.8, (hb.radius or 1) * 1.1)
	local bullet = move.fx.kind == "Bullet"
	local p = fxPart({
		Shape = if bullet then Enum.PartType.Block else Enum.PartType.Ball,
		Size = if bullet then Vector3.new(0.3, 0.3, 2.2) else Vector3.one * size,
		CFrame = CFrame.lookAt(origin, origin + dir),
		Color = color,
	})
	local a0 = Instance.new("Attachment")
	a0.Position = Vector3.new(0, size * 0.3, 0)
	a0.Parent = p
	local a1 = Instance.new("Attachment")
	a1.Position = Vector3.new(0, -size * 0.3, 0)
	a1.Parent = p
	local trail = Instance.new("Trail")
	trail.Attachment0 = a0
	trail.Attachment1 = a1
	trail.Color = ColorSequence.new(color, color2)
	trail.Lifetime = 0.25
	trail.LightEmission = 1
	trail.Transparency = NumberSequence.new(0, 1)
	trail.Parent = p
	local light = Instance.new("PointLight")
	light.Color = color
	light.Range = 10
	light.Parent = p
	local element = elementOf(move.id)
	local speed = hb.speed
	local g = hb.gravity or 0
	local life = hb.range / speed + 0.1
	local start = os.clock()
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { actor, folder }
	local pos = origin
	local conn
	conn = RunService.Heartbeat:Connect(function()
		local t = os.clock() - start
		local nextPos = origin + dir * speed * t - Vector3.new(0, 0.5 * g * t * t, 0)
		local hit = Workspace:Raycast(pos, nextPos - pos, params)
		if hit or t > life then
			conn:Disconnect()
			local at = if hit then hit.Position else nextPos
			p.Transparency = 1
			trail.Enabled = false
			Debris:AddItem(p, 0.3)
			burst(at, color, 12, 18, size * 0.6)
			if not bullet then
				sphere(at, color, size, size * 3, 0.25)
				flavor(at, element, color, size)
			end
			return
		end
		p.CFrame = CFrame.lookAt(nextPos, nextPos + (nextPos - pos + dir * 0.001))
		pos = nextPos
	end)
end

local function slash(actor: Model, move: any, aim: Vector3, tilt: number)
	local root = actor:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then
		return
	end
	local hb = move.hitbox
	local color = rgb(move.fx.color)
	local reach = (hb.fwd or 4) + (hb.d or hb.radius or 6) * 0.5
	local base = CFrame.lookAt(root.Position, root.Position + aim) * CFrame.Angles(0, 0, tilt)
	-- an arc made of short neon segments sweeping across the front
	for i = -3, 3 do
		local a = math.rad(i * 18)
		local p1 = base * CFrame.Angles(0, a, 0) * CFrame.new(0, 0, -reach)
		local seg = fxPart({ Size = Vector3.new(0.25, 1.4, reach * 0.33), CFrame = p1 * CFrame.Angles(0, math.rad(90), 0), Color = color, Transparency = 0.1 })
		task.delay((i + 3) * 0.012, function()
			fade(seg, 0.22, Vector3.new(0.1, 0.4, reach * 0.4))
		end)
	end
end

local function beam(from: Vector3, dir: Vector3, length: number, width: number, color: Color3, t: number)
	local p = fxPart({
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(length, width, width),
		CFrame = CFrame.lookAt(from + dir * length / 2, from + dir * length) * CFrame.Angles(0, math.rad(90), 0),
		Color = color,
		Transparency = 0.1,
	})
	fade(p, t, Vector3.new(length, width * 0.1, width * 0.1))
end

local function telegraph(at: Vector3, radius: number, color: Color3, t: number)
	local p = fxPart({
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(0.2, radius * 2, radius * 2),
		CFrame = CFrame.new(at + Vector3.new(0, 0.15, 0)) * CFrame.Angles(0, 0, math.rad(90)),
		Color = color,
		Transparency = 0.6,
	})
	local inner = fxPart({
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(0.25, 0.5, 0.5),
		CFrame = p.CFrame,
		Color = color,
		Transparency = 0.3,
	})
	C.UI.tween(inner, t, { Size = Vector3.new(0.25, radius * 2, radius * 2) }, Enum.EasingStyle.Linear)
	Debris:AddItem(p, t)
	Debris:AddItem(inner, t)
end

local function impact(at: Vector3, radius: number, color: Color3, color2: Color3, element: string)
	sphere(at, color, radius * 0.4, radius * 2, 0.35)
	ring(at + Vector3.new(0, 0.3, 0), color2, radius, radius * 2.6, 0.5)
	burst(at, color, 25, 35, 1.2)
	local pillar = fxPart({ Shape = Enum.PartType.Cylinder, Size = Vector3.new(24, radius * 0.9, radius * 0.9), CFrame = CFrame.new(at + Vector3.new(0, 12, 0)) * CFrame.Angles(0, 0, math.rad(90)), Color = color2, Transparency = 0.3 })
	fade(pillar, 0.4, Vector3.new(30, 0.2, 0.2))
	flavor(at, element, color, radius * 0.5)
	FX.sound("Explosion", at, 0.7)
	local char = player.Character
	local r = char and char:FindFirstChild("HumanoidRootPart")
	if r and (r.Position - at).Magnitude < 60 then
		FX.shake(0.6)
	end
end

local function renderMove(data: { [string]: any })
	local actor: Model? = data.actor
	local move = Moves[data.id]
	if not actor or not move then
		return
	end
	Animator.play(actor, Poses.Moves[move.id], move.id)
	FX.sound(move.sound, actor:FindFirstChild("HumanoidRootPart"))
	local root = actor:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then
		return
	end
	local aim: Vector3 = data.aim or root.CFrame.LookVector
	local hb = move.hitbox
	local color = rgb(move.fx.color)
	local color2 = rgb(move.fx.color2, Color3.new(1, 1, 1))
	local element = elementOf(move.id)
	-- windup glow on the user
	local glow = Instance.new("PointLight")
	glow.Color = color
	glow.Range = 12
	glow.Brightness = 3
	glow.Parent = root
	Debris:AddItem(glow, move.windup + 0.3)
	if move.windup >= 0.3 then
		sphere(root.Position, color, 6, 1, move.windup, 0.6)
	end

	task.delay(move.windup, function()
		if not actor.Parent then
			return
		end
		local pos = root.Position
		local shape = hb.shape
		if shape == "Projectile" then
			local origin: Vector3 = data.origin or pos
			for _, d in data.dirs or { aim } do
				projectile(actor, move, origin, d)
			end
		elseif shape == "Box" then
			for i = 1, move.hits do
				task.delay((i - 1) * move.interval, function()
					slash(actor, move, aim, rng:NextNumber(-0.8, 0.8))
					burst(root.Position + aim * (hb.fwd or 4), color, 6, 20, 0.6)
				end)
			end
		elseif shape == "Sphere" then
			local at = pos + aim * (hb.fwd or 0)
			sphere(at, color, 2, hb.radius * 2, 0.3)
			ring(at, color2, 2, hb.radius * 2.4, 0.4)
			flavor(at, element, color, hb.radius * 0.5)
		elseif shape == "Self" then
			for i = 1, move.hits do
				task.delay((i - 1) * move.interval, function()
					local p = root.Position
					ring(p - Vector3.new(0, 2.5, 0), color, 2, hb.radius * 2, 0.3)
					sphere(p, color2, 2, hb.radius * 1.6, 0.25, 0.6)
					if i == 1 then
						flavor(p, element, color, hb.radius * 0.4)
					end
				end)
			end
		elseif shape == "Line" then
			beam(pos + aim * 2, aim, hb.length, hb.width, color, 0.35)
			beam(pos + aim * 2, aim, hb.length, hb.width * 0.4, color2, 0.25)
			burst(pos + aim * hb.length, color, 15, 25)
		elseif shape == "Dash" then
			local from = pos
			task.delay(0.22, function()
				local to = root.Position
				local len = math.max(2, (to - from).Magnitude)
				local streak = fxPart({ Size = Vector3.new(hb.width * 0.5, 1, len), CFrame = CFrame.lookAt((from + to) / 2, to), Color = color, Transparency = 0.2 })
				fade(streak, 0.4, Vector3.new(0.2, 0.2, len))
				afterimage(actor, color)
				flavor(to, element, color, 3)
			end)
			afterimage(actor, color)
		elseif shape == "Ground" then
			local at: Vector3 = data.target or (pos + aim * (hb.fwd or 0))
			telegraph(at, hb.radius, color, hb.delay or 0.3)
			task.delay(hb.delay or 0.3, function()
				impact(at, hb.radius, color, color2, element)
			end)
		elseif shape == "Rain" then
			for i, spot in data.rain or {} do
				local delay = (i - 1) * (hb.interval or 0.1)
				task.delay(delay, function()
					telegraph(spot, hb.hitRadius or 4, color, 0.25)
				end)
				task.delay(delay + 0.25, function()
					local top = spot + Vector3.new(0, 40, 0)
					beam(top, Vector3.new(0, -1, 0), 40, (hb.hitRadius or 4) * 0.6, color, 0.25)
					sphere(spot, color2, 1, (hb.hitRadius or 4) * 2, 0.25)
					flavor(spot, element, color, 2)
				end)
			end
		elseif shape == "Buff" then
			ring(pos - Vector3.new(0, 2.5, 0), color, 2, 18, 0.6)
			burst(pos, color, 40, 25, 1)
			local h = Instance.new("Highlight")
			h.FillTransparency = 1
			h.OutlineColor = color
			h.Parent = actor
			Debris:AddItem(h, move.buff and move.buff.dur or 6)
		end
	end)
end

------------------------------------------------------------------ Cannons
local function cannonBall(data: { [string]: any })
	local color = typeof(data.color) == "table" and rgb(data.color) or Color3.fromRGB(255, 200, 120)
	local from: Vector3, vel: Vector3, g: number = data.from, data.vel, data.g
	local ball = fxPart({ Shape = Enum.PartType.Ball, Size = Vector3.one * 1.3, CFrame = CFrame.new(from), Color = Color3.fromRGB(30, 30, 30), Material = Enum.Material.Metal })
	local a0 = Instance.new("Attachment")
	a0.Parent = ball
	local fire = Instance.new("ParticleEmitter")
	fire.Texture = "rbxasset://textures/particles/fire_main.dds"
	fire.Color = ColorSequence.new(color)
	fire.LightEmission = 1
	fire.Size = NumberSequence.new(1.2, 0)
	fire.Lifetime = NumberRange.new(0.2, 0.35)
	fire.Rate = 60
	fire.Speed = NumberRange.new(0)
	fire.Parent = a0
	-- muzzle flash + smoke
	sphere(from, color, 1, 5, 0.2)
	burst(from, Color3.fromRGB(200, 200, 200), 10, 8, 2, "rbxasset://textures/particles/smoke_main.dds")
	FX.sound("Cannon", from, 0.8)
	local start = os.clock()
	local conn
	conn = RunService.Heartbeat:Connect(function()
		local t = os.clock() - start
		local p = from + vel * t - Vector3.new(0, 0.5 * g * t * t, 0)
		if t > (data.life or 3) or p.Y < -2 then
			conn:Disconnect()
			ball:Destroy()
			return
		end
		ball.CFrame = CFrame.new(p)
	end)
	Debris:AddItem(ball, (data.life or 3) + 0.5)
end

local function boom(data: { [string]: any })
	local at: Vector3 = data.pos
	local color = typeof(data.color) == "table" and rgb(data.color) or Color3.fromRGB(255, 180, 90)
	if data.water then
		local col = fxPart({ Shape = Enum.PartType.Cylinder, Size = Vector3.new(14, 3, 3), CFrame = CFrame.new(at + Vector3.new(0, 7, 0)) * CFrame.Angles(0, 0, math.rad(90)), Color = Color3.fromRGB(220, 240, 255), Material = Enum.Material.Glass, Transparency = 0.2 })
		fade(col, 0.6, Vector3.new(2, 6, 6))
		ring(at, Color3.fromRGB(255, 255, 255), 2, 14, 0.6)
		FX.sound("Splash", at, 0.6)
	else
		sphere(at, color, 2, 14, 0.35)
		burst(at, color, 30, 40, 1.5, "rbxasset://textures/particles/fire_main.dds")
		burst(at, Color3.fromRGB(90, 90, 90), 15, 10, 3, "rbxasset://textures/particles/smoke_main.dds")
		FX.sound("Explosion", at, 0.8)
		local r = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if r and (r.Position - at).Magnitude < 50 then
			FX.shake(0.8)
		end
	end
end

------------------------------------------------------------------ Dispatcher
local handlers: { [string]: (any) -> () } = {}

handlers.Light = function(d)
	local actor: Model? = d.actor
	if not actor then
		return
	end
	local list = Poses.Light[d.style] or Poses.Light.Brawler
	Animator.play(actor, list[d.i] or list[1], "Light" .. tostring(d.i))
	FX.sound(if d.style == "Gunner" then "Shot" elseif d.style == "Swordsman" then "Swing" else "Punch", actor:FindFirstChild("HumanoidRootPart"), 0.4)
	if d.style == "Gunner" then
		local r = actor:FindFirstChild("HumanoidRootPart")
		if r and d.aim then
			task.delay(0.08, function()
				beam(r.Position + d.aim * 2 + Vector3.new(0, 0.5, 0), d.aim, 14, 0.15, Color3.fromRGB(255, 230, 150), 0.12)
			end)
		end
	end
end
FX.playLight = handlers.Light

handlers.Heavy = function(d)
	local actor: Model? = d.actor
	if not actor then
		return
	end
	Animator.play(actor, Poses.Heavy[d.style] or Poses.Heavy.Brawler, "Heavy")
	local r = actor:FindFirstChild("HumanoidRootPart") :: BasePart?
	if r then
		local color = rgb(Styles.Info[d.style] and Styles.Info[d.style].color, Color3.new(1, 1, 1))
		sphere(r.Position, color, 7, 1, d.windup or 0.3, 0.6)
		task.delay(d.windup or 0.3, function()
			if d.aim then
				slash(actor, { hitbox = { fwd = 4, d = 8 }, fx = { color = Styles.Info[d.style] and Styles.Info[d.style].color or { 255, 255, 255 } } }, d.aim, -0.4)
			end
			FX.sound("Lunge", r, 0.5)
		end)
	end
end
FX.playHeavy = handlers.Heavy

handlers.Block = function(d)
	Animator.hold(d.actor, if d.on then Poses.Block else nil)
end

handlers.Dash = function(d)
	local actor: Model? = d.actor
	if not actor then
		return
	end
	Animator.play(actor, Poses.Dash, "Dash")
	afterimage(actor, Color3.fromRGB(200, 220, 255))
	FX.sound("Dodge", actor:FindFirstChild("HumanoidRootPart"), 0.4)
end
FX.playDash = handlers.Dash

handlers.Move = renderMove

handlers.Hit = function(d)
	local victim: Model? = d.victim
	if not victim or not victim.Parent then
		return
	end
	local root = victim:FindFirstChild("HumanoidRootPart") :: BasePart?
	local color = if d.blocked then Color3.fromRGB(170, 170, 190) elseif d.crit then Color3.fromRGB(255, 220, 60) else Color3.fromRGB(255, 255, 255)
	damageNumber(victim, d.damage or 0, color, d.crit)
	if root then
		local c = typeof(d.color) == "table" and rgb(d.color) or Color3.fromRGB(255, 240, 200)
		burst(root.Position, if d.blocked then Color3.fromRGB(180, 200, 255) else c, if d.kind == "Heavy" then 22 else 10, 30, 0.7)
		if d.kind == "Heavy" or d.crit then
			ring(root.Position, c, 2, 10, 0.25, 0.3)
		end
	end
	if d.blocked then
		FX.sound("Block", root, 0.5)
	else
		flash(victim, Color3.fromRGB(255, 255, 255), 0.18)
		FX.sound(if d.kind == "Heavy" or d.crit then "HeavyHit" else "Hit", root, 0.6)
		if not isLocal(victim) and victim:FindFirstChildOfClass("Humanoid") then
			Animator.play(victim, Poses.Stagger, nil, 1.4)
		end
	end
	-- hit-stop and shake when you're involved
	if isLocal(d.attacker) or isLocal(victim) then
		local stop = if d.kind == "Heavy" or d.crit then 0.09 elseif d.kind == "Skill" then 0.06 else 0.045
		Animator.freeze(d.attacker, stop)
		Animator.freeze(victim, stop)
		FX.shake(if d.kind == "Heavy" or d.crit then 0.55 elseif isLocal(victim) then 0.4 else 0.25)
	end
end

handlers.Parry = function(d)
	local v: Model? = d.victim
	local r = v and v:FindFirstChild("HumanoidRootPart")
	if r then
		sphere(r.Position, Color3.fromRGB(255, 255, 255), 2, 9, 0.25)
		ring(r.Position, Color3.fromRGB(120, 200, 255), 2, 14, 0.35)
		burst(r.Position, Color3.fromRGB(255, 250, 200), 30, 45, 0.6)
		popText(v :: Model, "PARRY!", Color3.fromRGB(140, 220, 255))
	end
	FX.sound("Parry", r, 0.8)
	if isLocal(d.victim) or isLocal(d.attacker) then
		FX.shake(0.5)
		Animator.freeze(d.attacker, 0.15)
	end
	if d.attacker then
		Animator.play(d.attacker, Poses.Stagger, nil, 0.6)
	end
end

handlers.GuardBreak = function(d)
	local v: Model? = d.victim
	local r = v and v:FindFirstChild("HumanoidRootPart")
	if v and r then
		Animator.hold(v, nil)
		Animator.play(v, Poses.Stagger, nil, 0.5)
		ring(r.Position, Color3.fromRGB(255, 120, 80), 2, 12, 0.35)
		popText(v, "GUARD BREAK", Color3.fromRGB(255, 140, 90))
	end
end

handlers.Dodge = function(d)
	local v: Model? = d.victim
	if v then
		afterimage(v, Color3.fromRGB(220, 220, 255))
		popText(v, "Dodge", Color3.fromRGB(220, 220, 255))
	end
end

handlers.AutoDodge = function(d)
	local v: Model? = d.victim
	if v then
		afterimage(v, Color3.fromRGB(255, 120, 200))
		popText(v, "Sensed!", Color3.fromRGB(255, 140, 210))
	end
end

handlers.Phase = function(d)
	local v: Model? = d.victim
	if v then
		local c = typeof(d.color) == "table" and rgb(d.color) or Color3.fromRGB(255, 180, 90)
		flash(v, c, 0.4)
		popText(v, "Phased", c)
	end
end

handlers.Stagger = function(d)
	if d.victim then
		Animator.play(d.victim, Poses.Stagger, nil, 0.5)
		popText(d.victim, "Staggered", Color3.fromRGB(200, 150, 255))
	end
end

handlers.KnockedOut = function(d)
	if d.victim then
		popText(d.victim, "OVERWHELMED", Color3.fromRGB(190, 120, 255))
	end
end

handlers.Sovereign = function(d)
	local actor: Model? = d.actor
	local r = actor and actor:FindFirstChild("HumanoidRootPart")
	if not actor or not r then
		return
	end
	Animator.play(actor, Poses.Sovereign, "Sovereign")
	FX.sound("Sovereign", r, 1)
	task.delay(0.45, function()
		local pos = r.Position
		for i = 0, 2 do
			task.delay(i * 0.12, function()
				ring(pos - Vector3.new(0, 2.5, 0), Color3.fromRGB(150, 60, 255), 4, (d.radius or 45) * 2.2, 0.8, 0.8)
				sphere(pos, Color3.fromRGB(10, 0, 20), 4, (d.radius or 45) * 1.2, 0.6, 0.5)
			end)
		end
		for _ = 1, 8 do
			flavor(pos + Vector3.new(rng:NextNumber(-20, 20), 0, rng:NextNumber(-20, 20)), "Storm", Color3.fromRGB(190, 120, 255), 2)
		end
		local me = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if me and (me.Position - pos).Magnitude < (d.radius or 45) * 2 then
			FX.shake(1.2)
			uiEvent:Fire("ScreenFlash", { color = Color3.fromRGB(80, 20, 120), t = 0.5 })
		end
	end)
end

handlers.Awaken = function(d)
	local actor: Model? = d.actor
	local r = actor and actor:FindFirstChild("HumanoidRootPart")
	if r then
		for i = 0, 4 do
			task.delay(i * 0.2, function()
				ring(r.Position - Vector3.new(0, 2.5, 0), Color3.fromRGB(170, 90, 255), 2, 40, 0.9)
			end)
		end
		burst(r.Position, Color3.fromRGB(200, 140, 255), 80, 40, 1.2)
	end
end

handlers.Will = function(d)
	local actor: Model? = d.actor
	if not actor then
		return
	end
	local name = "Will_" .. tostring(d.kind)
	local existing = actor:FindFirstChild(name)
	if existing then
		existing:Destroy()
	end
	if d.on then
		if d.kind == "IronWill" then
			-- hardened limbs: dark sheen over arms and weapon
			local h = Instance.new("Highlight")
			h.Name = name
			h.FillColor = Color3.fromRGB(25, 20, 35)
			h.FillTransparency = 0.45
			h.OutlineColor = Color3.fromRGB(120, 80, 160)
			h.OutlineTransparency = 0.3
			h.DepthMode = Enum.HighlightDepthMode.Occluded
			h.Parent = actor
		else
			local head = actor:FindFirstChild("Head")
			if head then
				local e = Instance.new("ParticleEmitter")
				e.Name = name
				e.Texture = "rbxasset://textures/particles/sparkles_main.dds"
				e.Color = ColorSequence.new(Color3.fromRGB(255, 120, 200))
				e.Rate = 5
				e.Lifetime = NumberRange.new(0.6)
				e.Speed = NumberRange.new(1)
				e.Size = NumberSequence.new(0.3)
				e.Parent = head
			end
		end
		local r = actor:FindFirstChild("HumanoidRootPart")
		if r then
			ring(r.Position - Vector3.new(0, 2.5, 0), if d.kind == "IronWill" then Color3.fromRGB(120, 80, 160) else Color3.fromRGB(255, 120, 200), 2, 12, 0.4)
		end
	else
		local head = actor:FindFirstChild("Head")
		local e = head and head:FindFirstChild(name)
		if e then
			e:Destroy()
		end
	end
end

handlers.Equip = function(d)
	local actor: Model? = d.actor
	local r = actor and actor:FindFirstChild("HumanoidRootPart")
	if r then
		ring(r.Position - Vector3.new(0, 2.5, 0), Color3.fromRGB(255, 230, 160), 2, 8, 0.3)
		FX.sound("Unsheath", r, 0.4)
	end
end

handlers.Emote = function(d)
	if d.actor and Poses.Emotes[d.id] then
		Animator.play(d.actor, Poses.Emotes[d.id], "Emote_" .. tostring(d.id))
	end
end

handlers.LevelUp = function(d)
	local actor: Model? = d.actor
	local r = actor and actor:FindFirstChild("HumanoidRootPart")
	if r then
		local col = fxPart({ Shape = Enum.PartType.Cylinder, Size = Vector3.new(40, 6, 6), CFrame = CFrame.new(r.Position + Vector3.new(0, 18, 0)) * CFrame.Angles(0, 0, math.rad(90)), Color = Color3.fromRGB(255, 220, 100), Transparency = 0.4 })
		fade(col, 1, Vector3.new(60, 0.5, 0.5))
		burst(r.Position, Color3.fromRGB(255, 220, 120), 50, 30, 1)
		popText(actor :: Model, "LEVEL UP!", Color3.fromRGB(255, 220, 100))
		FX.sound("LevelUp", r, 0.8)
	end
end

handlers.Leap = function(d)
	local r = d.actor and d.actor:FindFirstChild("HumanoidRootPart")
	if r then
		ring(r.Position - Vector3.new(0, 2.5, 0), Color3.fromRGB(200, 190, 170), 2, 14, 0.4)
	end
end

handlers.Blast = function(d)
	impact(d.pos, d.radius or 8, rgb(d.color, Color3.fromRGB(255, 150, 60)), rgb(d.color2, Color3.fromRGB(255, 230, 150)), "")
end

handlers.Cannon = cannonBall
handlers.Boom = boom

handlers.ShipHit = function(d)
	local ship: Model? = d.ship
	local hull = ship and ship.PrimaryPart
	if not hull then
		return
	end
	local bb = Instance.new("BillboardGui")
	bb.Size = UDim2.fromOffset(110, 40)
	bb.StudsOffset = Vector3.new(rng:NextNumber(-4, 4), 10, 0)
	bb.AlwaysOnTop = true
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Size = UDim2.fromScale(1, 1)
	t.Font = Enum.Font.GothamBlack
	t.TextScaled = true
	t.TextColor3 = Color3.fromRGB(255, 160, 90)
	t.TextStrokeTransparency = 0.2
	t.Text = "-" .. Format.short(d.damage or 0)
	t.Parent = bb
	bb.Parent = hull
	C.UI.tween(bb, 0.8, { StudsOffset = bb.StudsOffset + Vector3.new(0, 4, 0) })
	Debris:AddItem(bb, 0.85)
end

handlers.ShipSink = function(d)
	local at: Vector3 = d.pos
	for i = 0, 5 do
		task.delay(i * 0.6, function()
			boom({ pos = at + Vector3.new(rng:NextNumber(-10, 10), 0, rng:NextNumber(-10, 10)), water = true })
		end)
	end
end

handlers.Chest = function(d)
	burst(d.pos + Vector3.new(0, 2, 0), Color3.fromRGB(255, 210, 80), 40, 25, 0.9)
	FX.sound("Coins", d.pos, 0.7)
end

handlers.FruitEat = function(d)
	local actor: Model? = d.actor
	local r = actor and actor:FindFirstChild("HumanoidRootPart")
	local f = Styles.Fruits[d.key]
	if r and f then
		for i = 0, 3 do
			task.delay(i * 0.15, function()
				ring(r.Position - Vector3.new(0, 2.5, 0), rgb(f.color), 2, 16, 0.6)
			end)
		end
		burst(r.Position, rgb(f.color), 60, 25, 1)
		flash(actor :: Model, rgb(f.color), 0.8)
	end
end

function FX.Init(c)
	C = c
	Animator = c.Animator
end

function FX.Start()
	folder = Instance.new("Folder")
	folder.Name = "ClientFX"
	folder.Parent = Workspace

	Net.event("FX").OnClientEvent:Connect(function(kind: string, data: { [string]: any })
		if type(kind) ~= "string" or type(data) ~= "table" then
			return
		end
		if UI_KINDS[kind] then
			uiEvent:Fire(kind, data)
			return
		end
		local h = handlers[kind]
		if h then
			local ok, err = pcall(h, data)
			if not ok then
				warn("[FX] " .. kind .. ": " .. tostring(err))
			end
		end
	end)

	-- Camera shake after the camera updates
	RunService:BindToRenderStep("TidesShake", Enum.RenderPriority.Camera.Value + 1, function(dt)
		if shake > 0.01 then
			local cam = Workspace.CurrentCamera
			local s = shake * 0.6
			cam.CFrame = cam.CFrame * CFrame.Angles(rng:NextNumber(-s, s) * 0.03, rng:NextNumber(-s, s) * 0.03, 0) + Vector3.new(rng:NextNumber(-s, s), rng:NextNumber(-s, s), 0) * 0.3
			shake = math.max(0, shake - dt * 3.5)
		end
	end)
end

return FX
