--!nonstrict
-- Heads-up display: health, energy, level/XP, Doubloons and bounty, the skill bar (doubles as
-- touch buttons), willpower chips, touch combat buttons, toasts, banners (bounty, level, quest),
-- crew invites/challenges, ship and crew-battle readouts, harbor label, drowning warning.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Net = require(Shared.Net)
local Balance = require(Shared.Config.Balance)
local Moves = require(Shared.Config.Moves)
local Styles = require(Shared.Config.Styles)
local Format = require(Shared.Logic.Format)
local Progression = require(Shared.Logic.Progression)

local HUD = {}

local C: any
local UI: any
local player = Players.LocalPlayer
local gui: ScreenGui
local attackDown = false
local toastHolder: Frame
local bannerHolder: Frame

local KIND_COLORS = {
	info = Color3.fromRGB(240, 236, 225),
	warn = Color3.fromRGB(255, 190, 90),
	level = Color3.fromRGB(255, 225, 110),
	money = Color3.fromRGB(255, 210, 90),
	bounty = Color3.fromRGB(255, 120, 90),
	boss = Color3.fromRGB(255, 110, 110),
	fruit = Color3.fromRGB(200, 140, 255),
}

function HUD.attackHeld(): boolean
	return attackDown
end

------------------------------------------------------------------ Toasts and banners
function HUD.toast(text: string, kind: string?)
	if not toastHolder or text == "" then
		return
	end
	local f = UI.panel({ BackgroundColor3 = Color3.fromRGB(20, 22, 30), BackgroundTransparency = 0.15, Size = UDim2.new(1, 0, 0, 34), AutomaticSize = Enum.AutomaticSize.Y, Parent = toastHolder })
	UI.stroke(f, KIND_COLORS[kind or "info"] or KIND_COLORS.info, 1.5)
	UI.padding(f, 6)
	UI.label({ Text = text, Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, TextXAlignment = Enum.TextXAlignment.Center, TextColor3 = KIND_COLORS[kind or "info"] or KIND_COLORS.info, Font = UI.Bold, TextSize = 16, Parent = f })
	local items = toastHolder:GetChildren()
	local count = 0
	for _, it in items do
		if it:IsA("Frame") then
			count += 1
		end
	end
	if count > 5 then
		for _, it in items do
			if it:IsA("Frame") then
				it:Destroy()
				break
			end
		end
	end
	task.delay(4.5, function()
		if f.Parent then
			UI.tween(f, 0.3, { BackgroundTransparency = 1 })
			task.wait(0.3)
			f:Destroy()
		end
	end)
end

local function banner(title: string, sub: string, color: Color3, parchment: boolean?)
	local f = UI.panel({
		BackgroundColor3 = if parchment then UI.Colors.Parchment else Color3.fromRGB(20, 20, 28),
		BackgroundTransparency = if parchment then 0 else 0.1,
		Size = UDim2.fromOffset(420, 96),
		AnchorPoint = Vector2.new(0.5, 0),
		Position = UDim2.new(0.5, 0, 0, -120),
		Parent = bannerHolder,
	})
	UI.stroke(f, color, 3)
	UI.label({ Text = title, Size = UDim2.new(1, 0, 0, 46), TextXAlignment = Enum.TextXAlignment.Center, Font = if parchment then UI.Fancy else UI.Title, TextSize = 38, TextColor3 = if parchment then Color3.fromRGB(80, 30, 15) else color, Parent = f })
	UI.label({ Text = sub, Position = UDim2.fromOffset(0, 50), Size = UDim2.new(1, 0, 0, 36), TextXAlignment = Enum.TextXAlignment.Center, Font = UI.Title, TextSize = 26, TextColor3 = if parchment then Color3.fromRGB(130, 20, 20) else UI.Colors.Text, Parent = f })
	UI.tween(f, 0.35, { Position = UDim2.new(0.5, 0, 0, 10) }, Enum.EasingStyle.Back)
	task.delay(3, function()
		UI.tween(f, 0.3, { Position = UDim2.new(0.5, 0, 0, -120) })
		task.wait(0.35)
		f:Destroy()
	end)
end
HUD.banner = banner

