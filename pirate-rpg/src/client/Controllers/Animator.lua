--!nonstrict
-- Procedural animation: plays the keyframe poses from Shared/Anim/Poses on any character
-- (players and NPCs, R15 or R6) by writing Motor6D.Transform every frame.
-- If an animation asset id is set in Config/Assets, that animation plays instead.
--
-- Layers per model: walk (NPC legs/arms swing, from speed) < hold (looping, e.g. Block) < action (one-shot).

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Poses = require(Shared.Anim.Poses)
local Assets = require(Shared.Config.Assets)

local Animator = {}

type Track = { anim: any, start: number, speed: number, key: string? }
type ModelState = {
	joints: { [string]: Motor6D },
	rig: string,
	action: Track?,
	hold: Track?,
	walkPhase: number,
	walkWeight: number,
	npc: boolean,
}

local states: { [Model]: ModelState } = {}
local loadedTracks: { [Model]: { [string]: AnimationTrack } } = {}
local rad = math.rad

local function jointsFor(model: Model): ({ [string]: Motor6D }, string)
	local hum = model:FindFirstChildOfClass("Humanoid")
	local isR6 = hum ~= nil and hum.RigType == Enum.HumanoidRigType.R6
	local map = if isR6 then Poses.R6 else Poses.R15
	local out = {}
	for short, name in map do
		local m = model:FindFirstChild(name, true)
		if m and m:IsA("Motor6D") then
			out[short] = m
		end
	end
	return out, if isR6 then "R6" else "R15"
end

local function stateOf(model: Model): ModelState?
	local s = states[model]
	if s then
		return s
	end
	if not model:FindFirstChildOfClass("Humanoid") then
		return nil
	end
	local joints, rig = jointsFor(model)
	s = { joints = joints, rig = rig, action = nil, hold = nil, walkPhase = 0, walkWeight = 0, npc = model:GetAttribute("NPC") == true }
	states[model] = s
	model.AncestryChanged:Connect(function(_, parent)
		if parent == nil then
			states[model] = nil
			loadedTracks[model] = nil
		end
	end)
	return s
end

-- Plays an uploaded animation if one is configured for `key`. Returns true if it did.
local function playAsset(model: Model, key: string?, speed: number): boolean
	if not key then
		return false
	end
	local id = Assets.Animations[key]
	if type(id) ~= "number" or id == 0 then
		return false
	end
	local hum = model:FindFirstChildOfClass("Humanoid")
	local animator = hum and hum:FindFirstChildOfClass("Animator")
	if not animator then
		return false
	end
	loadedTracks[model] = loadedTracks[model] or {}
	local track = loadedTracks[model][key]
	if not track then
		local a = Instance.new("Animation")
		a.AnimationId = "rbxassetid://" .. id
		local ok, t = pcall(function()
			return animator:LoadAnimation(a)
		end)
		if not ok then
			return false
		end
		track = t
		track.Priority = Enum.AnimationPriority.Action
		loadedTracks[model][key] = track
	end
	track:Play(0.05, 1, speed)
	return true
end

function Animator.play(model: Model?, anim: any, key: string?, speed: number?)
	if not model or not anim then
		return
	end
	if playAsset(model, key, speed or 1) then
		return
	end
	local s = stateOf(model)
	if s then
		s.action = { anim = anim, start = os.clock(), speed = speed or 1, key = key }
	end
end

function Animator.hold(model: Model?, anim: any?)
	if not model then
		return
	end
	local s = stateOf(model)
	if s then
		s.hold = if anim then { anim = anim, start = os.clock(), speed = 1 } else nil
	end
end

-- Hit-stop: holds the current action pose for `t` seconds.
function Animator.freeze(model: Model?, t: number)
	local s = model and states[model]
	if s and s.action then
		s.action.start += t
	end
end

function Animator.stop(model: Model?)
	local s = model and states[model]
	if s then
		s.action = nil
	end
end

