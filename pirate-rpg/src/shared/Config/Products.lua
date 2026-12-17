--!nonstrict
-- ALL Robux product IDs live here. Create each one as a Developer Product in the Creator Hub
-- (see docs/PRODUCTS.md), then paste its ID in place of the 0.
--
-- While an ID is 0 the item shows "Not for sale yet" in live servers. Inside Roblox Studio only,
-- buying an item with ID 0 grants it for free so you can test everything before creating products.
--
-- `robux` is the suggested price to set in the Creator Hub (the real price is read from Roblox).

local Products = {}

Products.Items = {
	-- Ship cosmetics (main line)
	Hull_NavyBlue = { id = 0, robux = 149, kind = "Cosmetic", category = "Hull", item = "NavyBlue" },
	Hull_Crimson = { id = 0, robux = 199, kind = "Cosmetic", category = "Hull", item = "Crimson" },
	Hull_Gilded = { id = 0, robux = 449, kind = "Cosmetic", category = "Hull", item = "Gilded" },
	Hull_Ghost = { id = 0, robux = 399, kind = "Cosmetic", category = "Hull", item = "Ghost" },
	Hull_Coral = { id = 0, robux = 249, kind = "Cosmetic", category = "Hull", item = "Coral" },
	Sails_Midnight = { id = 0, robux = 149, kind = "Cosmetic", category = "Sails", item = "Midnight" },
	Sails_Sunburst = { id = 0, robux = 199, kind = "Cosmetic", category = "Sails", item = "Sunburst" },
	Sails_Storm = { id = 0, robux = 199, kind = "Cosmetic", category = "Sails", item = "Storm" },
	Sails_Ember = { id = 0, robux = 299, kind = "Cosmetic", category = "Sails", item = "Ember" },
	Fig_Serpent = { id = 0, robux = 249, kind = "Cosmetic", category = "Figurehead", item = "Serpent" },
	Fig_Lion = { id = 0, robux = 249, kind = "Cosmetic", category = "Figurehead", item = "Lion" },
	Fig_Phoenix = { id = 0, robux = 399, kind = "Cosmetic", category = "Figurehead", item = "Phoenix" },
	Fig_Kraken = { id = 0, robux = 349, kind = "Cosmetic", category = "Figurehead", item = "Kraken" },
	Flag_Anchor = { id = 0, robux = 99, kind = "Cosmetic", category = "Flag", item = "Anchor" },
	Flag_Compass = { id = 0, robux = 99, kind = "Cosmetic", category = "Flag", item = "Compass" },
	Flag_Eye = { id = 0, robux = 149, kind = "Cosmetic", category = "Flag", item = "Eye" },
	Wake_Sapphire = { id = 0, robux = 149, kind = "Cosmetic", category = "Wake", item = "Sapphire" },
	Wake_Ember = { id = 0, robux = 149, kind = "Cosmetic", category = "Wake", item = "Ember" },
	Wake_Spectral = { id = 0, robux = 199, kind = "Cosmetic", category = "Wake", item = "Spectral" },
	Cannon_Inferno = { id = 0, robux = 149, kind = "Cosmetic", category = "CannonFX", item = "Inferno" },
	Cannon_Frost = { id = 0, robux = 149, kind = "Cosmetic", category = "CannonFX", item = "Frost" },
	Cannon_Void = { id = 0, robux = 199, kind = "Cosmetic", category = "CannonFX", item = "Void" },

	-- Character cosmetics
	Outfit_Gilded = { id = 0, robux = 199, kind = "Cosmetic", category = "Outfit", item = "Gilded" },
	Outfit_StormRider = { id = 0, robux = 149, kind = "Cosmetic", category = "Outfit", item = "StormRider" },
	Outfit_Midnight = { id = 0, robux = 149, kind = "Cosmetic", category = "Outfit", item = "Midnight" },
	Hair_Spikes = { id = 0, robux = 79, kind = "Cosmetic", category = "Hair", item = "Spikes" },
	Hair_Topknot = { id = 0, robux = 79, kind = "Cosmetic", category = "Hair", item = "Topknot" },
	Hair_Braids = { id = 0, robux = 99, kind = "Cosmetic", category = "Hair", item = "Braids" },
	Coat_Greatcoat = { id = 0, robux = 249, kind = "Cosmetic", category = "Coat", item = "Greatcoat" },
	Coat_Cape = { id = 0, robux = 199, kind = "Cosmetic", category = "Coat", item = "Cape" },
	Coat_Fur = { id = 0, robux = 199, kind = "Cosmetic", category = "Coat", item = "Fur" },
	Weapon_SeaGlass = { id = 0, robux = 149, kind = "Cosmetic", category = "WeaponSkin", item = "SeaGlass" },
	Weapon_Sunforged = { id = 0, robux = 249, kind = "Cosmetic", category = "WeaponSkin", item = "Sunforged" },
	Weapon_Bloodmoon = { id = 0, robux = 249, kind = "Cosmetic", category = "WeaponSkin", item = "Bloodmoon" },
	Aura_Embers = { id = 0, robux = 299, kind = "Cosmetic", category = "Aura", item = "Embers" },
	Aura_Frostmist = { id = 0, robux = 299, kind = "Cosmetic", category = "Aura", item = "Frostmist" },
	Aura_Starlight = { id = 0, robux = 349, kind = "Cosmetic", category = "Aura", item = "Starlight" },
	Aura_Tidal = { id = 0, robux = 299, kind = "Cosmetic", category = "Aura", item = "Tidal" },
	Emote_Jig = { id = 0, robux = 49, kind = "Cosmetic", category = "Emote", item = "Jig" },
	Emote_BladeTwirl = { id = 0, robux = 79, kind = "Cosmetic", category = "Emote", item = "BladeTwirl" },
	Emote_Bow = { id = 0, robux = 49, kind = "Cosmetic", category = "Emote", item = "Bow" },

	-- Chosen cursed fruits (never a random roll: you pick exactly which fruit you buy)
	Fruit_Cinder = { id = 0, robux = 1399, kind = "Fruit", item = "Cinder" },
	Fruit_Rime = { id = 0, robux = 1299, kind = "Fruit", item = "Rime" },
	Fruit_Tempest = { id = 0, robux = 1799, kind = "Fruit", item = "Tempest" },
	Fruit_Umbra = { id = 0, robux = 1699, kind = "Fruit", item = "Umbra" },
	Fruit_Gravitas = { id = 0, robux = 1899, kind = "Fruit", item = "Gravitas" },
	Fruit_Wildheart = { id = 0, robux = 799, kind = "Fruit", item = "Wildheart" },
	Fruit_Haze = { id = 0, robux = 899, kind = "Fruit", item = "Haze" },
	Fruit_Coil = { id = 0, robux = 499, kind = "Fruit", item = "Coil" },

	-- Sovereign Will rolls. These are paid random items: hidden and refused where
	-- PolicyService says paid random items are restricted. Odds are shown before purchase.
	Roll_1 = { id = 0, robux = 99, kind = "Roll", amount = 1 },
	Roll_5 = { id = 0, robux = 449, kind = "Roll", amount = 5 },
}

return Products