------------------------------------------------------------------ Popups (invites, challenges)
local function choice(title: string, text: string, timeout: number, onAnswer: (boolean) -> ())
	local f = UI.panel({ Size = UDim2.fromOffset(360, 150), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.35), Parent = gui })
	UI.stroke(f, UI.Colors.Gold, 2)
	UI.padding(f, 12)
	UI.label({ Text = title, Font = UI.Title, TextSize = 22, TextColor3 = UI.Colors.Gold, TextXAlignment = Enum.TextXAlignment.Center, Parent = f })
	UI.label({ Text = text, Position = UDim2.fromOffset(0, 28), Size = UDim2.new(1, 0, 0, 50), TextXAlignment = Enum.TextXAlignment.Center, Parent = f })
	local answered = false
	local function answer(v: boolean)
		if answered then
			return
		end
		answered = true
		f:Destroy()
		onAnswer(v)
	end
	UI.button({ Text = "Accept", BackgroundColor3 = UI.Colors.Green, Position = UDim2.new(0, 0, 1, -42), Size = UDim2.new(0.48, 0, 0, 42), Parent = f }, function()
		answer(true)
	end)
	UI.button({ Text = "Decline", BackgroundColor3 = UI.Colors.Red, Position = UDim2.new(0.52, 0, 1, -42), Size = UDim2.new(0.48, 0, 0, 42), Parent = f }, function()
		answer(false)
	end)
	task.delay(timeout, function()
		if not answered then
			answered = true
			f:Destroy()
		end
	end)
end

------------------------------------------------------------------ Build
local hpSet, enSet, xpSet
local levelLabel, moneyLabel, bountyLabel, modeLabel, harborLabel, drownLabel, questLabel, shipFrame, shipSet, battleLabel
local skillButtons: { [string]: { frame: TextButton, cd: Frame, name: TextLabel, lock: TextLabel } } = {}
local chips: { [string]: TextButton } = {}
local cdChips: { [string]: Frame } = {}
local fireButton: TextButton
local flashFrame: Frame
local blindFrame: Frame

local function keyHint(slot: string): string
	if UI.isTouch() then
		return ""
	end
	return slot
end

local function buildSkillBar(parent: Instance)
	local bar = UI.new("Frame", { BackgroundTransparency = 1, Size = UDim2.fromOffset(4 * 86, 86), AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -16, 1, -16), Parent = parent })
	UI.list(bar, 6, true)
	for i, slot in { "Z", "X", "C", "V" } do
		local b = UI.button({ Size = UDim2.fromOffset(80, 80), LayoutOrder = i, BackgroundColor3 = Color3.fromRGB(25, 28, 38), Parent = bar }, function()
			C.Combat.skill(slot)
		end)
		UI.stroke(b, UI.Colors.Line, 2)
		local name = UI.label({ Size = UDim2.new(1, -6, 0, 34), Position = UDim2.fromOffset(3, 22), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 12, Font = UI.Bold, Parent = b })
		UI.label({ Text = keyHint(slot), Size = UDim2.fromOffset(20, 18), Position = UDim2.fromOffset(4, 2), TextSize = 14, Font = UI.Title, TextColor3 = UI.Colors.Gold, Parent = b })
		local lock = UI.label({ Text = "", Size = UDim2.new(1, 0, 0, 16), Position = UDim2.new(0, 0, 1, -18), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 11, TextColor3 = UI.Colors.Dim, Parent = b })
		local cd = UI.new("Frame", { BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.35, BorderSizePixel = 0, Size = UDim2.fromScale(1, 0), AnchorPoint = Vector2.new(0, 1), Position = UDim2.fromScale(0, 1), ZIndex = 4, Parent = b })
		UI.corner(cd, 8)
		skillButtons[slot] = { frame = b, cd = cd, name = name, lock = lock }
	end
	-- style + heavy/dash cooldown chips above the bar
	local row = UI.new("Frame", { BackgroundTransparency = 1, Size = UDim2.fromOffset(4 * 86, 30), AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -16, 1, -108), Parent = parent })
	UI.list(row, 6, true)
	modeLabel = UI.button({ Size = UDim2.fromOffset(160, 30), TextSize = 14, LayoutOrder = 1, Parent = row }, function()
		C.Combat.cycleStyle(1)
	end)
	for i, id in { "Heavy", "Dash" } do
		local chip = UI.panel({ Size = UDim2.fromOffset(84, 30), LayoutOrder = i + 1, BackgroundColor3 = UI.Colors.Panel2, Parent = row })
		UI.label({ Text = if UI.isTouch() then id else (if id == "Heavy" then "R Heavy" else "Q Dash"), Size = UDim2.fromScale(1, 1), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 13, Font = UI.Bold, Parent = chip })
		local cd = UI.new("Frame", { BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.4, BorderSizePixel = 0, Size = UDim2.fromScale(0, 1), Parent = chip })
		UI.corner(cd, 10)
		cdChips[id] = cd
	end
