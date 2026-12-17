--!nonstrict
-- Combat input for keyboard/mouse and gamepad (touch buttons in the HUD call the same functions).
-- The client predicts its own animations for instant feel; the server decides every result.
--
-- PC:      Left click light | R heavy | F (hold) block | Q dash | Z X C V skills
--          1 2 3 4 style (Swordsman / Brawler / Gunner / Fruit) | T Iron Will | Y Sixth Sight | G Sovereign Will
-- Gamepad: R2 light | R1 heavy | L2 (hold) block | B dash | X=Z  Y=X  L1=C  DPadUp=V
--          DPad left/right style | DPadDown Iron Will (cannons when aboard) | L3 Sixth Sight | R3 Sovereign

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Balance = require(Shared.Config.Balance)
local Styles = require(Shared.Config.Styles)
local Moves = require(Shared.Config.Moves)

local Combat = {}

local C: any
local player = Players.LocalPlayer
local B = Balance.Combat
local lastLight = 0
local combo = 0
local heavyReady = 0
local dashReady = 0
local blocking = false
local cooldowns: { [string]: { ends: number, total: number } } = {}

------------------------------------------------------------------ Helpers
local function char(): Model?
	local c = player.Character
	local hum = c and c:FindFirstChildOfClass("Humanoid")
	if c and hum and hum.Health > 0 then
		return c
	end
	return nil
end

local function root(): BasePart?
	local c = char()
	return c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
end

local function canAct(): boolean
	local c = char()
	if not c or c:GetAttribute("Stunned") or c:GetAttribute("Frozen") then
		return false
	end
	local hum = c:FindFirstChildOfClass("Humanoid")
	return hum ~= nil and hum.SeatPart == nil
end

function Combat.mode(): string
	local m = player:GetAttribute("Mode")
	return if type(m) == "string" then m else "Swordsman"
end

local function styleKey(): string
	local m = Combat.mode()
	return if m == "Fruit" then "Brawler" else m
end

-- Aim direction: toward the mouse on PC, along the camera on touch/gamepad.
function Combat.aim(): Vector3
	local cam = Workspace.CurrentCamera
	local r = root()
	if UserInputService.MouseEnabled and not UserInputService.TouchEnabled and r then
		local m = UserInputService:GetMouseLocation()
		local ray = cam:ViewportPointToRay(m.X, m.Y)
		local params = RaycastParams.new()
		params.FilterType = Enum.RaycastFilterType.Exclude
		params.FilterDescendantsInstances = { player.Character, Workspace:FindFirstChild("ClientFX") }
		local hit = Workspace:Raycast(ray.Origin, ray.Direction * 500, params)
		local point = if hit then hit.Position else ray.Origin + ray.Direction * 500
		local d = point - r.Position
		if d.Magnitude > 2 then
			return d.Unit
		end
	end
	return cam.CFrame.LookVector
end

local function face(dir: Vector3)
	local r = root()
	if not r then
		return
	end
	local flat = Vector3.new(dir.X, 0, dir.Z)
	if flat.Magnitude > 0.05 then
		r.CFrame = CFrame.lookAt(r.Position, r.Position + flat.Unit)
	end
end

