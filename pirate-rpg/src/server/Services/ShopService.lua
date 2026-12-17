--!nonstrict
-- The shop: cosmetics for Doubloons, and Robux developer products (cosmetics, chosen fruits,
-- Sovereign Will rolls). MarketplaceService.ProcessReceipt goes through Logic/ReceiptLogic so a
-- purchase is never granted twice and never lost. Cosmetics never change combat power.

local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Products = require(Shared.Config.Products)
local Cosmetics = require(Shared.Config.Cosmetics)
local Styles = require(Shared.Config.Styles)
local DataSchema = require(Shared.Logic.DataSchema)
local ReceiptLogic = require(Shared.Logic.ReceiptLogic)
local Format = require(Shared.Logic.Format)

local ShopService = {}

local Reg: any
local byId: { [number]: { key: string, item: { [string]: any } } } = {}
local SHIP_CATEGORIES = {}
for _, c in Cosmetics.ShipCategories do
	SHIP_CATEGORIES[c] = true
end

local function findCosmetic(category: string, id: string): { [string]: any }?
	for _, it in Cosmetics.Items[category] or {} do
		if it.id == id then
			return it
		end
	end
	return nil
end

local function owns(data: { [string]: any }, category: string, id: string): boolean
	local it = findCosmetic(category, id)
	if not it then
		return false
	end
	return it.free == true or data.cosmetics.owned[category .. ":" .. id] == true
end
ShopService.owns = owns

-- Applies a product to a profile. Must not fail for a valid product (the player has paid).
local function grant(player: Player, data: { [string]: any }, product: { [string]: any }): boolean
	if product.kind == "Cosmetic" then
		data.cosmetics.owned[product.category .. ":" .. product.item] = true
		task.defer(function()
			Reg.Remote.notify(player, ("Unlocked %s! Equip it in the Shop."):format((findCosmetic(product.category, product.item) or { name = product.item }).name), "money")
		end)
		return true
	elseif product.kind == "Fruit" then
		if not Styles.Fruits[product.item] then
			return false
		end
		table.insert(data.storedFruits, product.item)
		task.defer(function()
			Reg.Remote.fxTo(player, "FruitGet", { key = product.item, source = "the shop" })
			Reg.Remote.notify(player, ("The %s is in your satchel. Eat it from the Fruits menu."):format(Styles.Fruits[product.item].name), "fruit")
		end)
		return true
	elseif product.kind == "Roll" then
		data.rolls.paid += product.amount
		task.defer(function()
			Reg.Remote.notify(player, ("+%d Sovereign Will roll%s"):format(product.amount, if product.amount == 1 then "" else "s"), "money")
		end)
		return true
	end
	return false
end

local function processReceipt(receipt: any): Enum.ProductPurchaseDecision
	local player = Players:GetPlayerByUserId(receipt.PlayerId)
	if not player then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	local session = Reg.DataService.session(player)
	local profile = Reg.DataService.get(player)
	local decision = ReceiptLogic.process({ PurchaseId = tostring(receipt.PurchaseId), ProductId = receipt.ProductId }, {
		profile = profile,
		pending = if session then session.pendingReceipts else {},
		hasReceipt = DataSchema.hasReceipt,
		addReceipt = DataSchema.addReceipt,
		lookup = function(productId: number)
			local entry = byId[productId]
			return entry and entry.item or nil
		end,
		grant = function(data, product)
			return grant(player, data, product)
		end,
		save = function()
			if not session then
				return false
			end
			if session.memoryOnly then
				-- Without DataStores nothing can be kept: only Studio tests may complete.
				return RunService:IsStudio()
			end
			return Reg.DataService.save(player)
		end,
	})
	if profile then
		Reg.ProfileService.changed(player)
	end
	if decision == "PurchaseGranted" then
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
	return Enum.ProductPurchaseDecision.NotProcessedYet
end

function ShopService.Init(reg: any)
	Reg = reg
	for key, item in Products.Items do
		if item.id ~= 0 then
			assert(byId[item.id] == nil, "Two products share the id " .. item.id)
			byId[item.id] = { key = key, item = item }
		end
	end
	MarketplaceService.ProcessReceipt = processReceipt

	local R = reg.Remote

	-- Asks Roblox to show the purchase prompt for a product key from Config/Products.
	R.onRequest("BuyProduct", function(player, args)
		local key = args.key
		local item = type(key) == "string" and Products.Items[key] or nil
		local d = Reg.ProfileService.get(player)
		if not item or not d then
			return R.fail("Unknown item")
		end
		if item.kind == "Cosmetic" and d.cosmetics.owned[item.category .. ":" .. item.item] then
			return R.fail("You already own this")
		end
		if item.kind == "Roll" then
			if not Reg.RollService.paidRollsAllowed(player) then
				return R.fail("Paid rolls aren't available in your region")
			end
			if d.willpower.Sovereign then
				return R.fail("You already have Sovereign Will")
			end
		end
		if item.id == 0 then
			if RunService:IsStudio() then
				-- Studio testing: grant for free so every item can be tried before products exist.
				grant(player, d, item)
				Reg.ProfileService.changed(player)
				return { ok = true, studioFree = true }
			end
			return R.fail("Not for sale yet")
		end
		MarketplaceService:PromptProductPurchase(player, item.id)
		return { ok = true }
	end)

	R.onRequest("BuyCosmetic", function(player, args)
		local d = Reg.ProfileService.get(player)
		local cat, id = args.category, args.id
		local it = type(cat) == "string" and type(id) == "string" and findCosmetic(cat, id) or nil
		if not d or not it then
			return R.fail("Unknown item")
		end
		if owns(d, cat, id) then
			return R.fail("You already own this")
		end
		if not it.money then
			return R.fail("This item is sold for Robux")
		end
		if not Reg.ProfileService.trySpend(player, it.money) then
			return R.fail(("Costs %s Doubloons"):format(Format.commas(it.money)))
		end
		d.cosmetics.owned[cat .. ":" .. id] = true
		Reg.ProfileService.changed(player)
		Reg.DataService.save(player)
		return { ok = true }
	end)

	R.onRequest("EquipCosmetic", function(player, args)
		local d = Reg.ProfileService.get(player)
		local cat, id = args.category, args.id
		if not d or type(cat) ~= "string" or type(id) ~= "string" or cat == "Emote" then
			return R.fail("Can't equip that")
		end
		if d.cosmetics.equipped[cat] == nil then
			return R.fail("Can't equip that")
		end
		if not owns(d, cat, id) then
			return R.fail("You don't own this")
		end
		d.cosmetics.equipped[cat] = id
		Reg.ProfileService.changed(player)
		if SHIP_CATEGORIES[cat] then
			Reg.ShipService.refreshLook(player)
		else
			Reg.CharacterService.applyCosmetics(player)
			if cat == "WeaponSkin" then
				Reg.CharacterService.equipWeapon(player)
			end
		end
		return { ok = true }
	end)

	R.onRequest("ShopInfo", function(player)
		return {
			ok = true,
			rollsAllowed = Reg.RollService.paidRollsAllowed(player),
			studio = RunService:IsStudio(),
		}
	end)
end

function ShopService.Start() end

return ShopService