end

local function buildWillChips(parent: Instance)
	local row = UI.new("Frame", { BackgroundTransparency = 1, Size = UDim2.fromOffset(300, 34), AnchorPoint = Vector2.new(0, 1), Position = UDim2.new(0, 16, 1, -110), Parent = parent })
	UI.list(row, 6, true)
	local defs = {
		{ "IronWill", if UI.isTouch() then "Iron Will" else "T Iron Will", function()
			C.Combat.toggleWill("IronWill")
		end },
		{ "SixthSight", if UI.isTouch() then "Sixth Sight" else "Y Sixth Sight", function()
			C.Combat.toggleWill("SixthSight")
		end },
		{ "Sovereign", if UI.isTouch() then "Sovereign" else "G Sovereign", C.Combat.sovereign },
	}
	for i, d in defs do
		local b = UI.button({ Text = d[2], Size = UDim2.fromOffset(96, 34), TextSize = 12, LayoutOrder = i, Parent = row }, d[3])
		chips[d[1]] = b
	end
end

local function touchButton(text: string, size: number, pos: UDim2, color: Color3, parent: Instance): TextButton
	local b = UI.new("TextButton", {
		Text = text,
		Font = UI.Title,
		TextSize = if size > 80 then 20 else 14,
		TextColor3 = UI.Colors.Text,
		BackgroundColor3 = color,
		BackgroundTransparency = 0.25,
		Size = UDim2.fromOffset(size, size),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = pos,
		AutoButtonColor = true,
		Parent = parent,
	})
	UI.corner(b, size)
	UI.stroke(b, Color3.new(1, 1, 1), 2)
	return b
end

local function buildTouch(parent: Instance)
	if not UserInputService.TouchEnabled then
		return
	end
	local holder = UI.new("Frame", { BackgroundTransparency = 1, Size = UDim2.fromOffset(330, 300), AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -10, 1, -200), Parent = parent })
	local attack = touchButton("ATTACK", 110, UDim2.new(1, -70, 1, -70), UI.Colors.Red, holder)
	attack.InputBegan:Connect(function(i)
		if i.UserInputType == Enum.UserInputType.Touch then
			attackDown = true
			C.Combat.light()
		end
	end)
	attack.InputEnded:Connect(function(i)
		if i.UserInputType == Enum.UserInputType.Touch then
			attackDown = false
		end
	end)
	local heavy = touchButton("HEAVY", 68, UDim2.new(1, -175, 1, -40), Color3.fromRGB(200, 120, 60), holder)
	heavy.Activated:Connect(C.Combat.heavy)
	local dash = touchButton("DASH", 68, UDim2.new(1, -165, 1, -125), Color3.fromRGB(80, 140, 220), holder)
	dash.Activated:Connect(C.Combat.dash)
	local block = touchButton("BLOCK", 68, UDim2.new(1, -95, 1, -175), Color3.fromRGB(90, 90, 120), holder)
	block.InputBegan:Connect(function(i)
		if i.UserInputType == Enum.UserInputType.Touch then
			C.Combat.setBlock(true)
		end
	end)
	block.InputEnded:Connect(function(i)
		if i.UserInputType == Enum.UserInputType.Touch then
			C.Combat.setBlock(false)
		end
	end)
	fireButton = touchButton("FIRE", 84, UDim2.new(1, -250, 1, -90), Color3.fromRGB(230, 90, 40), holder)
	fireButton.Visible = false
	fireButton.Activated:Connect(C.Ships.fire)
end

