--!nonstrict
-- Slots for asset IDs you can upload later. Everything works without them:
--   * An animation slot left at 0 uses the built-in procedural animation.
--   * A sound slot left at "" plays nothing (a few use sounds that ship with every Roblox client).
--   * An image slot left at "" uses a code-drawn fallback.
-- To use your own asset: upload it in the Creator Hub, copy its ID and write "rbxassetid://<ID>".

local Assets = {}

-- Animation overrides: key = move id (see Moves.lua), "Light1".."Light4", "Heavy", "Block", "Dash", or "Emote_<id>".
-- Value = animation asset id number. 0 = use the procedural animation.
Assets.Animations = {
	Light1 = 0, Light2 = 0, Light3 = 0, Light4 = 0, Heavy = 0, Block = 0, Dash = 0,
	Swordsman_Z = 0, Swordsman_X = 0, Swordsman_C = 0, Swordsman_V = 0,
	Brawler_Z = 0, Brawler_X = 0, Brawler_C = 0, Brawler_V = 0,
	Gunner_Z = 0, Gunner_X = 0, Gunner_C = 0, Gunner_V = 0,
	Cinder_Z = 0, Cinder_X = 0, Cinder_C = 0, Cinder_V = 0,
	Rime_Z = 0, Rime_X = 0, Rime_C = 0, Rime_V = 0,
	Tempest_Z = 0, Tempest_X = 0, Tempest_C = 0, Tempest_V = 0,
	Umbra_Z = 0, Umbra_X = 0, Umbra_C = 0, Umbra_V = 0,
	Gravitas_Z = 0, Gravitas_X = 0, Gravitas_C = 0, Gravitas_V = 0,
	Wildheart_Z = 0, Wildheart_X = 0, Wildheart_C = 0, Wildheart_V = 0,
	Haze_Z = 0, Haze_X = 0, Haze_C = 0, Haze_V = 0,
	Coil_Z = 0, Coil_X = 0, Coil_C = 0, Coil_V = 0,
	Sovereign = 0,
}

-- Sound slots. Keys are referenced by Moves.lua (`sound = ...`) and by the client.
Assets.Sounds = {
	Swing = "rbxasset://sounds/swordslash.wav",
	Slash = "rbxasset://sounds/swordslash.wav",
	Lunge = "rbxasset://sounds/swordlunge.wav",
	Unsheath = "rbxasset://sounds/unsheath.wav",
	Punch = "",
	Shot = "",
	Explosion = "",
	Slam = "",
	Fire = "",
	Ice = "",
	Thunder = "",
	Dark = "",
	Gravity = "",
	Roar = "",
	Smoke = "",
	Spring = "",
	Skill = "",
	Hit = "",
	HeavyHit = "",
	Block = "",
	Parry = "rbxasset://sounds/electronicpingshort.wav",
	Dodge = "",
	Splash = "rbxasset://sounds/impact_water.mp3",
	Cannon = "",
	LevelUp = "",
	Coins = "",
	Sovereign = "",
	Roll = "",
	UIClick = "",
	Music_Sea = "",
	Music_Battle = "",
}

-- Image slots (decals / UI images).
Assets.Images = {
	PosterParchment = "", -- background texture for wanted posters
	GameIcon = "",
	ParticleSpark = "", -- custom particle texture; "" uses Roblox's default particle
	ParticleSmoke = "",
}

-- Optional classic clothing templates for outfits: Shirt / Pants asset ids.
Assets.Clothing = {
	Deckhand = { shirt = "", pants = "" },
	Corsair = { shirt = "", pants = "" },
	Deserter = { shirt = "", pants = "" },
	Gilded = { shirt = "", pants = "" },
	StormRider = { shirt = "", pants = "" },
	Midnight = { shirt = "", pants = "" },
}

return Assets
