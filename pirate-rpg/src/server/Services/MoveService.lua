--!nonstrict
-- Executes skills (Config/Moves) for players and NPCs. Hit detection uses server positions only.
-- Clients get one "Move" FX message with everything they need to draw it (aim, target, rain spots,
-- projectile directions), so visuals line up with what the server simulates.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Util = require(Shared.Util)

local MoveService = {}

local Reg: any
local rng = Random.new()

type Projectile = {
	actor: Model,
	move: any,
	ctx: { [string]: any },
	pos: Vector3,
	vel: Vector3,
	traveled: number,
}

local projectiles: { Projectile } = {}

local function hitFor(move: any, ctx: { [string]: any }, origin: Vector3, tick: number?, ticks: number?): { [string]: any }
	local last = tick == nil or tick == ticks
	return {
		base = move.damage,
		scaling = move.scaling,
		kind = "Skill",
		moveId = move.id,
		mastery = ctx.mastery,
		knockback = if last then move.knockback else 0,
		launch = if tick == nil or tick == 1 then move.launch else 0,
		stun = move.stun or 0.25,
		status = move.status,
		breaksBlock = move.breaksBlock,
		color = move.fx.color,
		origin = origin,
	}
end

local function hitAll(actor: Model, victims: { Model }, hit: { [string]: any })
	for _, v in victims do
		Reg.CombatService.applyHit(actor, v, hit)
	end
end

-- Finds the ground under a point (or keeps the height if there is none).
local function ground(point: Vector3): Vector3
	local res = Reg.CombatService.worldRay(point + Vector3.new(0, 30, 0), Vector3.new(0, -90, 0))
	if res then
		return res.Position
	end
	return Vector3.new(point.X, math.max(point.Y - 3, 0), point.Z)
end

local function targetPoint(root: BasePart, aim: Vector3, maxDist: number, wanted: Vector3?): Vector3
	local origin = root.Position
	local p: Vector3
	if wanted then
		local off = Util.flat(wanted - origin) * math.min(maxDist, (Vector3.new(wanted.X, origin.Y, wanted.Z) - origin).Magnitude)
		p = origin + off
	else
		p = origin + Util.flat(aim) * maxDist
	end
	return ground(p)
end

local function spawnProjectiles(actor: Model, move: any, ctx: { [string]: any }, origin: Vector3, dirs: { Vector3 })
	local hb = move.hitbox
	for _, d in dirs do
		table.insert(projectiles, {
			actor = actor,
			move = move,
			ctx = ctx,
			pos = origin,
			vel = d * hb.speed,
			traveled = 0,
		})
	end
end

local function explode(actor: Model, move: any, ctx: { [string]: any }, at: Vector3)
	Reg.Remote.fx("Blast", { pos = at, radius = move.hitbox.explode, color = move.fx.color, color2 = move.fx.color2 })
	hitAll(actor, Reg.CombatService.targetsInSphere(at, move.hitbox.explode, actor), hitFor(move, ctx, at))
end

local function stepProjectiles(dt: number)
	local CS = Reg.CombatService
	for i = #projectiles, 1, -1 do
		local pr = projectiles[i]
		local hb = pr.move.hitbox
		local done = false
		if not pr.actor.Parent then
			done = true
		else
			local vel = pr.vel - Vector3.new(0, (hb.gravity or 0) * dt, 0)
			local step = vel * dt
			local newPos = pr.pos + step
			-- first damageable target along the path
			local victim: Model? = nil
			local best = math.huge
			for _, v in CS.targetsAlongSegment(pr.pos, newPos, hb.radius * 2, pr.actor) do
				if CS.canDamage(pr.actor, v) then
					local d = ((Util.root(v) :: BasePart).Position - pr.pos).Magnitude
					if d < best then
						best = d
						victim = v
					end
				end
			end
			local wall = CS.worldRay(pr.pos, step)
			if victim then
				local at = (Util.root(victim) :: BasePart).Position
				if hb.explode then
					explode(pr.actor, pr.move, pr.ctx, at)
				else
					local actorRoot = Util.root(pr.actor)
					local origin = if pr.move.status and pr.move.status.kind == "Pull" and actorRoot then actorRoot.Position else pr.pos
					CS.applyHit(pr.actor, victim, hitFor(pr.move, pr.ctx, origin))
				end
				done = true
			elseif wall then
				if hb.explode then
					explode(pr.actor, pr.move, pr.ctx, wall.Position)
				end
				done = true
			else
				pr.pos = newPos
				pr.vel = vel
				pr.traveled += step.Magnitude
				if pr.traveled >= hb.range then
					if hb.explode then
						explode(pr.actor, pr.move, pr.ctx, newPos)
					end
					done = true
				end
			end
		end
		if done then
			table.remove(projectiles, i)
		end
	end