function HUD.build()
	gui = UI.screen("HUD", 1)
	UI.autoscale(gui)

	-- top-left: level, XP, money, bounty
	local tl = UI.panel({ Size = UDim2.fromOffset(300, 92), Position = UDim2.fromOffset(12, 12), BackgroundTransparency = 0.25, Parent = gui })
	UI.padding(tl, 8)
	levelLabel = UI.label({ Text = "Lv. 1", Font = UI.Title, TextSize = 20, Size = UDim2.new(1, 0, 0, 22), Parent = tl })
	local _, xs = UI.bar({ Size = UDim2.new(1, 0, 0, 12), Position = UDim2.fromOffset(0, 26), Parent = tl }, Color3.fromRGB(120, 200, 255))
	xpSet = xs
	moneyLabel = UI.label({ Text = "", Position = UDim2.fromOffset(0, 42), Size = UDim2.new(1, 0, 0, 20), TextColor3 = UI.Colors.Gold, Font = UI.Bold, Parent = tl })
	bountyLabel = UI.label({ Text = "", Position = UDim2.fromOffset(0, 60), Size = UDim2.new(1, 0, 0, 20), TextColor3 = Color3.fromRGB(255, 140, 110), Font = UI.Bold, Parent = tl })

	-- menu button
	UI.button({ Text = if UI.isTouch() then "MENU" else "MENU (M)", Size = UDim2.fromOffset(120, 40), Position = UDim2.fromOffset(320, 12), BackgroundColor3 = Color3.fromRGB(150, 90, 40), Parent = gui }, function()
		C.Menu.toggle()
	end)

	-- bottom-center: health and energy
	local hb, hs = UI.bar({ Size = UDim2.fromOffset(420, 22), AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -44), Parent = gui }, Color3.fromRGB(90, 210, 100))
	hpSet = hs
	local _, es = UI.bar({ Size = UDim2.fromOffset(420, 14), AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -24), Parent = gui }, Color3.fromRGB(90, 170, 255))
	enSet = es
	local _ = hb

	-- harbor + drowning + quest + battle labels
	harborLabel = UI.label({ Text = "", AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -72), Size = UDim2.fromOffset(420, 22), TextXAlignment = Enum.TextXAlignment.Center, TextColor3 = Color3.fromRGB(140, 220, 255), Font = UI.Bold, TextStrokeTransparency = 0.4, Parent = gui })
	drownLabel = UI.label({ Text = "YOU'RE SINKING! Cursed fruit users can't swim - get out of the water!", AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.3), Size = UDim2.fromOffset(600, 40), TextXAlignment = Enum.TextXAlignment.Center, TextColor3 = Color3.fromRGB(120, 200, 255), Font = UI.Title, TextSize = 22, TextStrokeTransparency = 0.2, Visible = false, Parent = gui })
	questLabel = UI.label({ Text = "", AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -12, 0, 120), Size = UDim2.fromOffset(280, 44), TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = UI.Colors.Gold, Font = UI.Bold, TextStrokeTransparency = 0.4, Parent = gui })
	battleLabel = UI.label({ Text = "", AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 110), Size = UDim2.fromOffset(500, 30), TextXAlignment = Enum.TextXAlignment.Center, TextColor3 = Color3.fromRGB(255, 140, 120), Font = UI.Title, TextSize = 22, TextStrokeTransparency = 0.3, Parent = gui })

	-- ship readout
	shipFrame = UI.panel({ Size = UDim2.fromOffset(260, 74), AnchorPoint = Vector2.new(0, 1), Position = UDim2.new(0, 16, 1, -152), BackgroundTransparency = 0.25, Visible = false, Parent = gui })
	UI.padding(shipFrame, 8)
	UI.label({ Name = "Title", Text = "Ship", Font = UI.Bold, Size = UDim2.new(1, 0, 0, 18), Parent = shipFrame })
	local _, ss = UI.bar({ Size = UDim2.new(1, 0, 0, 14), Position = UDim2.fromOffset(0, 22), Parent = shipFrame }, Color3.fromRGB(230, 130, 70))
	shipSet = ss
	UI.label({ Name = "Cannons", Text = "", Position = UDim2.fromOffset(0, 40), Size = UDim2.new(1, 0, 0, 18), TextSize = 13, TextColor3 = UI.Colors.Dim, Parent = shipFrame })

	buildSkillBar(gui)
	buildWillChips(gui)
	buildTouch(gui)

	toastHolder = UI.new("Frame", { BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 150), Size = UDim2.fromOffset(520, 260), Parent = gui })
	UI.list(toastHolder, 4, false, Enum.HorizontalAlignment.Center)
	bannerHolder = UI.new("Frame", { BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), Parent = gui })

	flashFrame = UI.new("Frame", { BackgroundColor3 = Color3.new(1, 1, 1), BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), BorderSizePixel = 0, ZIndex = 50, Parent = gui })
	blindFrame = UI.new("Frame", { BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), BorderSizePixel = 0, ZIndex = 49, Parent = gui })
end

