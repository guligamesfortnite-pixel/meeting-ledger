--!nonstrict
-- Bounty from player kills (with anti-farming), the global bounty leaderboard, and the
-- illustrated wanted posters on the harbor's wanted board. Bounties never appear above heads.

local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local BountyCfg = require(Shared.Config.Bounty)
local BountyMath = require(Shared.Logic.BountyMath)
local Format = require(Shared.Logic.Format)

local BountyService = {}

local Reg: any
local board: OrderedDataStore? = nil
local lastRecorded: { [number]: number } = {}
local names: { [number]: string } = {}
local cache: { { userId: number, name: string, bounty: number } } = {}

local function nameOf(userId: number): string
	local n = names[userId]
	if n then
		return n
	end
	local p = Players:GetPlayerByUserId(userId)
	if p then
		names[userId] = p.DisplayName
		return p.DisplayName
	end
	local ok, result = pcall(function()
		return Players:GetNameFromUserIdAsync(userId)
	end)
	local name = if ok and type(result) == "string" then result else ("Pirate " .. userId)
	names[userId] = name
	return name
end

function BountyService.onPlayerKilled(killer: Player, victim: Player)
	if killer == victim then
		return
	end
	local kd, vd = Reg.ProfileService.get(killer), Reg.ProfileService.get(victim)
	if not kd or not vd then
		return
	end
	kd.lifetime.playerKills += 1
	vd.lifetime.deaths += 1
	-- Crew battles pay out at the end of the battle instead.
	if killer:GetAttribute("InBattle") or victim:GetAttribute("InBattle") then
		return
	end
	local now = os.time()
	local key = tostring(victim.UserId)
	kd.pvpLog = BountyMath.trimLog(kd.pvpLog, now, BountyCfg)
	local gain, loss, history = BountyMath.pvpTransfer(kd.bounty, vd.bounty, kd.level, vd.level, kd.pvpLog[key], now, BountyCfg)
	kd.pvpLog[key] = history
	if gain > 0 then
		Reg.ProfileService.addBounty(killer, gain, "Defeated " .. victim.DisplayName)
		Reg.Remote.notify(killer, ("You took down %s! Bounty +%s"):format(victim.DisplayName, Format.short(gain)), "bounty")
	elseif #history > 1 then
		Reg.Remote.notify(killer, ("No more bounty from %s for a while."):format(victim.DisplayName), "warn")
	else
		Reg.Remote.notify(killer, ("%s is too weak to raise your bounty."):format(victim.DisplayName), "warn")
	end
	if loss > 0 then
		Reg.ProfileService.addBounty(victim, -loss, "Defeated")
	end
	Reg.ProfileService.changed(killer)
	Reg.ProfileService.changed(victim)
end

-- Called by DataService after each successful save.
function BountyService.recordLeaderboard(player: Player, data: { [string]: any })
	if not board then
		return
	end
	local id = player.UserId
	if id <= 0 or lastRecorded[id] == data.bounty then
		return
	end
	local ok = pcall(function()
		(board :: OrderedDataStore):SetAsync(tostring(id), math.floor(data.bounty))
	end)
	if ok then
		lastRecorded[id] = data.bounty
	end
end

-- Merges the saved leaderboard with live bounties of everyone in this server.
local function rebuild(stored: { { userId: number, bounty: number } })
	local merged: { [number]: number } = {}
	for _, e in stored do
		merged[e.userId] = e.bounty
	end
	for _, p in Players:GetPlayers() do
		local d = Reg.ProfileService.get(p)
		if d then
			merged[p.UserId] = d.bounty
		end
	end
	local list = {}
	for id, b in merged do
		table.insert(list, { userId = id, name = nameOf(id), bounty = b })
	end
	table.sort(list, function(a, b)
		return a.bounty > b.bounty
	end)
	while #list > BountyCfg.Leaderboard.Size do
		table.remove(list)
	end
	cache = list
end

local storedTop: { { userId: number, bounty: number } } = {}
local function refresh()
	if board then
		local ok, pages = pcall(function()
			return (board :: OrderedDataStore):GetSortedAsync(false, BountyCfg.Leaderboard.Size)
		end)
		if ok and pages then
			local got = {}
			local ok2, page = pcall(function()
				return pages:GetCurrentPage()
			end)
			if ok2 and page then
				for _, entry in page do
					local uid = tonumber(entry.key)
					if uid then
						table.insert(got, { userId = uid, bounty = entry.value })
					end
				end
				storedTop = got
			end
		end
	end
	rebuild(storedTop)
end

------------------------------------------------------------------ Wanted posters
local posterGui: SurfaceGui? = nil

