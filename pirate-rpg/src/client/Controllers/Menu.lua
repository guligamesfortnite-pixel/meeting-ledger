--!nonstrict
-- The captain's log: one menu with tabs for everything that isn't fighting.
-- Opens with M (PC), the MENU button (phone) or Select/View (gamepad), and from NPC stations.
-- Every button only *asks* the server; the server checks money, level, distance and ownership.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local GuiService = game:GetService("GuiService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Balance = require(Shared.Config.Balance)
local Styles = require(Shared.Config.Styles)
local Moves = require(Shared.Config.Moves)
local Ships = require(Shared.Config.Ships)
local Cosmetics = require(Shared.Config.Cosmetics)
local Products = require(Shared.Config.Products)
local Crews = require(Shared.Config.Crews)
local Willpower = require(Shared.Config.Willpower)
local Format = require(Shared.Logic.Format)
local Progression = require(Shared.Logic.Progression)

local Menu = {}

local C: any
local UI: any
local player = Players.LocalPlayer
local gui: ScreenGui
local root: Frame
local content: ScrollingFrame
local titleLabel: TextLabel
local tabButtons: { [string]: TextButton } = {}
local current = "Profile"
local ctx: { [string]: any } = {}
local openState = false
local renderToken = 0
local shopInfo: { [string]: any }? = nil
local shopCategory = "Hull"

local TABS = { "Profile", "Stats", "Combat", "Fruits", "Willpower", "Crew", "Ships", "Shop", "Emotes", "Bounties", "Quests" }

local function rgb(t: { number }?): Color3
	if not t then
		return UI.Colors.Panel2
	end
	return Color3.fromRGB(t[1], t[2], t[3])
end

------------------------------------------------------------------ Small building blocks
local order = 0
local function nextOrder(): number
	order += 1
	return order
end

local function header(text: string)
	UI.label({ Text = text, Font = UI.Title, TextSize = 22, TextColor3 = UI.Colors.Gold, Size = UDim2.new(1, 0, 0, 30), LayoutOrder = nextOrder(), Parent = content })
end

local function para(text: string, color: Color3?)
	UI.label({ Text = text, TextColor3 = color or UI.Colors.Dim, Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, LayoutOrder = nextOrder(), Parent = content })
end

-- A row card: left text block, right-aligned buttons. Returns the card.
local function card(title: string, sub: string?, swatch: Color3?): Frame
	local f = UI.panel({ BackgroundColor3 = UI.Colors.Panel2, Size = UDim2.new(1, -8, 0, 64), LayoutOrder = nextOrder(), Parent = content })
	UI.padding(f, 8)
	local x = 0
	if swatch then
		local s = UI.panel({ BackgroundColor3 = swatch, Size = UDim2.fromOffset(44, 44), Parent = f })
		UI.stroke(s, Color3.new(0, 0, 0), 1)
		x = 52
	end
	UI.label({ Text = title, Font = UI.Bold, Position = UDim2.fromOffset(x, 0), Size = UDim2.new(0.6, -x, 0, 22), Parent = f })
	if sub then
		UI.label({ Text = sub, TextSize = 13, TextColor3 = UI.Colors.Dim, Position = UDim2.fromOffset(x, 22), Size = UDim2.new(0.6, -x, 0, 26), TextYAlignment = Enum.TextYAlignment.Top, Parent = f })
	end
	local row = UI.new("Frame", { Name = "Buttons", BackgroundTransparency = 1, AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.fromScale(1, 0.5), Size = UDim2.new(0.4, 0, 1, 0), Parent = f })
	local l = UI.list(row, 6, true, Enum.HorizontalAlignment.Right)
	l.VerticalAlignment = Enum.VerticalAlignment.Center
	return f
end

local function cardButton(f: Frame, text: string, color: Color3?, onClick: (() -> ())?, width: number?): TextButton
	local b = UI.button({ Text = text, TextSize = 14, Size = UDim2.fromOffset(width or 100, 38), BackgroundColor3 = color or UI.Colors.Blue, Parent = f:FindFirstChild("Buttons") }, onClick)
	if not onClick then
		b.AutoButtonColor = false
		b.BackgroundColor3 = Color3.fromRGB(60, 60, 70)
		b.TextColor3 = UI.Colors.Dim
	end
	return b
end

local function rowOfButtons(): Frame
	local row = UI.new("Frame", { BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 42), LayoutOrder = nextOrder(), Parent = content })
	UI.list(row, 8, true)
	return row
end

-- Sends a request and shows the server's answer. Re-renders the tab on success.
local function ask(name: string, payload: { [string]: any }?, okText: string?): { [string]: any }
	local res = C.State.request(name, payload)
	if res.ok then
		if okText then
			C.HUD.toast(okText, "info")
		end
	elseif res.msg then
		C.HUD.toast(res.msg, "warn")
	end
	return res
end

