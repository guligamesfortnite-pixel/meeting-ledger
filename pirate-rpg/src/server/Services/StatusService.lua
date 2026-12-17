--!nonstrict
-- Per-character combat status for players and NPCs alike: stun, slow, burn, freeze, block,
-- posture, dodge frames, buffs and kill credit. Movement speed is derived from this every change.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Balance = require(Shared.Config.Balance)
local Util = require(Shared.Util)

local StatusService = {}

local Reg: any

export type State = {
	model: Model,
	stunUntil: number,
	slowUntil: number,
	slowAmount: number,
	iframeUntil: number,
	blocking: boolean,
	blockStart: number,
	posture: number,
	burnUntil: number,
	burnDps: number,
	burnSource: Model?,
	blindUntil: number,
	buffUntil: number,
	buffDamage: number,
	buffDefense: number,
	airHits: number,
	lastHitBy: Model?,
	lastHitPlayer: Player?,
	lastHitTime: number,
	busyUntil: number,
}

local states: { [Model]: State } = {}

function StatusService.get(model: Model): State
	local s = states[model]
	if not s then
		s = {
			model = model,
			stunUntil = 0,
			slowUntil = 0,
			slowAmount = 0,
			iframeUntil = 0,
			blocking = false,
			blockStart = 0,
			posture = 0,
			burnUntil = 0,
			burnDps = 0,
			burnSource = nil,
			blindUntil = 0,
			buffUntil = 0,
			buffDamage = 0,
			buffDefense = 0,
			airHits = 0,
			lastHitBy = nil,
			lastHitPlayer = nil,
			lastHitTime = 0,
			busyUntil = 0,
		}
		states[model] = s
		model.AncestryChanged:Connect(function(_, parent)
			if parent == nil then
				states[model] = nil
			end
		end)
	end
	return s
end

function StatusService.clear(model: Model)
	states[model] = nil
end

local function baseSpeed(model: Model): number
	local p = Players:GetPlayerFromCharacter(model)
	if p then
		local v = p:GetAttribute("BaseSpeed")
		return if type(v) == "number" then v else Balance.Combat.BaseWalkSpeed
	end
	local v = model:GetAttribute("BaseSpeed")
	return if type(v) == "number" then v else 16
end

-- Recomputes WalkSpeed from status. Called on every status change and by the tick loop.
function StatusService.refreshSpeed(model: Model)
	local hum = Util.humanoid(model)
	if not hum or hum.Health <= 0 then
		return
	end
	local s = StatusService.get(model)
	local now = os.clock()
	local speed = baseSpeed(model)
	if now < s.stunUntil then
		speed = 0
	else
		if s.blocking then
			speed = math.min(speed, Balance.Combat.BlockWalkSpeed)
		end
		if now < s.slowUntil then
			speed *= 1 - s.slowAmount
		end
		local aura = model:GetAttribute("AuraSlow")
		if type(aura) == "number" and aura > 0 then
			speed *= 1 - aura
		end
	end
	hum.WalkSpeed = speed
	model:SetAttribute("Stunned", now < s.stunUntil)
end

function StatusService.isStunned(model: Model?): boolean
	if not model then
		return true
	end
	local s = states[model]
	return s ~= nil and os.clock() < s.stunUntil
end

-- Stunned or dead.
function StatusService.isImpaired(model: Model?): boolean
	if not model or not Util.alive(model) then
		return true
	end
	return StatusService.isStunned(model)
end

function StatusService.stun(model: Model, duration: number)
	if duration <= 0 then
		return
	end
	local s = StatusService.get(model)
	s.stunUntil = math.max(s.stunUntil, os.clock() + duration)
	s.blocking = false
	model:SetAttribute("Blocking", false)
	StatusService.refreshSpeed(model)
	task.delay(duration + 0.02, function()
		if model.Parent then
			StatusService.refreshSpeed(model)
		end
	end)
end