------------------------------------------------------------------ Cooldowns (filled by the server's Cooldown messages)
function Combat.cooldownLeft(id: string): (number, number)
	local c = cooldowns[id]
	if not c then
		return 0, 1
	end
	return math.max(0, c.ends - os.clock()), c.total
end

function Combat.skillId(slot: string): string?
	local m = Combat.mode()
	local owner = m
	if m == "Fruit" then
		local p = C.State.get()
		owner = p and p.fruit or ""
	end
	if owner == "" then
		return nil
	end
	local id = owner .. "_" .. slot
	return if Moves[id] then id else nil
end

function Combat.skillUnlocked(slot: string): boolean
	local p = C.State.get()
	if not p then
		return false
	end
	local m = Combat.mode()
	local entry
	if m == "Fruit" then
		entry = p.fruitMastery and p.fruitMastery[p.fruit]
	else
		entry = p.mastery and p.mastery[m]
	end
	local lvl = entry and entry.level or 0
	return lvl >= (Balance.Mastery.SkillUnlock[slot] or math.huge)
end

------------------------------------------------------------------ Actions
function Combat.light()
	local c = char()
	if not c or not canAct() or blocking then
		return
	end
	if C.Ships.aboardHelm() then
		return
	end
	local now = os.clock()
	local info = Styles.Info[styleKey()]
	local interval = B.LightInterval * (info.lightIntervalMult or 1)
	if now - lastLight < interval then
		return
	end
	if now - lastLight > B.ComboReset then
		combo = 0
	end
	combo = combo % B.ComboLength + 1
	lastLight = now
	local aim = Combat.aim()
	face(aim)
	C.FX.playLight({ actor = c, i = combo, style = styleKey(), aim = aim })
	C.State.action("Light", { aim = aim })
end

function Combat.heavy()
	local c = char()
	if not c or not canAct() then
		return
	end
	local now = os.clock()
	if now < heavyReady then
		return
	end
	heavyReady = now + B.HeavyCooldown
	cooldowns.Heavy = { ends = heavyReady, total = B.HeavyCooldown }
	local aim = Combat.aim()
	face(aim)
	Combat.setBlock(false)
	C.FX.playHeavy({ actor = c, style = styleKey(), aim = aim, windup = B.HeavyWindup })
	C.State.action("Heavy", { aim = aim })
end

function Combat.setBlock(on: boolean)
	if blocking == on then
		return
	end
	if on and not canAct() then
		return
	end
	blocking = on
	C.Animator.hold(player.Character, if on then require(Shared.Anim.Poses).Block else nil)
	C.State.action("Block", { on = on })
end

function Combat.dash()
	local c = char()
	local r = root()
	if not c or not r or not canAct() then
		return
	end
	local now = os.clock()
	if now < dashReady then
		return
	end
	local p = C.State.get()
	local unbound = p and p.fruit == ""
	local cd = B.DashCooldown * (if unbound then Balance.Damage.UnboundDashCooldownMult else 1)
	dashReady = now + cd
	cooldowns.Dash = { ends = dashReady, total = cd }
	local hum = c:FindFirstChildOfClass("Humanoid") :: Humanoid
	local dir = hum.MoveDirection
	if dir.Magnitude < 0.1 then
		dir = r.CFrame.LookVector
	end
	dir = Vector3.new(dir.X, 0, dir.Z).Unit
	local mult = if player:GetAttribute("Passive") == "NightVeil" then Styles.FruitRules.NightVeilDashMult else 1
	Combat.setBlock(false)
	C.Movement.push(dir * B.DashSpeed * mult, B.DashDuration)
	C.FX.playDash({ actor = c, dir = dir })
	C.State.action("Dash", { dir = dir })
end

function Combat.skill(slot: string)
	local c = char()
	if not c or not canAct() then
		return
	end
	local id = Combat.skillId(slot)
	if not id then
		C.HUD.toast("Eat a cursed fruit to use fruit skills", "warn")
		return
	end
	if not Combat.skillUnlocked(slot) then
		C.HUD.toast(("[%s] unlocks at mastery %d"):format(slot, Balance.Mastery.SkillUnlock[slot]), "warn")
		return
	end
	if Combat.cooldownLeft(id) > 0 then
		return
	end
	local move = Moves[id]
	if (player:GetAttribute("Energy") or 0) < move.energy then
		C.HUD.toast("Not enough energy", "warn")
		return
	end
	local aim = Combat.aim()
	face(aim)
	Combat.setBlock(false)
	C.State.action("Skill", { slot = slot, aim = aim })
end

function Combat.setStyle(mode: string)
	if mode == "Fruit" then
		local p = C.State.get()
		if not p or p.fruit == "" then
			C.HUD.toast("You haven't eaten a cursed fruit yet", "warn")
			return
		end
	end
	C.State.action("Style", { mode = mode })
end

local STYLE_CYCLE = { "Swordsman", "Brawler", "Gunner", "Fruit" }
function Combat.cycleStyle(step: number)
	local cur = table.find(STYLE_CYCLE, Combat.mode()) or 1
	local p = C.State.get()
	for i = 1, 4 do
		local nextMode = STYLE_CYCLE[(cur - 1 + step * i) % 4 + 1]
		if nextMode ~= "Fruit" or (p and p.fruit ~= "") then
			Combat.setStyle(nextMode)
			return
		end
	end
end

function Combat.toggleWill(kind: string)
	local c = player.Character
	if not c then
		return
	end
	C.State.action(kind, { on = not c:GetAttribute(kind) })
end

function Combat.sovereign()
	local p = C.State.get()
	if not p or not p.willpower.Sovereign then
		C.HUD.toast("Sovereign Will is locked. Roll for it in the Willpower menu.", "warn")
		return
	end
	if Combat.cooldownLeft("Sovereign") > 0 then
		return
	end
	C.State.action("Sovereign", {})
end

------------------------------------------------------------------ Input
local KEYS: { [Enum.KeyCode]: () -> () } = {
	[Enum.KeyCode.R] = Combat.heavy,
	[Enum.KeyCode.Q] = Combat.dash,
	[Enum.KeyCode.Z] = function()
		Combat.skill("Z")
	end,
	[Enum.KeyCode.X] = function()
		Combat.skill("X")
	end,
	[Enum.KeyCode.C] = function()
		Combat.skill("C")
	end,
	[Enum.KeyCode.V] = function()
		Combat.skill("V")
	end,
	[Enum.KeyCode.One] = function()
		Combat.setStyle("Swordsman")
	end,
	[Enum.KeyCode.Two] = function()
		Combat.setStyle("Brawler")
	end,
	[Enum.KeyCode.Three] = function()
		Combat.setStyle("Gunner")
	end,
	[Enum.KeyCode.Four] = function()
		Combat.setStyle("Fruit")
	end,
	[Enum.KeyCode.T] = function()
		Combat.toggleWill("IronWill")
	end,
	[Enum.KeyCode.Y] = function()
		Combat.toggleWill("SixthSight")
	end,
	[Enum.KeyCode.G] = Combat.sovereign,
	-- gamepad
	[Enum.KeyCode.ButtonR1] = Combat.heavy,
	[Enum.KeyCode.ButtonB] = Combat.dash,
	[Enum.KeyCode.ButtonX] = function()
		Combat.skill("Z")
	end,
	[Enum.KeyCode.ButtonY] = function()
		Combat.skill("X")
	end,
	[Enum.KeyCode.ButtonL1] = function()
		Combat.skill("C")
	end,
	[Enum.KeyCode.DPadUp] = function()
		Combat.skill("V")
	end,
	[Enum.KeyCode.DPadLeft] = function()
		Combat.cycleStyle(-1)
	end,
	[Enum.KeyCode.DPadRight] = function()
		Combat.cycleStyle(1)
	end,
	[Enum.KeyCode.DPadDown] = function()
		if C.Ships.aboard() then
			C.Ships.fire()
		else
			Combat.toggleWill("IronWill")
		end
	end,
	[Enum.KeyCode.ButtonL3] = function()
		Combat.toggleWill("SixthSight")
	end,
	[Enum.KeyCode.ButtonR3] = Combat.sovereign,
}

function Combat.Init(c)
	C = c
end

function Combat.Start()
	C.FX.UIEvent:Connect(function(kind, data)
		if kind == "Cooldown" and type(data.id) == "string" and type(data.duration) == "number" then
			cooldowns[data.id] = { ends = os.clock() + data.duration, total = data.duration }
		end
	end)

	UserInputService.InputBegan:Connect(function(input, processed)
		if processed or UserInputService:GetFocusedTextBox() then
			return
		end
		if C.Menu.isOpen() then
			return
		end
		if input.UserInputType == Enum.UserInputType.MouseButton1 or input.KeyCode == Enum.KeyCode.ButtonR2 then
			Combat.light()
		elseif input.KeyCode == Enum.KeyCode.F or input.KeyCode == Enum.KeyCode.ButtonL2 then
			Combat.setBlock(true)
		else
			local fn = KEYS[input.KeyCode]
			if fn then
				fn()
			end
		end
	end)
	UserInputService.InputEnded:Connect(function(input)
		if input.KeyCode == Enum.KeyCode.F or input.KeyCode == Enum.KeyCode.ButtonL2 then
			Combat.setBlock(false)
		end
	end)

	-- holding attack keeps the combo going
	task.spawn(function()
		while true do
			task.wait(0.05)
			if not C.Menu.isOpen() and not UserInputService:GetFocusedTextBox() then
				local held = UserInputService:IsMouseButtonPressed(Enum.UserInputType.MouseButton1) and not UserInputService.TouchEnabled
				for _, pad in UserInputService:GetConnectedGamepads() do
					if UserInputService:IsGamepadButtonDown(pad, Enum.KeyCode.ButtonR2) then
						held = true
					end
				end
				if held or C.HUD.attackHeld() then
					Combat.light()
				end
			end
		end
	end)

	player.CharacterAdded:Connect(function()
		blocking = false
		combo = 0
	end)
end

return Combat