local function confirm(title: string, text: string, yesText: string, onYes: () -> ())
	local shade = UI.new("TextButton", { Text = "", AutoButtonColor = false, BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.4, Size = UDim2.fromScale(1, 1), ZIndex = 20, Parent = root })
	local f = UI.panel({ Size = UDim2.fromOffset(440, 230), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), ZIndex = 21, Parent = shade })
	UI.stroke(f, UI.Colors.Gold, 2)
	UI.padding(f, 14)
	UI.label({ Text = title, Font = UI.Title, TextSize = 22, TextColor3 = UI.Colors.Gold, ZIndex = 22, Parent = f })
	UI.label({ Text = text, Position = UDim2.fromOffset(0, 32), Size = UDim2.new(1, 0, 1, -90), TextYAlignment = Enum.TextYAlignment.Top, ZIndex = 22, Parent = f })
	UI.button({ Text = yesText, BackgroundColor3 = UI.Colors.Green, Position = UDim2.new(0, 0, 1, -44), Size = UDim2.new(0.48, 0, 0, 44), ZIndex = 22, Parent = f }, function()
		shade:Destroy()
		onYes()
	end)
	UI.button({ Text = "Cancel", BackgroundColor3 = UI.Colors.Red, Position = UDim2.new(0.52, 0, 1, -44), Size = UDim2.new(0.48, 0, 0, 44), ZIndex = 22, Parent = f }, function()
		shade:Destroy()
	end)
end

local function profile(): { [string]: any }?
	return C.State.get()
end

------------------------------------------------------------------ Tabs
local render: { [string]: (p: { [string]: any }) -> () } = {}

render.Profile = function(p)
	-- Your own wanted poster.
	local poster = UI.panel({ BackgroundColor3 = UI.Colors.Parchment, Size = UDim2.fromOffset(300, 400), LayoutOrder = nextOrder(), Parent = content })
	UI.stroke(poster, Color3.fromRGB(90, 60, 30), 4)
	UI.label({ Text = "WANTED", Font = UI.Fancy, TextSize = 54, TextColor3 = Color3.fromRGB(60, 30, 15), TextXAlignment = Enum.TextXAlignment.Center, Size = UDim2.new(1, 0, 0, 64), Parent = poster })
	UI.label({ Text = "DEAD OR ALIVE", Font = UI.Bold, TextSize = 14, TextColor3 = Color3.fromRGB(90, 40, 20), TextXAlignment = Enum.TextXAlignment.Center, Position = UDim2.fromOffset(0, 60), Size = UDim2.new(1, 0, 0, 18), Parent = poster })
	local photo = UI.new("ImageLabel", {
		Image = ("rbxthumb://type=AvatarHeadShot&id=%d&w=180&h=180"):format(player.UserId),
		BackgroundColor3 = Color3.fromRGB(200, 180, 140),
		Size = UDim2.fromOffset(200, 180),
		Position = UDim2.new(0.5, -100, 0, 84),
		Parent = poster,
	})
	UI.stroke(photo, Color3.fromRGB(60, 40, 20), 3)
	UI.label({ Text = player.DisplayName:upper(), Font = UI.Fancy, TextSize = 28, TextColor3 = Color3.fromRGB(50, 25, 10), TextXAlignment = Enum.TextXAlignment.Center, Position = UDim2.fromOffset(0, 272), Size = UDim2.new(1, 0, 0, 34), Parent = poster })
	UI.label({ Text = Format.commas(p.bounty) .. " D", Font = UI.Title, TextSize = 26, TextColor3 = Color3.fromRGB(120, 20, 20), TextXAlignment = Enum.TextXAlignment.Center, Position = UDim2.fromOffset(0, 312), Size = UDim2.new(1, 0, 0, 32), Parent = poster })
	UI.label({ Text = "NAVY OF THE FIVE SEAS", Font = UI.Bold, TextSize = 12, TextColor3 = Color3.fromRGB(90, 60, 30), TextXAlignment = Enum.TextXAlignment.Center, Position = UDim2.fromOffset(0, 356), Size = UDim2.new(1, 0, 0, 16), Parent = poster })

	local lt = p.lifetime
	para(("Level %d   |   %s Doubloons   |   Crew: %s"):format(p.level, Format.commas(p.money), player:GetAttribute("CrewName") or "none"), UI.Colors.Text)
	para(("Navy defeated: %d   Bosses: %d   Pirates defeated: %d   Knock-outs taken: %d   Chests: %d   Sea battles won: %d"):format(lt.npcKills, lt.bossKills, lt.playerKills, lt.deaths, lt.chests, lt.battlesWon))
	if p.memoryOnly then
		para("Studio test mode: progress is NOT saved (turn on API access in Game Settings > Security to save).", UI.Colors.Red)
	end
	para("Bounty rises from defeating Navy, bosses, rival crews and winning sea battles. Higher bounties draw stronger Navy hunters - up to the admirals.")
end