local function makePoster(parent: Instance, index: number): Frame
	local f = Instance.new("Frame")
	f.Name = "Poster" .. index
	f.BackgroundColor3 = Color3.fromRGB(236, 214, 165)
	f.BorderSizePixel = 0
	f.LayoutOrder = index
	local stroke = Instance.new("UIStroke")
	stroke.Color = Color3.fromRGB(110, 75, 40)
	stroke.Thickness = 3
	stroke.Parent = f
	local title = Instance.new("TextLabel")
	title.Name = "Title"
	title.BackgroundTransparency = 1
	title.Size = UDim2.fromScale(1, 0.14)
	title.Font = Enum.Font.Fondamento
	title.TextScaled = true
	title.TextColor3 = Color3.fromRGB(60, 30, 15)
	title.Text = "WANTED"
	title.Parent = f
	local pic = Instance.new("ImageLabel")
	pic.Name = "Photo"
	pic.BackgroundColor3 = Color3.fromRGB(200, 175, 130)
	pic.BorderSizePixel = 0
	pic.Position = UDim2.fromScale(0.1, 0.15)
	pic.Size = UDim2.fromScale(0.8, 0.5)
	pic.ScaleType = Enum.ScaleType.Crop
	pic.ImageColor3 = Color3.fromRGB(240, 220, 190)
	pic.Parent = f
	local tag = Instance.new("TextLabel")
	tag.Name = "Tag"
	tag.BackgroundTransparency = 1
	tag.Position = UDim2.fromScale(0, 0.66)
	tag.Size = UDim2.fromScale(1, 0.08)
	tag.Font = Enum.Font.Fondamento
	tag.TextScaled = true
	tag.TextColor3 = Color3.fromRGB(90, 50, 25)
	tag.Text = "DEAD OR ALIVE"
	tag.Parent = f
	local nameLabel = Instance.new("TextLabel")
	nameLabel.Name = "PlayerName"
	nameLabel.BackgroundTransparency = 1
	nameLabel.Position = UDim2.fromScale(0.05, 0.74)
	nameLabel.Size = UDim2.fromScale(0.9, 0.11)
	nameLabel.Font = Enum.Font.GothamBlack
	nameLabel.TextScaled = true
	nameLabel.TextColor3 = Color3.fromRGB(50, 25, 10)
	nameLabel.Parent = f
	local bounty = Instance.new("TextLabel")
	bounty.Name = "Bounty"
	bounty.BackgroundTransparency = 1
	bounty.Position = UDim2.fromScale(0.05, 0.86)
	bounty.Size = UDim2.fromScale(0.9, 0.11)
	bounty.Font = Enum.Font.GothamBlack
	bounty.TextScaled = true
	bounty.TextColor3 = Color3.fromRGB(120, 20, 20)
	bounty.Parent = f
	f.Parent = parent
	return f
end

local function buildPosters()
	local boardPart = Reg.WorldService.wantedBoard
	if not boardPart then
		return
	end
	local gui = Instance.new("SurfaceGui")
	gui.Name = "WantedPosters"
	gui.Face = Enum.NormalId.Front
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 40
	gui.LightInfluence = 0.6
	local grid = Instance.new("UIGridLayout")
	grid.CellSize = UDim2.fromScale(0.23, 0.46)
	grid.CellPadding = UDim2.fromScale(0.02, 0.04)
	grid.HorizontalAlignment = Enum.HorizontalAlignment.Center
	grid.VerticalAlignment = Enum.VerticalAlignment.Center
	grid.SortOrder = Enum.SortOrder.LayoutOrder
	grid.Parent = gui
	for i = 1, BountyCfg.Leaderboard.PosterCount do
		makePoster(gui, i).Visible = false
	end
	gui.Parent = boardPart
	posterGui = gui
end

local function updatePosters()
	local gui = posterGui
	if not gui then
		return
	end
	for i = 1, BountyCfg.Leaderboard.PosterCount do
		local f = gui:FindFirstChild("Poster" .. i) :: Frame?
		local e = cache[i]
		if f then
			f.Visible = e ~= nil
			if e then
				(f:FindFirstChild("Photo") :: ImageLabel).Image = ("rbxthumb://type=AvatarHeadShot&id=%d&w=150&h=150"):format(e.userId);
				(f:FindFirstChild("PlayerName") :: TextLabel).Text = e.name;
				(f:FindFirstChild("Bounty") :: TextLabel).Text = Format.commas(e.bounty) .. " D"
			end
		end
	end
end

function BountyService.top(): { { userId: number, name: string, bounty: number } }
	return cache
end

function BountyService.Init(reg: any)
	Reg = reg
	local ok, store = pcall(function()
		return DataStoreService:GetOrderedDataStore("BountyBoard_v1")
	end)
	if ok then
		board = store
	end

	reg.Remote.onRequest("GetLeaderboard", function(_player)
		return { ok = true, entries = cache }
	end)
end

function BountyService.Start()
	buildPosters()
	Players.PlayerRemoving:Connect(function(p)
		lastRecorded[p.UserId] = nil
	end)
	task.spawn(function()
		local tick = 0
		while true do
			if tick % math.max(1, math.floor(BountyCfg.Leaderboard.RefreshSeconds / 15)) == 0 then
				refresh()
			else
				rebuild(storedTop)
			end
			updatePosters()
			tick += 1
			task.wait(15)
		end
	end)
end

return BountyService