-- Pose of an animation at normalized time t: { joint = {x,y,z} degrees }
local function sample(anim: any, t: number): { [string]: { number } }
	local keys = anim.keys
	local out = {}
	local joints = {}
	for _, k in keys do
		for j in k.j do
			joints[j] = true
		end
	end
	local a, b = keys[1], keys[#keys]
	for i = 1, #keys - 1 do
		if t >= keys[i].t and t <= keys[i + 1].t then
			a, b = keys[i], keys[i + 1]
			break
		end
	end
	local span = b.t - a.t
	local f = if span > 0 then math.clamp((t - a.t) / span, 0, 1) else 1
	f = f * f * (3 - 2 * f) -- smoothstep
	for j in joints do
		local va = a.j[j] or { 0, 0, 0 }
		local vb = b.j[j] or { 0, 0, 0 }
		out[j] = { va[1] + (vb[1] - va[1]) * f, va[2] + (vb[2] - va[2]) * f, va[3] + (vb[3] - va[3]) * f }
	end
	return out
end

local function trackPose(tr: Track?, now: number): ({ [string]: { number } }?, number, boolean)
	if not tr then
		return nil, 0, false
	end
	local dur = tr.anim.dur / tr.speed
	local el = now - tr.start
	local t: number
	local done = false
	if tr.anim.loop then
		t = (el % dur) / dur
	else
		t = el / dur
		if t >= 1 then
			done = true
			t = 1
		end
	end
	-- fade in quickly, fade out at the very end
	local w = math.clamp(el / 0.05, 0, 1)
	if not tr.anim.loop then
		w = math.min(w, math.clamp((1 - t) / 0.12, 0, 1))
	end
	return sample(tr.anim, t), w, done
end

local function toCFrame(motor: Motor6D, deg: { number }): CFrame
	local r = CFrame.Angles(rad(deg[1]), rad(deg[2]), rad(deg[3]))
	local q = motor.C0.Rotation
	return q:Inverse() * r * q
end

local walkAnim = Poses.Walk

local function step()
	local now = os.clock()
	for model, s in states do
		if not model.Parent then
			states[model] = nil
		else
			local final: { [string]: { CFrame } } = {}
			local weights: { [string]: number } = {}
			-- NPC walk cycle from movement speed
			if s.npc then
				local root = model:FindFirstChild("HumanoidRootPart") :: BasePart?
				local speed = if root then (root.AssemblyLinearVelocity * Vector3.new(1, 0, 1)).Magnitude else 0
				local target = math.clamp(speed / 14, 0, 1)
				s.walkWeight += (target - s.walkWeight) * 0.2
				s.walkPhase = (s.walkPhase + speed / 16 * (1 / 60) / walkAnim.dur) % 1
				if s.walkWeight > 0.02 then
					local pose = sample(walkAnim, s.walkPhase)
					for j, deg in pose do
						local m = s.joints[j]
						if m then
							final[j] = { toCFrame(m, deg) }
							weights[j] = s.walkWeight
						end
					end
				end
			end
			for _, layer in { "hold", "action" } do
				local tr = s[layer]
				local pose, w, done = trackPose(tr, now)
				if done then
					s[layer] = nil
				end
				if pose and w > 0 then
					for j, deg in pose do
						local m = s.joints[j]
						if m then
							local cf = toCFrame(m, deg)
							if final[j] and weights[j] then
								final[j] = { final[j][1]:Lerp(cf, w) }
								weights[j] = math.max(weights[j], w)
							else
								final[j] = { cf }
								weights[j] = w
							end
						end
					end
				end
			end
			for j, cfs in final do
				local m = s.joints[j]
				if m and m.Parent then
					m.Transform = m.Transform:Lerp(cfs[1], weights[j] or 1)
				end
			end
		end
	end
end

-- Registers NPCs so they get walk cycles even with no action playing.
local function watchNPCs()
	local folder = Workspace:WaitForChild("NPCs", 30)
	if not folder then
		return
	end
	local function add(m: Instance)
		if m:IsA("Model") then
			task.defer(function()
				stateOf(m)
			end)
		end
	end
	folder.ChildAdded:Connect(add)
	for _, m in folder:GetChildren() do
		add(m)
	end
end

function Animator.Init(_c) end

function Animator.Start()
	RunService.Stepped:Connect(step)
	task.spawn(watchNPCs)
	Players.LocalPlayer.CharacterAdded:Connect(function(char)
		task.defer(function()
			states[char] = nil
			stateOf(char)
		end)
	end)
end

return Animator