render.Stats = function(p)
	header(("Stat points: %d"):format(p.statPoints))
	local descs = {
		Strength = "More damage with swords, fists and guns.",
		Defense = "More health and less damage taken.",
		Energy = "More energy and faster energy regeneration.",
		Fruit = "More damage with cursed fruit skills.",
	}
	for _, s in Balance.StatNames do
		local f = card(("%s  %d / %d"):format(s, p.stats[s], Balance.StatCap), descs[s])
		for _, n in { 1, 5, 25 } do
			cardButton(f, "+" .. n, UI.Colors.Green, if p.statPoints > 0 then function()
				ask("AllocateStat", { stat = s, amount = math.min(n, p.statPoints) })
			end else nil, 56)
		end
	end
	local cost = 50_000 * p.level
	local row = rowOfButtons()
	UI.button({ Text = ("Reset stats (%s D)"):format(Format.short(cost)), BackgroundColor3 = UI.Colors.Red, Size = UDim2.fromOffset(240, 40), Parent = row }, function()
		confirm("Reset stats?", ("All points come back to you to spend again. Costs %s Doubloons."):format(Format.commas(cost)), "Reset", function()
			ask("ResetStats", nil, "Stats reset")
		end)
	end)
end

local function masteryLine(entry: { level: number, xp: number }?): string
	if not entry then
		return "Mastery 0"
	end
	if entry.level >= Balance.Mastery.MaxLevel then
		return ("Mastery %d (max)"):format(entry.level)
	end
	return ("Mastery %d  (%s / %s)"):format(entry.level, Format.short(entry.xp), Format.short(Progression.masteryToNext(entry.level, Balance.Mastery)))
end

local function skillList(owner: string, entry: { level: number, xp: number }?)
	for _, slot in { "Z", "X", "C", "V" } do
		local m = Moves[owner .. "_" .. slot]
		if m then
			local need = Balance.Mastery.SkillUnlock[slot]
			local unlocked = entry ~= nil and entry.level >= need
			UI.label({
				Text = ("   [%s] %s - %s  (%ds cooldown, %d energy)%s"):format(slot, m.name, m.desc or "", m.cooldown, m.energy, if unlocked then "" else ("  - unlocks at mastery %d"):format(need)),
				TextSize = 13,
				TextColor3 = if unlocked then UI.Colors.Text else UI.Colors.Dim,
				Size = UDim2.new(1, 0, 0, 0),
				AutomaticSize = Enum.AutomaticSize.Y,
				LayoutOrder = nextOrder(),
				Parent = content,
			})
		end
	end
end

render.Combat = function(p)
	para("Each style levels its own mastery as you land hits. Mastery unlocks the X, C and V skills. Keys 1-4 switch style (D-pad on gamepad, style button on phone).")
	for i, s in Styles.Order do
		local info = Styles.Info[s]
		local f = card(("%d. %s  -  %s"):format(i, info.name, masteryLine(p.mastery[s])), info.desc, rgb(info.color))
		local active = player:GetAttribute("Mode") == s
		cardButton(f, if active then "Using" else "Use", if active then UI.Colors.Green else UI.Colors.Blue, if active then nil else function()
			C.Combat.setStyle(s)
		end)
		skillList(s, p.mastery[s])
	end
	if p.fruit ~= "" then
		local fr = Styles.Fruits[p.fruit]
		local f = card(("4. %s  -  %s"):format(fr.name, masteryLine(p.fruitMastery[p.fruit])), fr.passive, rgb(fr.color))
		local active = player:GetAttribute("Mode") == "Fruit"
		cardButton(f, if active then "Using" else "Use", if active then UI.Colors.Green else UI.Colors.Blue, if active then nil else function()
			C.Combat.setStyle("Fruit")
		end)
		skillList(p.fruit, p.fruitMastery[p.fruit])
	end
	header("Controls")
	para("PC: Left click light combo | R heavy | hold F block (tap just before a hit to PARRY) | Q dash | Z X C V skills | T Iron Will | Y Sixth Sight | G Sovereign Will | B fire cannons")
	para("Gamepad: R2 light | R1 heavy | hold L2 block | B dash | X Y L1 D-Up skills | D-Left/Right style | D-Down Iron Will (cannons aboard) | L3 Sixth Sight | R3 Sovereign")
	para("Phone: on-screen ATTACK, HEAVY, BLOCK, DASH, skill and will buttons. Attack mid-air for air combos.")
end