------------------------------------------------------------------ Updates
local function refreshProfile(p: { [string]: any })
	levelLabel.Text = ("Lv. %d"):format(p.level)
	local need = Progression.xpToNext(p.level, Balance.XP)
	xpSet(if p.level >= Balance.MaxLevel then 1 else p.xp / math.max(1, need), if p.level >= Balance.MaxLevel then "MAX" else ("%s / %s XP"):format(Format.short(p.xp), Format.short(need)))
	moneyLabel.Text = ("%s Doubloons"):format(Format.commas(p.money))
	bountyLabel.Text = ("Bounty: %s"):format(Format.short(p.bounty))
	if p.quest and p.quest.id ~= "" then
		questLabel.Visible = true
	end
end

local function refreshSkills()
	local p = C.State.get()
	local mode = C.Combat.mode()
	local label = if mode == "Fruit" and p and Styles.Fruits[p.fruit] then Styles.Fruits[p.fruit].name else mode
	modeLabel.Text = (if UI.isTouch() then "" else "[1-4] ") .. label
	for slot, b in skillButtons do
		local id = C.Combat.skillId(slot)
		local move = id and Moves[id]
		b.name.Text = if move then move.name else "-"
		if move and not C.Combat.skillUnlocked(slot) then
			b.lock.Text = ("Mastery %d"):format(Balance.Mastery.SkillUnlock[slot])
			b.frame.BackgroundColor3 = Color3.fromRGB(35, 30, 30)
		else
			b.lock.Text = if move then ("%d energy"):format(move.energy) else ""
			b.frame.BackgroundColor3 = Color3.fromRGB(25, 28, 38)
		end
	end
end

local function tick()
	local c = player.Character
	local hum = c and c:FindFirstChildOfClass("Humanoid")
	if hum then
		hpSet(hum.Health / math.max(1, hum.MaxHealth), ("%d / %d"):format(math.floor(hum.Health), math.floor(hum.MaxHealth)))
	end
	local e, maxE = player:GetAttribute("Energy") or 0, player:GetAttribute("MaxEnergy") or 100
	enSet(e / math.max(1, maxE), ("%d / %d"):format(math.floor(e), math.floor(maxE)))
	-- cooldown overlays
	for slot, b in skillButtons do
		local id = C.Combat.skillId(slot)
		local left, total = 0, 1
		if id then
			left, total = C.Combat.cooldownLeft(id)
		end
		b.cd.Size = UDim2.fromScale(1, if left > 0 then left / total else 0)
	end
	for id, f in cdChips do
		local left, total = C.Combat.cooldownLeft(id)
		f.Size = UDim2.fromScale(if left > 0 then left / total else 0, 1)
	end
	-- willpower chips
	if c then
		chips.IronWill.BackgroundColor3 = if c:GetAttribute("IronWill") then Color3.fromRGB(90, 60, 130) else UI.Colors.Panel2
		chips.SixthSight.BackgroundColor3 = if c:GetAttribute("SixthSight") then Color3.fromRGB(150, 60, 110) else UI.Colors.Panel2
		local dodges = player:GetAttribute("Dodges")
		chips.SixthSight.Text = (if UI.isTouch() then "Sixth Sight" else "Y Sixth Sight") .. (if c:GetAttribute("SixthSight") and dodges then (" (%d)"):format(math.floor(dodges)) else "")
		local left = C.Combat.cooldownLeft("Sovereign")
		local p = C.State.get()
		chips.Sovereign.Visible = p ~= nil and p.willpower.Sovereign == true
		chips.Sovereign.Text = if left > 0 then ("Sovereign %ds"):format(math.ceil(left)) else (if UI.isTouch() then "Sovereign" else "G Sovereign")
		drownLabel.Visible = c:GetAttribute("Drowning") == true
	end
	-- harbor
	local harbor = C.Senses.harbor()
	harborLabel.Text = if harbor then (harbor .. " - Safe Harbor") else ""
	-- ship
	local ship = C.Ships.aboard()
	shipFrame.Visible = ship ~= nil
	if fireButton then
		fireButton.Visible = ship ~= nil
	end
	if ship then
		local hp, max = ship:GetAttribute("HP") or 0, ship:GetAttribute("MaxHP") or 1
		shipSet(hp / math.max(1, max), ("%d / %d"):format(math.floor(hp), math.floor(max)))
		local title = shipFrame:FindFirstChild("Title") :: TextLabel
		title.Text = ship:GetAttribute("OwnerName") or "Ship"
		local l = C.Combat.cooldownLeft("CannonLeft")
		local r = C.Combat.cooldownLeft("CannonRight")
		local cannons = shipFrame:FindFirstChild("Cannons") :: TextLabel
		cannons.Text = ("Port %s | Starboard %s%s"):format(if l > 0 then ("%.1fs"):format(l) else "READY", if r > 0 then ("%.1fs"):format(r) else "READY", if UI.isTouch() then "" else "  [B fire]")
	end
	-- crew battle
	if player:GetAttribute("InBattle") then
		battleLabel.Text = ("SEA BATTLE  %s  |  Lives: %d"):format(Format.time(player:GetAttribute("BattleTime") or 0), math.floor(player:GetAttribute("Lives") or 0))
	else
		battleLabel.Text = ""
	end