end

-- Repeats `fn(tick)` `hits` times, `interval` apart, while the actor is alive and not stunned.
local function repeatHits(actor: Model, move: any, fn: (number, number) -> ())
	local hits = move.hits or 1
	for t = 1, hits do
		if not Util.alive(actor) then
			return
		end
		if t > 1 and Reg.StatusService.isStunned(actor) then
			return
		end
		fn(t, hits)
		if t < hits then
			task.wait(move.interval)
		end
	end
end

local function applyBuff(actor: Model, move: any)
	local b = move.buff
	Reg.StatusService.buff(actor, b.damage, b.defense, b.dur)
	actor:SetAttribute("Apex", true)
	local hum = Util.humanoid(actor)
	local scaled: { [NumberValue]: number } = {}
	if hum then
		for _, n in { "BodyHeightScale", "BodyWidthScale", "BodyDepthScale", "HeadScale" } do
			local v = hum:FindFirstChild(n)
			if v and v:IsA("NumberValue") then
				scaled[v] = v.Value
				v.Value *= b.scale
			end
		end
	end
	task.delay(b.dur, function()
		actor:SetAttribute("Apex", nil)
		for v, orig in scaled do
			if v.Parent then
				v.Value = orig
			end
		end
	end)
end

-- Runs a move. ctx: { player = Player?, mastery = string?, targetPos = Vector3? (NPC aim point) }
function MoveService.execute(actor: Model, move: any, aim: Vector3, ctx: { [string]: any })
	local root = Util.root(actor)
	if not root then
		return
	end
	local CS = Reg.CombatService
	local hb = move.hitbox
	local flatAim = Util.flat(aim)
	local data: { [string]: any } = { actor = actor, id = move.id, aim = flatAim, predicted = ctx.player ~= nil }

	local target: Vector3? = nil
	if hb.shape == "Ground" or hb.shape == "Rain" then
		target = targetPoint(root, flatAim, hb.fwd, ctx.targetPos)
		data.target = target
	end
	local rain: { Vector3 }? = nil
	if hb.shape == "Rain" then
		local spots = {}
		for _ = 1, hb.count do
			local a = rng:NextNumber() * math.pi * 2
			local r = math.sqrt(rng:NextNumber()) * hb.radius
			table.insert(spots, ground((target :: Vector3) + Vector3.new(math.cos(a) * r, 0, math.sin(a) * r)))
		end
		rain = spots
		data.rain = spots
	end
	local dirs: { Vector3 }? = nil
	if hb.shape == "Projectile" then
		local list = {}
		local count = hb.count or 1
		local spread = math.rad(hb.spread or 0)
		local base = if (hb.gravity or 0) > 0 then (flatAim + Vector3.new(0, 0.35, 0)).Unit else aim
		if (hb.gravity or 0) == 0 and math.abs(aim.Y) > 0.6 then
			base = (flatAim + Vector3.new(0, math.sign(aim.Y) * 0.6, 0)).Unit
		end
		for i = 1, count do
			local yaw = if count > 1 then -spread / 2 + spread * (i - 1) / (count - 1) else 0
			table.insert(list, (CFrame.fromAxisAngle(Vector3.yAxis, yaw) * base).Unit)
		end
		dirs = list
		data.dirs = list
		data.origin = root.Position + flatAim * 2
	end

	Reg.StatusService.setBusy(actor, move.windup + 0.15)
	Reg.Remote.fx("Move", data)
	Reg.NPCService.onThreat(actor, move.windup)

	if move.selfLeap then
		CS.applyVelocity(actor, Vector3.new(0, move.selfLeap, 0) + flatAim * 12, 0.2)
	end

	task.delay(move.windup, function()
		if Reg.StatusService.isImpaired(actor) then
			return -- interrupted during the windup
		end
		local r = Util.root(actor)
		if not r then
			return
		end
		local shape = hb.shape
		if shape == "Box" then
			repeatHits(actor, move, function(t, n)
				local rr = Util.root(actor) :: BasePart
				local cf = CFrame.lookAt(rr.Position, rr.Position + flatAim) * CFrame.new(0, 0, -hb.fwd)
				hitAll(actor, CS.targetsInBox(cf, Vector3.new(hb.w, hb.h, hb.d), actor), hitFor(move, ctx, rr.Position, t, n))
			end)
		elseif shape == "Sphere" then
			repeatHits(actor, move, function(t, n)
				local rr = Util.root(actor) :: BasePart
				local c = rr.Position + flatAim * hb.fwd
				hitAll(actor, CS.targetsInSphere(c, hb.radius, actor), hitFor(move, ctx, rr.Position, t, n))
			end)
		elseif shape == "Self" then
			repeatHits(actor, move, function(t, n)
				local rr = Util.root(actor) :: BasePart
				hitAll(actor, CS.targetsInSphere(rr.Position, hb.radius, actor), hitFor(move, ctx, rr.Position, t, n))
			end)
		elseif shape == "Line" then
			local start = r.Position
			local dir = flatAim * hb.length
			local wall = CS.worldRay(start, dir)
			local finish = if wall then wall.Position else start + dir
			hitAll(actor, CS.targetsAlongSegment(start, finish, hb.width, actor), hitFor(move, ctx, start))
		elseif shape == "Dash" then
			local start = r.Position
			local dir = flatAim * hb.distance
			local wall = CS.worldRay(start, dir)
			local finish = if wall then wall.Position - flatAim * 2 else start + dir
			local dashTime = 0.22
			Reg.StatusService.iframes(actor, dashTime)
			CS.applyVelocity(actor, (finish - start) / dashTime, dashTime)
			task.wait(dashTime)
			if Util.alive(actor) then
				hitAll(actor, CS.targetsAlongSegment(start, finish, hb.width, actor), hitFor(move, ctx, start))
			end
		elseif shape == "Ground" then
			task.wait(hb.delay or 0)
			local at = target :: Vector3
			repeatHits(actor, move, function(t, n)
				hitAll(actor, CS.targetsInSphere(at, hb.radius, actor), hitFor(move, ctx, at, t, n))
			end)
		elseif shape == "Rain" then
			for i, spot in rain :: { Vector3 } do
				if not actor.Parent then
					break
				end
				hitAll(actor, CS.targetsInSphere(spot, hb.hitRadius, actor), hitFor(move, ctx, spot, i, #(rain :: { Vector3 })))
				task.wait(hb.interval)
			end
		elseif shape == "Projectile" then
			local rr = Util.root(actor) :: BasePart
			spawnProjectiles(actor, move, ctx, rr.Position + flatAim * 2, dirs :: { Vector3 })
		elseif shape == "Buff" then
			applyBuff(actor, move)
		end
		if move.buff and shape ~= "Buff" then
			applyBuff(actor, move)
		end
	end)
end

function MoveService.Init(reg: any)
	Reg = reg
end

function MoveService.Start()
	RunService.Heartbeat:Connect(stepProjectiles)
end

return MoveService