render.Fruits = function(p)
	if p.fruit ~= "" then
		local fr = Styles.Fruits[p.fruit]
		header("Your power: " .. fr.name)
		para(fr.passive, UI.Colors.Text)
		para("Cursed fruit users sink in deep water. Stay on your ship!", UI.Colors.Blue)
		local row = rowOfButtons()
		UI.button({ Text = "Give up this power", BackgroundColor3 = UI.Colors.Red, Size = UDim2.fromOffset(220, 40), Parent = row }, function()
			confirm("Give up your fruit?", ("Your %s power will be gone for good (you keep its mastery if you eat it again later)."):format(fr.name), "Give it up", function()
				ask("RemoveFruit", nil, "Your power fades...")
			end)
		end)
	else
		header("You have no fruit power")
		para("Find fruits under island palms, in chests, from bosses - or buy the exact one you want below.")
	end

	header(("Satchel (%d)"):format(#p.storedFruits))
	if #p.storedFruits == 0 then
		para("Empty.")
	end
	for i, key in p.storedFruits do
		local fr = Styles.Fruits[key]
		if fr then
			local f = card(("%s  (%s, %s)"):format(fr.name, fr.rarity, fr.element), fr.passive, rgb(fr.color))
			cardButton(f, "Eat", UI.Colors.Green, function()
				local res = C.State.request("EatFruit", { index = i })
				if res.needsConfirm then
					confirm("Replace your power?", res.msg, "Eat it", function()
						ask("EatFruit", { index = i, replace = true })
					end)
				elseif not res.ok and res.msg then
					C.HUD.toast(res.msg, "warn")
				end
			end, 70)
			cardButton(f, "Drop", UI.Colors.Red, function()
				confirm("Throw away this fruit?", fr.name .. " will be gone.", "Throw away", function()
					ask("DiscardFruit", { index = i })
				end)
			end, 70)
		end
	end

	header("Fruit Dealer")
	para("Doubloon purchases happen at the fruit dealer in Driftwood Harbor. Robux purchases work anywhere. You always pick the exact fruit - nothing is random.")
	for _, key in Styles.FruitOrder do
		local fr = Styles.Fruits[key]
		local f = card(("%s  -  %s %s"):format(fr.name, fr.rarity, fr.element), fr.passive, rgb(fr.color))
		cardButton(f, Format.short(fr.price) .. " D", UI.Colors.Gold, function()
			confirm("Buy " .. fr.name .. "?", ("Costs %s Doubloons. It goes into your satchel."):format(Format.commas(fr.price)), "Buy", function()
				ask("BuyFruit", { key = key })
			end)
		end, 90)
		local prod = Products.Items["Fruit_" .. key]
		if prod then
			cardButton(f, "R$ " .. prod.robux, UI.Colors.Robux, function()
				ask("BuyProduct", { key = "Fruit_" .. key })
			end, 80)
		end
	end
end

render.Willpower = function(p)
	for _, kind in { "IronWill", "SixthSight" } do
		local cfg = Willpower[kind]
		local e = p.willpower[kind]
		local f = card(("%s%s"):format(cfg.name, if e.unlocked then ("  -  level %d"):format(e.level) else ""), cfg.desc)
		if e.unlocked then
			cardButton(f, "Awakened", UI.Colors.Green, nil, 110)
		else
			cardButton(f, ("Lv %d  %s D"):format(cfg.unlockLevel, Format.short(cfg.unlockCost)), UI.Colors.Gold, function()
				ask("UnlockWill", { kind = kind })
			end, 150)
		end
	end

	local sv = Willpower.SovereignWill
	header(sv.name)
	para(sv.desc, UI.Colors.Text)
	local token = renderToken
	local info = C.State.request("RollInfo")
	if token ~= renderToken or not info.ok then
		return
	end
	if info.unlocked then
		para("You have Sovereign Will. Press G (R3 on gamepad) to unleash it.", UI.Colors.Gold)
		return
	end
	-- Exact odds, always visible before any roll.
	local oddsBox = UI.panel({ BackgroundColor3 = Color3.fromRGB(40, 30, 55), Size = UDim2.new(1, -8, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, LayoutOrder = nextOrder(), Parent = content })
	UI.padding(oddsBox, 10)
	UI.list(oddsBox, 4)
	UI.label({ Text = ("Chance on your next roll: %s"):format(Format.percent(info.chance)), Font = UI.Title, TextSize = 20, TextColor3 = UI.Colors.Purple, Parent = oddsBox })
	UI.label({ Text = ("Each roll has a %s chance. If you miss %d times in a row, roll number %d is guaranteed."):format(Format.percent(Willpower.Roll.BaseChance), info.pityAt - 1, info.pityAt), TextSize = 14, Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, Parent = oddsBox })
	UI.label({ Text = ("Guaranteed within: %d more roll(s)"):format(info.rollsUntilGuaranteed), TextSize = 14, Parent = oddsBox })
	UI.label({ Text = ("Rolls you have: %d free + %d bought"):format(info.free, info.paid), Font = UI.Bold, Parent = oddsBox })
	local row = rowOfButtons()
	UI.button({ Text = "Roll", BackgroundColor3 = UI.Colors.Purple, Size = UDim2.fromOffset(160, 40), Parent = row }, function()
		if info.free + info.paid <= 0 then
			C.HUD.toast("You have no rolls left", "warn")
			return
		end
		confirm("Roll for Sovereign Will?", ("Chance of success on this roll: %s.\nGuaranteed within %d roll(s).\nThis uses 1 roll (free rolls are used first)."):format(Format.percent(info.chance), info.rollsUntilGuaranteed), "Roll", function()
			local res = C.State.request("Roll", { seenChance = info.chance, seenUntil = info.rollsUntilGuaranteed })
			if res.success then
				C.HUD.banner("SOVEREIGN WILL", "Your will awakens!", UI.Colors.Purple)
			elseif res.ok then
				C.HUD.toast(("No luck this time. Next roll: %s"):format(Format.percent(res.chance)), "info")
			elseif res.msg then
				C.HUD.toast(res.msg, "warn")
			end
			Menu.refresh()
		end)
	end)
	if info.paidAllowed then
		for _, key in { "Roll_1", "Roll_5" } do
			local prod = Products.Items[key]
			UI.button({ Text = ("+%d roll%s  R$ %d"):format(prod.amount, if prod.amount > 1 then "s" else "", prod.robux), BackgroundColor3 = UI.Colors.Robux, Size = UDim2.fromOffset(170, 40), Parent = row }, function()
				confirm("Buy rolls?", ("Each roll has the odds shown above: %s now, guaranteed within %d roll(s). Rolls never expire."):format(Format.percent(info.chance), info.rollsUntilGuaranteed), "Continue", function()
					ask("BuyProduct", { key = key })
				end)
			end)
		end
	end
end

local function crewBlock(_p)
	local token = renderToken
	local res = C.State.request("GetCrew")
	if token ~= renderToken then
		return
	end
	local crew = res.ok and res.crew
	if not crew then
		header("You sail alone")
		para(("Found a crew: level %d and %s Doubloons. Crewmates can't hurt each other, share a flag and a crew bounty, and can fight other crews in sea battles."):format(Crews.CreateLevel, Format.commas(Crews.CreateCost)))
		local row = rowOfButtons()
		local box = UI.new("TextBox", { PlaceholderText = "Crew name (3-20 letters)", Text = "", ClearTextOnFocus = false, Font = UI.Font, TextSize = 16, TextColor3 = UI.Colors.Text, BackgroundColor3 = UI.Colors.Ink, Size = UDim2.fromOffset(260, 40), Parent = row })
		UI.corner(box, 8)
		UI.button({ Text = "Create crew", BackgroundColor3 = UI.Colors.Gold, TextColor3 = UI.Colors.Ink, Size = UDim2.fromOffset(150, 40), Parent = row }, function()
			ask("CreateCrew", { name = box.Text }, "Crew founded!")
			Menu.refresh()
		end)
		para("Or ask a captain to invite you - their invite pops up on your screen.")
		return
	end
	local myRole = player:GetAttribute("CrewRole") or 1
	local officer = myRole >= Crews.Roles.FirstMate
	header(crew.name)
	para(("Crew bounty %s   |   Sea battles %d won / %d lost"):format(Format.short(crew.bounty), crew.wins or 0, crew.losses or 0), UI.Colors.Text)

	-- Flag colors
	local flag = crew.flag or { primary = 1, secondary = 2 }
	local fr = UI.new("Frame", { BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 60), LayoutOrder = nextOrder(), Parent = content })
	local preview = UI.panel({ BackgroundColor3 = rgb(Crews.FlagPalette[flag.primary]), Size = UDim2.fromOffset(84, 56), Parent = fr })
	UI.panel({ BackgroundColor3 = rgb(Crews.FlagPalette[flag.secondary]), Size = UDim2.fromOffset(84, 14), Position = UDim2.fromOffset(0, 21), Parent = preview })
	if officer then
		for row, which in { "primary", "secondary" } do
			for i, col in Crews.FlagPalette do
				local b = UI.button({ Text = "", BackgroundColor3 = rgb(col), Size = UDim2.fromOffset(24, 24), Position = UDim2.fromOffset(96 + (i - 1) * 28, (row - 1) * 30), Parent = fr }, function()
					local a = if which == "primary" then i else flag.primary
					local bb = if which == "secondary" then i else flag.secondary
					ask("CrewFlag", { primary = a, secondary = bb }, "Flag updated")
					Menu.refresh()
				end)
				if flag[which] == i then
					UI.stroke(b, Color3.new(1, 1, 1), 2)
				end
			end
		end
	end

	header(("Members (%d / %d)"):format(#crew.members, Crews.MaxMembers))
	for _, m in crew.members do
		local f = card(("%s  -  %s%s"):format(m.name, m.roleName, if m.online then "  (online)" else ""), "Bounty " .. Format.short(m.bounty or 0))
		if m.userId ~= player.UserId and myRole > m.role then
			cardButton(f, "Promote", UI.Colors.Green, function()
				local text = if m.role >= Crews.Roles.FirstMate then "This makes them CAPTAIN and you become a first mate." else "Make them a first mate?"
				confirm("Promote " .. m.name .. "?", text, "Promote", function()
					ask("CrewPromote", { userId = m.userId })
					Menu.refresh()
				end)
			end, 80)
			if m.role > Crews.Roles.Member then
				cardButton(f, "Demote", UI.Colors.Blue, function()
					ask("CrewDemote", { userId = m.userId })
					Menu.refresh()
				end, 80)
			end
			cardButton(f, "Kick", UI.Colors.Red, function()
				confirm("Remove " .. m.name .. "?", "They will be removed from the crew.", "Kick", function()
					ask("CrewKick", { userId = m.userId })
					Menu.refresh()
				end)
			end, 60)
		end
	end

	if officer then
		header("Invite players in this server")
		local any = false
		for _, other in Players:GetPlayers() do
			local cid = other:GetAttribute("CrewId")
			if other ~= player and (cid == nil or cid == "") then
				any = true
				local f = card(other.DisplayName, ("Level %d"):format(other:GetAttribute("Level") or 1))
				cardButton(f, "Invite", UI.Colors.Green, function()
					ask("CrewInvite", { target = other }, "Invite sent to " .. other.DisplayName)
				end, 80)
			end
		end
		if not any then
			para("No crewless players here right now.")
		end

		header("Sea battle")
		para(("Challenge a crew in this server. Both crews sail identical %s ships in the arena; each sailor has %d lives. Sink their ship or outlast them to win bounty and Doubloons."):format(Ships.Classes[Crews.Battle.ShipClass].name, Crews.Battle.LivesPerMember))
		local list = C.State.request("ListCrews")
		if token ~= renderToken then
			return
		end
		local shown = false
		for _, other in (list.crews or {}) do
			if other.id ~= crew.id then
				shown = true
				local f = card(other.name, ("%d online  |  bounty %s  |  %d wins"):format(other.online, Format.short(other.bounty or 0), other.wins or 0))
				cardButton(f, "Challenge", UI.Colors.Red, function()
					ask("ChallengeCrew", { crewId = other.id }, "Challenge sent!")
				end, 100)
			end
		end
		if not shown then
			para("No other crews are online in this server.")
		end
	end

	local row = rowOfButtons()
	UI.button({ Text = "Leave crew", BackgroundColor3 = UI.Colors.Red, Size = UDim2.fromOffset(150, 40), Parent = row }, function()
		confirm("Leave " .. crew.name .. "?", "You can be invited back later.", "Leave", function()
			ask("CrewLeave", nil, "You left the crew")
			Menu.refresh()
		end)
	end)
	if myRole >= Crews.Roles.Captain then
		UI.button({ Text = "Disband crew", BackgroundColor3 = Color3.fromRGB(120, 20, 20), Size = UDim2.fromOffset(150, 40), Parent = row }, function()
			confirm("Disband " .. crew.name .. "?", "The crew and its name are gone for everyone. This can't be undone.", "Disband", function()
				ask("CrewDisband", nil, "Crew disbanded")
				Menu.refresh()
			end)
		end)
	end
end
render.Crew = crewBlock

render.Ships = function(p)
	para("Launch your ship from any harbor dock. Ships are your main way to earn: sink Navy warships, win sea battles and carry your crew between islands.")
	local row = rowOfButtons()
	UI.button({ Text = "Launch selected ship", BackgroundColor3 = UI.Colors.Green, Size = UDim2.fromOffset(220, 40), Parent = row }, function()
		ask("SpawnShip", nil, "Ship launched - take the wheel!")
	end)
	UI.button({ Text = "Dock my ship", BackgroundColor3 = UI.Colors.Blue, Size = UDim2.fromOffset(160, 40), Parent = row }, function()
		ask("DespawnShip", nil, "Ship docked")
	end)
	for _, key in Ships.Order do
		local cfg = Ships.Classes[key]
		local owned = p.ships.owned[key] == true
		local sub = ("Level %d  |  Hull %s  |  Speed %d  |  %d cannons a side"):format(cfg.level, Format.commas(cfg.hp), cfg.speed, cfg.cannonsPerSide or 0)
		local f = card(cfg.name, sub)
		if owned then
			if p.ships.selected == key then
				cardButton(f, "Selected", UI.Colors.Green, nil)
			else
				cardButton(f, "Select", UI.Colors.Blue, function()
					ask("SelectShip", { class = key })
				end)
			end
		else
			cardButton(f, Format.short(cfg.price) .. " D", UI.Colors.Gold, function()
				confirm("Buy the " .. cfg.name .. "?", ("Costs %s Doubloons. Needs level %d."):format(Format.commas(cfg.price), cfg.level), "Buy", function()
					ask("BuyShip", { class = key })
				end)
			end, 110)
		end
	end
	para("Steer: W/S (or stick) for sails, A/D to turn. B or the FIRE button fires the side facing your camera.")
end

local function itemPrice(it): (string, Color3?, (() -> ())?)
	if it.free then
		return "Free", nil, nil
	elseif it.money then
		return Format.short(it.money) .. " D", UI.Colors.Gold, nil
	elseif it.product then
		local prod = Products.Items[it.product]
		return "R$ " .. (if prod then prod.robux else "?"), UI.Colors.Robux, nil
	end
	return "", nil, nil
end

render.Shop = function(p)
	if not shopInfo then
		local token = renderToken
		local res = C.State.request("ShopInfo")
		if token ~= renderToken then
			return
		end
		shopInfo = if res.ok then res else { rollsAllowed = false, studio = false }
	end
	para("Looks only - nothing here makes you stronger in a fight. Ship styles first!")
	local cats = rowOfButtons()
	cats.Size = UDim2.new(1, 0, 0, 84)
	local grid = cats:FindFirstChildOfClass("UIListLayout")
	if grid then
		grid:Destroy()
	end
	UI.new("UIGridLayout", { CellSize = UDim2.fromOffset(112, 36), CellPadding = UDim2.fromOffset(6, 6), SortOrder = Enum.SortOrder.LayoutOrder, Parent = cats })
	local allCats = table.clone(Cosmetics.ShipCategories)
	for _, c in Cosmetics.CharacterCategories do
		if c ~= "Emote" then
			table.insert(allCats, c)
		end
	end
	for i, cat in allCats do
		UI.button({ Text = cat, TextSize = 14, LayoutOrder = i, BackgroundColor3 = if cat == shopCategory then UI.Colors.Gold else UI.Colors.Panel2, TextColor3 = if cat == shopCategory then UI.Colors.Ink else UI.Colors.Text, Parent = cats }, function()
			shopCategory = cat
			Menu.refresh()
		end)
	end
	header(shopCategory)
	local equipped = p.cosmetics.equipped[shopCategory]
	for _, it in Cosmetics.Items[shopCategory] do
		local owned = it.free or p.cosmetics.owned[shopCategory .. ":" .. it.id]
		local priceText, priceColor = itemPrice(it)
		local f = card(it.name, if owned then "Owned" else priceText, if it.color then rgb(it.color) elseif it.torso then rgb(it.torso) else nil)
		if owned then
			if equipped == it.id then
				cardButton(f, "Equipped", UI.Colors.Green, nil)
			else
				cardButton(f, "Equip", UI.Colors.Blue, function()
					ask("EquipCosmetic", { category = shopCategory, id = it.id })
				end)
			end
		elseif it.money then
			cardButton(f, priceText, priceColor, function()
				confirm("Buy " .. it.name .. "?", ("Costs %s Doubloons."):format(Format.commas(it.money)), "Buy", function()
					ask("BuyCosmetic", { category = shopCategory, id = it.id }, "Bought " .. it.name)
				end)
			end, 110)
		elseif it.product then
			local prod = Products.Items[it.product]
			if prod and (prod.id ~= 0 or (shopInfo and shopInfo.studio)) then
				cardButton(f, priceText, priceColor, function()
					local res = ask("BuyProduct", { key = it.product })
					if res.studioFree then
						C.HUD.toast("Studio test: granted for free", "info")
					end
				end, 110)
			else
				cardButton(f, "Coming soon", nil, nil, 110)
			end
		end
	end
end

render.Emotes = function(p)
	para("Tap an emote to play it. Buy more in the list below.")
	for _, it in Cosmetics.Items.Emote do
		local owned = it.free or p.cosmetics.owned["Emote:" .. it.id]
		local priceText, priceColor = itemPrice(it)
		local f = card(it.name, if owned then "Owned" else priceText)
		if owned then
			cardButton(f, "Play", UI.Colors.Green, function()
				C.State.action("Emote", { id = it.id })
				Menu.close()
			end)
		elseif it.money then
			cardButton(f, priceText, priceColor, function()
				ask("BuyCosmetic", { category = "Emote", id = it.id }, "Bought " .. it.name)
			end, 110)
		elseif it.product then
			cardButton(f, priceText, priceColor, function()
				ask("BuyProduct", { key = it.product })
			end, 110)
		end
	end
end

render.Bounties = function(_p)
	para("The most wanted pirates. Bounties are also posted on the wanted board in Driftwood Harbor.")
	local token = renderToken
	local res = C.State.request("GetLeaderboard")
	if token ~= renderToken then
		return
	end
	for i, e in (res.entries or {}) do
		local f = card(("#%d  %s"):format(i, e.name or "?"), Format.commas(e.bounty or 0) .. " Doubloons")
		local img = UI.new("ImageLabel", {
			Image = ("rbxthumb://type=AvatarHeadShot&id=%d&w=48&h=48"):format(e.userId or 1),
			BackgroundTransparency = 1,
			Size = UDim2.fromOffset(44, 44),
			Parent = f:FindFirstChild("Buttons"),
		})
		local _ = img
	end
	if not res.entries or #res.entries == 0 then
		para("No bounties yet. Be the first!")
	end
end

render.Quests = function(p)
	local island = ctx.island or C.Senses.island()
	if p.quest.id ~= "" then
		header("Current quest")
		local row = rowOfButtons()
		UI.button({ Text = "Abandon quest", BackgroundColor3 = UI.Colors.Red, Size = UDim2.fromOffset(180, 40), Parent = row }, function()
			ask("AbandonQuest", nil, "Quest abandoned")
			Menu.refresh()
		end)
	end
	if not island then
		para("Find a quest giver (the ! marker) on any island to take quests.")
		return
	end
	local token = renderToken
	local res = C.State.request("GetQuests", { island = island })
	if token ~= renderToken or not res.ok then
		if res.msg then
			para(res.msg)
		end
		return
	end
	header(res.giver)
	for _, q in res.quests do
		local sub = ("+%s XP  +%s D%s  |  Level %d"):format(Format.short(q.xp), Format.short(q.money), if q.bounty > 0 then ("  +%s bounty"):format(Format.short(q.bounty)) else "", q.minLevel)
		local f = card(q.text, sub)
		if res.active == q.id then
			cardButton(f, "Active", UI.Colors.Green, nil)
		elseif q.available then
			cardButton(f, "Accept", UI.Colors.Blue, function()
				ask("AcceptQuest", { id = q.id }, "Quest accepted!")
				Menu.refresh()
			end)
		else
			cardButton(f, ("Lv %d"):format(q.minLevel), nil, nil)
		end
	end
end

------------------------------------------------------------------ Open/close
function Menu.refresh()
	if not openState then
		return
	end
	renderToken += 1
	local token = renderToken
	for _, c in content:GetChildren() do
		if not c:IsA("UIListLayout") and not c:IsA("UIPadding") then
			c:Destroy()
		end
	end
	order = 0
	titleLabel.Text = current
	for name, b in tabButtons do
		b.BackgroundColor3 = if name == current then UI.Colors.Gold else UI.Colors.Panel2
		b.TextColor3 = if name == current then UI.Colors.Ink else UI.Colors.Text
	end
	local p = profile()
	if not p then
		para("Loading your save...")
		return
	end
	task.spawn(function()
		local ok, err = pcall(render[current], p)
		if not ok and token == renderToken then
			warn("[Menu] " .. tostring(err))
		end
	end)
end

function Menu.open(tab: string?, context: { [string]: any }?)
	if tab == "Quest" then
		tab = "Quests"
	end
	if tab and render[tab] then
		current = tab
	end
	ctx = context or {}
	openState = true
	root.Visible = true
	Menu.refresh()
	if UI.isGamepad() then
		GuiService.SelectedObject = tabButtons[current]
	end
end

function Menu.close()
	openState = false
	root.Visible = false
	renderToken += 1
	if GuiService.SelectedObject and GuiService.SelectedObject:IsDescendantOf(root) then
		GuiService.SelectedObject = nil
	end
end

function Menu.toggle()
	if openState then
		Menu.close()
	else
		Menu.open(nil, {})
	end
end

function Menu.isOpen(): boolean
	return openState
end

local function build()
	gui = UI.screen("Menu", 5)
	UI.autoscale(gui)
	root = UI.panel({ Size = UDim2.fromOffset(900, 560), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Visible = false, Parent = gui })
	UI.stroke(root, UI.Colors.Gold, 2)
	titleLabel = UI.label({ Text = "", Font = UI.Title, TextSize = 26, TextColor3 = UI.Colors.Gold, Position = UDim2.fromOffset(196, 10), Size = UDim2.new(1, -260, 0, 34), Parent = root })
	UI.button({ Text = "X", BackgroundColor3 = UI.Colors.Red, Size = UDim2.fromOffset(44, 44), AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -8, 0, 8), Parent = root }, Menu.close)

	local tabs = UI.scroll({ Size = UDim2.new(0, 176, 1, -20), Position = UDim2.fromOffset(10, 10), Parent = root })
	UI.list(tabs, 6)
	for i, name in TABS do
		tabButtons[name] = UI.button({ Text = name, LayoutOrder = i, Size = UDim2.new(1, -10, 0, 40), Parent = tabs }, function()
			current = name
			Menu.refresh()
		end)
	end

	content = UI.scroll({ Size = UDim2.new(1, -206, 1, -64), Position = UDim2.fromOffset(196, 54), Parent = root })
	UI.list(content, 8)
	UI.new("UIPadding", { PaddingRight = UDim.new(0, 10), Parent = content })
end

function Menu.Init(c)
	C = c
	UI = c.UI
end

function Menu.Start()
	build()
	C.State.Changed:Connect(function()
		if openState then
			Menu.refresh()
		end
	end)
	UserInputService.InputBegan:Connect(function(input, processed)
		if processed and input.KeyCode ~= Enum.KeyCode.ButtonSelect then
			return
		end
		if input.KeyCode == Enum.KeyCode.M or input.KeyCode == Enum.KeyCode.ButtonSelect then
			Menu.toggle()
		elseif input.KeyCode == Enum.KeyCode.ButtonB and openState then
			Menu.close()
		end
	end)
end

return Menu