end

local function onUI(kind: string, d: { [string]: any })
	if kind == "Bounty" then
		banner("BOUNTY RAISED", ("+%s  (total %s)"):format(Format.short(d.amount or 0), Format.short(d.total or 0)), Color3.fromRGB(150, 40, 20), true)
		C.FX.sound("Coins", nil, 0.7)
	elseif kind == "Reward" then
		local parts = {}
		if d.xp and d.xp > 0 then
			table.insert(parts, "+" .. Format.short(d.xp) .. " XP")
		end
		if d.money and d.money > 0 then
			table.insert(parts, "+" .. Format.short(d.money) .. " Doubloons")
		end
		if #parts > 0 then
			HUD.toast(table.concat(parts, "   "), "money")
		end
	elseif kind == "QuestProgress" then
		questLabel.Text = ("QUEST: %s  (%d/%d)"):format(d.text or "", d.progress or 0, d.count or 0)
	elseif kind == "FruitGet" then
		local f = Styles.Fruits[d.key]
		if f then
			banner(f.name, "Open the Fruits menu to eat it", Color3.fromRGB(f.color[1], f.color[2], f.color[3]))
		end
	elseif kind == "CrewInvite" then
		choice("Crew Invite", ("%s invites you to join \"%s\""):format(d.from or "?", d.crewName or "?"), d.timeout or 60, function(yes)
			local res = C.State.request("CrewRespond", { crewId = d.crewId, accept = yes })
			if not res.ok and res.msg then
				HUD.toast(res.msg, "warn")
			end
		end)
	elseif kind == "CrewChallenge" then
		choice("Sea Battle Challenge", ("\"%s\" challenges your crew to a sea battle!"):format(d.crewName or "?"), d.timeout or 30, function(yes)
			local res = C.State.request("RespondChallenge", { crewId = d.crewId, accept = yes })
			if not res.ok and res.msg then
				HUD.toast(res.msg, "warn")
			end
		end)
	elseif kind == "BattleStart" then
		banner("SEA BATTLE!", ("vs \"%s\" - %d lives each"):format(d.enemy or "?", d.lives or 0), Color3.fromRGB(255, 90, 70))
	elseif kind == "BattleResult" then
		if d.draw then
			banner("DRAW", d.reason or "", UI.Colors.Dim)
		elseif d.won then
			banner("VICTORY!", ("+%s bounty, +%s Doubloons"):format(Format.short(d.bounty or 0), Format.short(d.money or 0)), UI.Colors.Gold)
		else
			banner("DEFEAT", d.reason or "", UI.Colors.Red)
		end
	elseif kind == "ScreenFlash" then
		flashFrame.BackgroundColor3 = d.color or Color3.new(1, 1, 1)
		flashFrame.BackgroundTransparency = 0.3
		UI.tween(flashFrame, d.t or 0.4, { BackgroundTransparency = 1 })
	elseif kind == "Blind" then
		blindFrame.BackgroundTransparency = 0.15
		task.delay(math.max(0, (d.duration or 1) - 0.4), function()
			UI.tween(blindFrame, 0.4, { BackgroundTransparency = 1 })
		end)
	end
end

function HUD.Init(c)
	C = c
	UI = c.UI
end

function HUD.Start()
	HUD.build()
	Net.event("Notify").OnClientEvent:Connect(function(text, kind)
		if type(text) == "string" then
			HUD.toast(text, if type(kind) == "string" then kind else "info")
			if kind == "level" then
				C.FX.sound("LevelUp", nil, 0.6)
			end
		end
	end)
	C.FX.UIEvent:Connect(onUI)
	C.State.Changed:Connect(function(p)
		refreshProfile(p)
		refreshSkills()
	end)
	if C.State.get() then
		refreshProfile(C.State.get())
	end
	player:GetAttributeChangedSignal("Mode"):Connect(refreshSkills)
	refreshSkills()
	RunService.RenderStepped:Connect(tick)
end

return HUD
