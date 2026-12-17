--!nonstrict
-- Cosmetics give no combat power. Each item is one of:
--   free = true                       owned by everyone
--   money = <Doubloons>               earnable in game
--   product = "<key in Products.lua>" bought with Robux
-- Colors are {R,G,B}. Ship cosmetics are listed first because they are the main shop line.

local Cosmetics = {}

Cosmetics.ShipCategories = { "Hull", "Sails", "Figurehead", "Flag", "Wake", "CannonFX" }
Cosmetics.CharacterCategories = { "Outfit", "Hair", "Coat", "WeaponSkin", "Aura", "Emote" }

Cosmetics.Items = {
	------------------------------------------------------------ Ship: hulls
	Hull = {
		{ id = "Oak", name = "Oak Planks", free = true, color = { 120, 85, 55 }, trim = { 70, 50, 30 }, material = "WoodPlanks" },
		{ id = "Ebony", name = "Ebony Hull", money = 400_000, color = { 40, 30, 28 }, trim = { 160, 130, 60 }, material = "WoodPlanks" },
		{ id = "NavyBlue", name = "Deepwater Blue", product = "Hull_NavyBlue", color = { 30, 50, 100 }, trim = { 230, 230, 240 }, material = "WoodPlanks" },
		{ id = "Crimson", name = "Crimson Lacquer", product = "Hull_Crimson", color = { 140, 20, 25 }, trim = { 20, 20, 20 }, material = "SmoothPlastic" },
		{ id = "Gilded", name = "Gilded Leviathan", product = "Hull_Gilded", color = { 220, 170, 50 }, trim = { 60, 20, 10 }, material = "Foil" },
		{ id = "Ghost", name = "Ghostwood", product = "Hull_Ghost", color = { 170, 220, 210 }, trim = { 90, 140, 130 }, material = "Glass" },
		{ id = "Coral", name = "Coral Crust", product = "Hull_Coral", color = { 240, 130, 120 }, trim = { 80, 190, 190 }, material = "Pebble" },
	},
	Sails = {
		{ id = "Canvas", name = "Plain Canvas", free = true, color = { 240, 235, 220 }, stripe = nil },
		{ id = "Patchwork", name = "Patchwork", money = 150_000, color = { 210, 190, 150 }, stripe = { 150, 110, 80 } },
		{ id = "Midnight", name = "Midnight Stripe", product = "Sails_Midnight", color = { 25, 25, 30 }, stripe = { 180, 20, 30 } },
		{ id = "Sunburst", name = "Sunburst Gold", product = "Sails_Sunburst", color = { 255, 210, 90 }, stripe = { 255, 120, 40 } },
		{ id = "Storm", name = "Stormcloud", product = "Sails_Storm", color = { 90, 100, 130 }, stripe = { 255, 245, 140 } },
		{ id = "Ember", name = "Ember Sail", product = "Sails_Ember", color = { 60, 20, 15 }, stripe = { 255, 100, 20 }, glow = true },
	},
	Figurehead = {
		{ id = "None", name = "None", free = true },
		{ id = "Gull", name = "Gull", money = 300_000, color = { 240, 240, 240 } },
		{ id = "Serpent", name = "Coiled Serpent", product = "Fig_Serpent", color = { 40, 140, 90 } },
		{ id = "Lion", name = "Roaring Lion", product = "Fig_Lion", color = { 220, 170, 60 } },
		{ id = "Phoenix", name = "Phoenix", product = "Fig_Phoenix", color = { 255, 110, 30 }, glow = true },
		{ id = "Kraken", name = "Kraken Grip", product = "Fig_Kraken", color = { 120, 40, 110 } },
	},
	Flag = {
		{ id = "Plain", name = "Plain Black", free = true, color = { 20, 20, 20 }, emblem = "Skull", emblemColor = { 240, 240, 240 } },
		{ id = "Sabers", name = "Crossed Sabers", money = 250_000, color = { 20, 20, 20 }, emblem = "Sabers", emblemColor = { 230, 230, 230 } },
		{ id = "Anchor", name = "Iron Anchor", product = "Flag_Anchor", color = { 30, 40, 80 }, emblem = "Anchor", emblemColor = { 240, 200, 80 } },
		{ id = "Compass", name = "Compass Rose", product = "Flag_Compass", color = { 120, 20, 20 }, emblem = "Compass", emblemColor = { 255, 255, 255 } },
		{ id = "Eye", name = "Abyssal Eye", product = "Flag_Eye", color = { 40, 10, 50 }, emblem = "Eye", emblemColor = { 200, 120, 255 } },
	},
	Wake = {
		{ id = "Foam", name = "Sea Foam", free = true, color = { 255, 255, 255 } },
		{ id = "Sapphire", name = "Sapphire Trail", product = "Wake_Sapphire", color = { 80, 160, 255 } },
		{ id = "Ember", name = "Ember Wake", product = "Wake_Ember", color = { 255, 120, 30 } },
		{ id = "Spectral", name = "Spectral Wake", product = "Wake_Spectral", color = { 150, 255, 210 } },
	},
	CannonFX = {
		{ id = "Classic", name = "Black Powder", free = true, color = { 255, 200, 120 } },
		{ id = "Inferno", name = "Inferno Shot", product = "Cannon_Inferno", color = { 255, 80, 20 } },
		{ id = "Frost", name = "Frost Shot", product = "Cannon_Frost", color = { 150, 220, 255 } },
		{ id = "Void", name = "Void Shot", product = "Cannon_Void", color = { 160, 60, 255 } },
	},

	------------------------------------------------------------ Character
	Outfit = {
		{ id = "Own", name = "Your Avatar Outfit", free = true },
		{ id = "Deckhand", name = "Deckhand", free = true, torso = { 200, 190, 160 }, arms = { 230, 190, 150 }, legs = { 80, 70, 60 } },
		{ id = "Corsair", name = "Corsair", money = 200_000, torso = { 130, 30, 30 }, arms = { 230, 190, 150 }, legs = { 40, 40, 40 } },
		{ id = "Deserter", name = "Navy Deserter", money = 800_000, torso = { 240, 240, 245 }, arms = { 240, 240, 245 }, legs = { 30, 50, 110 } },
		{ id = "Gilded", name = "Gilded Captain", product = "Outfit_Gilded", torso = { 220, 170, 50 }, arms = { 120, 20, 30 }, legs = { 30, 20, 20 } },
		{ id = "StormRider", name = "Storm Rider", product = "Outfit_StormRider", torso = { 60, 70, 120 }, arms = { 200, 200, 220 }, legs = { 30, 30, 50 } },
		{ id = "Midnight", name = "Midnight Duelist", product = "Outfit_Midnight", torso = { 25, 25, 30 }, arms = { 90, 20, 30 }, legs = { 15, 15, 20 } },
	},
	Hair = {
		{ id = "Own", name = "Your Avatar Hair", free = true },
		{ id = "Buzz", name = "Buzz Cut", free = true, color = { 40, 30, 25 } },
		{ id = "Tail", name = "Sea Tail", money = 120_000, color = { 30, 20, 15 } },
		{ id = "Spikes", name = "Wild Spikes", product = "Hair_Spikes", color = { 250, 200, 60 } },
		{ id = "Topknot", name = "Topknot", product = "Hair_Topknot", color = { 20, 20, 25 } },
		{ id = "Braids", name = "Sea Braids", product = "Hair_Braids", color = { 170, 60, 40 } },
	},
	Coat = {
		{ id = "None", name = "No Coat", free = true },
		{ id = "Duster", name = "Trail Duster", money = 1_000_000, color = { 110, 80, 50 } },
		{ id = "Greatcoat", name = "Captain's Greatcoat", product = "Coat_Greatcoat", color = { 120, 15, 25 }, trim = { 230, 190, 70 } },
		{ id = "Cape", name = "Commander's Cape", product = "Coat_Cape", color = { 245, 245, 250 }, trim = { 30, 50, 120 } },
		{ id = "Fur", name = "Fur Mantle", product = "Coat_Fur", color = { 90, 70, 55 }, trim = { 230, 225, 215 } },
	},
	WeaponSkin = {
		{ id = "Standard", name = "Standard Steel", free = true, color = { 200, 205, 215 }, trail = { 255, 255, 255 }, material = "Metal" },
		{ id = "Obsidian", name = "Obsidian", money = 2_000_000, color = { 30, 25, 35 }, trail = { 170, 80, 255 }, material = "Glass" },
		{ id = "SeaGlass", name = "Sea Glass", product = "Weapon_SeaGlass", color = { 120, 230, 210 }, trail = { 120, 255, 230 }, material = "Glass" },
		{ id = "Sunforged", name = "Sunforged", product = "Weapon_Sunforged", color = { 255, 200, 70 }, trail = { 255, 170, 50 }, material = "Foil" },
		{ id = "Bloodmoon", name = "Bloodmoon", product = "Weapon_Bloodmoon", color = { 150, 10, 20 }, trail = { 255, 40, 60 }, material = "Neon" },
	},
	Aura = {
		{ id = "None", name = "No Aura", free = true },
		{ id = "Embers", name = "Embers", product = "Aura_Embers", color = { 255, 120, 30 } },
		{ id = "Frostmist", name = "Frost Mist", product = "Aura_Frostmist", color = { 170, 230, 255 } },
		{ id = "Starlight", name = "Starlight", product = "Aura_Starlight", color = { 255, 250, 200 } },
		{ id = "Tidal", name = "Tidal Swirl", product = "Aura_Tidal", color = { 60, 150, 255 } },
	},
	Emote = {
		{ id = "Salute", name = "Salute", free = true },
		{ id = "Laugh", name = "Hearty Laugh", free = true },
		{ id = "Flex", name = "Flex", money = 300_000 },
		{ id = "Jig", name = "Sailor's Jig", product = "Emote_Jig" },
		{ id = "BladeTwirl", name = "Blade Twirl", product = "Emote_BladeTwirl" },
		{ id = "Bow", name = "Captain's Bow", product = "Emote_Bow" },
	},
}

return Cosmetics