function StatusService.slow(model: Model, amount: number, duration: number)
	local s = StatusService.get(model)
	s.slowAmount = math.clamp(math.max(amount, if os.clock() < s.slowUntil then s.slowAmount else 0), 0, 0.8)
	s.slowUntil = math.max(s.slowUntil, os.clock() + duration)
	StatusService.refreshSpeed(model)
	task.delay(duration + 0.02, function()
		if model.Parent then
			StatusService.refreshSpeed(model)
		end
	end)
end

function StatusService.burn(model: Model, dps: number, duration: number, source: Model?)
	local s = StatusService.get(model)
	s.burnDps = math.max(dps, if os.clock() < s.burnUntil then s.burnDps else 0)
	s.burnUntil = math.max(s.burnUntil, os.clock() + duration)
	s.burnSource = source
	model:SetAttribute("Burning", true)
end

function StatusService.blind(model: Model, duration: number)
	local s = StatusService.get(model)
	s.blindUntil = math.max(s.blindUntil, os.clock() + duration)
	local p = Players:GetPlayerFromCharacter(model)
	if p then
		Reg.Remote.fxTo(p, "Blind", { duration = duration })
	end
end

function StatusService.isBlind(model: Model): boolean
	local s = states[model]
	return s ~= nil and os.clock() < s.blindUntil
end

function StatusService.iframes(model: Model, duration: number)
	local s = StatusService.get(model)
	s.iframeUntil = math.max(s.iframeUntil, os.clock() + duration)
end

function StatusService.hasIFrames(model: Model): boolean
	local s = states[model]
	return s ~= nil and os.clock() < s.iframeUntil
end

function StatusService.setBlocking(model: Model, on: boolean)
	local s = StatusService.get(model)
	if on and (os.clock() < s.stunUntil or not Util.alive(model)) then
		on = false
	end
	if on and not s.blocking then
		s.blockStart = os.clock()
	end
	s.blocking = on
	model:SetAttribute("Blocking", on)
	StatusService.refreshSpeed(model)
end

function StatusService.buff(model: Model, damage: number, defense: number, duration: number)
	local s = StatusService.get(model)
	s.buffDamage = damage
	s.buffDefense = defense
	s.buffUntil = os.clock() + duration
end

function StatusService.buffs(model: Model): (number, number)
	local s = states[model]
	if s and os.clock() < s.buffUntil then
		return s.buffDamage, s.buffDefense
	end
	return 0, 0
end

-- Busy = in the windup or recovery of an action; another action can't start.
function StatusService.setBusy(model: Model, duration: number)
	local s = StatusService.get(model)
	s.busyUntil = math.max(s.busyUntil, os.clock() + duration)
end

function StatusService.isBusy(model: Model): boolean
	local s = states[model]
	return s ~= nil and os.clock() < s.busyUntil
end

function StatusService.recordHit(victim: Model, attacker: Model)
	local s = StatusService.get(victim)
	s.lastHitBy = attacker
	s.lastHitPlayer = Players:GetPlayerFromCharacter(attacker)
	s.lastHitTime = os.clock()
end

-- Who gets credit for this model's defeat (within the kill-credit window).
function StatusService.killer(victim: Model): (Model?, Player?)
	local s = states[victim]
	if not s or os.clock() - s.lastHitTime > Balance.Combat.KillCreditWindow then
		return nil, nil
	end
	return s.lastHitBy, s.lastHitPlayer
end

function StatusService.Init(reg: any)
	Reg = reg
end

function StatusService.Start()
	-- 4 Hz: burn damage, posture recovery, timers that end.
	task.spawn(function()
		local DT = 0.25
		while true do
			task.wait(DT)
			local now = os.clock()
			for model, s in states do
				local hum = Util.humanoid(model)
				if hum and hum.Health > 0 then
					if now < s.burnUntil and s.burnDps > 0 then
						local dmg = s.burnDps * DT
						if s.burnSource then
							StatusService.recordHit(model, s.burnSource)
						end
						hum:TakeDamage(dmg)
					elseif model:GetAttribute("Burning") then
						model:SetAttribute("Burning", nil)
					end
					if not s.blocking and s.posture > 0 then
						s.posture = math.max(0, s.posture - Balance.Combat.PostureRegen * DT)
					end
				end
			end
		end
	end)
end

return StatusService
