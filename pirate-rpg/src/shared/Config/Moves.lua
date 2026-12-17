--!nonstrict
-- Every combat skill in the game, as data. The server executes them generically
-- (Server/Services/MoveService) and clients render them from the same data
-- (Client/Controllers/FXController). Colors are {R, G, B} 0-255 so this module stays pure.
--
-- hitbox shapes:
--   Box        {w, h, d, fwd}               box centered `fwd` studs ahead of the user
--   Sphere     {radius, fwd}
--   Self       {radius}                     area around the user
--   Projectile {speed, radius, range, count?, spread?, gravity?, explode?}
--   Line       {length, width}              instant beam along the aim direction
--   Dash       {distance, width}            the user dashes; everything on the path is hit
--   Ground     {radius, fwd, delay}         area at a target point up to `fwd` studs ahead
--   Rain       {radius, fwd, count, interval, hitRadius}  repeated small blasts around a point
--   Buff       {}                           self buff only (see `buff`)

export type Move = {
	id: string,
	name: string,
	desc: string,
	owner: string, -- style or fruit key, or "NPC"
	slot: string?, -- Z / X / C / V
	cooldown: number,
	energy: number,
	damage: number,
	scaling: string, -- "Physical" | "Fruit"
	windup: number,
	hitbox: { [string]: any },
	hits: number?,
	interval: number?,
	knockback: number?,
	launch: number?,
	stun: number?,
	selfDash: number?,
	selfLeap: number?,
	status: { [string]: any }?,
	buff: { [string]: any }?,
	breaksBlock: boolean?,
	fx: { kind: string, color: { number }, color2: { number }? },
	sound: string,
}

local Moves: { [string]: Move } = {}

local function add(id: string, m: { [string]: any })
	m.id = id
	m.hits = m.hits or 1
	m.interval = m.interval or 0
	m.windup = m.windup or 0.12
	m.sound = m.sound or "Skill"
	Moves[id] = (m :: any) :: Move
end

----------------------------------------------------------------- Swordsman
add("Swordsman_Z", {
	name = "Crescent Cleave", desc = "Fling a flying crescent of pressure from your blade.",
	owner = "Swordsman", slot = "Z", cooldown = 6, energy = 14, damage = 34, scaling = "Physical",
	windup = 0.18, hitbox = { shape = "Projectile", speed = 115, radius = 4.5, range = 70 },
	knockback = 30, stun = 0.45, fx = { kind = "Arc", color = { 150, 215, 255 }, color2 = { 255, 255, 255 } }, sound = "Slash",
})
add("Swordsman_X", {
	name = "Gale Thrust", desc = "Dash through enemies with a piercing stab.",
	owner = "Swordsman", slot = "X", cooldown = 8, energy = 18, damage = 40, scaling = "Physical",
	windup = 0.1, hitbox = { shape = "Dash", distance = 34, width = 7 },
	knockback = 40, stun = 0.4, fx = { kind = "Thrust", color = { 190, 240, 255 } }, sound = "Lunge",
})
add("Swordsman_C", {
	name = "Whirlwind Dance", desc = "Spin with your blade, cutting everything around you.",
	owner = "Swordsman", slot = "C", cooldown = 12, energy = 26, damage = 11, scaling = "Physical",
	windup = 0.1, hitbox = { shape = "Self", radius = 13 }, hits = 5, interval = 0.16,
	knockback = 18, stun = 0.25, fx = { kind = "Spin", color = { 120, 200, 255 }, color2 = { 220, 245, 255 } }, sound = "Slash",
})
add("Swordsman_V", {
	name = "Skyrend", desc = "Leap high and bring your blade down in a crushing shockwave.",
	owner = "Swordsman", slot = "V", cooldown = 20, energy = 40, damage = 110, scaling = "Physical",
	windup = 0.05, selfLeap = 72, hitbox = { shape = "Ground", radius = 16, fwd = 6, delay = 0.6 },
	launch = 40, stun = 0.8, breaksBlock = true, fx = { kind = "Skyrend", color = { 110, 170, 255 }, color2 = { 255, 255, 255 } }, sound = "Slam",
})

----------------------------------------------------------------- Brawler
add("Brawler_Z", {
	name = "Iron Hook", desc = "A rising uppercut that launches the target for an air combo.",
	owner = "Brawler", slot = "Z", cooldown = 5, energy = 12, damage = 30, scaling = "Physical",
	windup = 0.12, hitbox = { shape = "Box", w = 6, h = 7, d = 7, fwd = 4 },
	launch = 62, stun = 0.6, fx = { kind = "Uppercut", color = { 255, 190, 90 } }, sound = "Punch",
})
add("Brawler_X", {
	name = "Rising Knee", desc = "Burst forward knee-first.",
	owner = "Brawler", slot = "X", cooldown = 7, energy = 16, damage = 36, scaling = "Physical",
	windup = 0.08, hitbox = { shape = "Dash", distance = 26, width = 6 },
	knockback = 50, stun = 0.45, fx = { kind = "Knee", color = { 255, 150, 70 } }, sound = "Punch",
})
add("Brawler_C", {
	name = "Hundred Fist Rush", desc = "A blur of punches that ends with a heavy blow.",
	owner = "Brawler", slot = "C", cooldown = 11, energy = 24, damage = 5, scaling = "Physical",
	windup = 0.1, hitbox = { shape = "Box", w = 7, h = 7, d = 9, fwd = 5 }, hits = 10, interval = 0.08,
	knockback = 45, stun = 0.2, fx = { kind = "Barrage", color = { 255, 210, 120 } }, sound = "Punch",
})
add("Brawler_V", {
	name = "Earthshaker Slam", desc = "Smash the ground and throw everyone nearby into the air.",
	owner = "Brawler", slot = "V", cooldown = 19, energy = 38, damage = 100, scaling = "Physical",
	windup = 0.45, hitbox = { shape = "Self", radius = 18 },
	launch = 50, stun = 1.0, breaksBlock = true, fx = { kind = "Slam", color = { 200, 140, 80 }, color2 = { 255, 220, 150 } }, sound = "Slam",
})

----------------------------------------------------------------- Gunner
add("Gunner_Z", {
	name = "Quickdraw", desc = "A lightning-fast pistol shot.",
	owner = "Gunner", slot = "Z", cooldown = 3.5, energy = 8, damage = 26, scaling = "Physical",
	windup = 0.06, hitbox = { shape = "Projectile", speed = 260, radius = 1.6, range = 140 },
	stun = 0.25, fx = { kind = "Bullet", color = { 255, 230, 150 } }, sound = "Shot",
})
add("Gunner_X", {
	name = "Scatter Blast", desc = "A close-range spray of shot.",
	owner = "Gunner", slot = "X", cooldown = 7, energy = 16, damage = 9, scaling = "Physical",
	windup = 0.1, hitbox = { shape = "Projectile", speed = 200, radius = 2, range = 45, count = 6, spread = 22 },
	knockback = 35, stun = 0.3, fx = { kind = "Scatter", color = { 255, 200, 120 } }, sound = "Shot",
})
add("Gunner_C", {
	name = "Explosive Round", desc = "A lobbed shell that bursts on impact.",
	owner = "Gunner", slot = "C", cooldown = 11, energy = 24, damage = 48, scaling = "Physical",
	windup = 0.15, hitbox = { shape = "Projectile", speed = 120, radius = 2, range = 110, gravity = 30, explode = 12 },
	knockback = 45, stun = 0.5, fx = { kind = "Grenade", color = { 255, 140, 60 }, color2 = { 255, 230, 120 } }, sound = "Explosion",
})
add("Gunner_V", {
	name = "Deadeye Volley", desc = "Fire into the sky and rain bullets on an area.",
	owner = "Gunner", slot = "V", cooldown = 19, energy = 38, damage = 14, scaling = "Physical",
	windup = 0.3, hitbox = { shape = "Rain", radius = 18, fwd = 60, count = 12, interval = 0.07, hitRadius = 6 },
	stun = 0.15, fx = { kind = "Volley", color = { 255, 240, 170 } }, sound = "Shot",
})

----------------------------------------------------------------- Cinder Fruit (magma)
add("Cinder_Z", {
	name = "Cinder Fist", desc = "Hurl a fist of molten rock that sets targets ablaze.",
	owner = "Cinder", slot = "Z", cooldown = 7, energy = 16, damage = 40, scaling = "Fruit",
	windup = 0.15, hitbox = { shape = "Projectile", speed = 140, radius = 5, range = 90 },
	knockback = 30, status = { kind = "Burn", dps = 4, dur = 3 }, fx = { kind = "Orb", color = { 255, 90, 20 }, color2 = { 255, 200, 60 } }, sound = "Fire",
})
add("Cinder_X", {
	name = "Lava Pool", desc = "Flood the ground with lava that keeps burning.",
	owner = "Cinder", slot = "X", cooldown = 11, energy = 22, damage = 8, scaling = "Fruit",
	windup = 0.2, hitbox = { shape = "Ground", radius = 14, fwd = 30, delay = 0.2 }, hits = 6, interval = 0.5,
	status = { kind = "Burn", dps = 3, dur = 2 }, fx = { kind = "Pool", color = { 255, 80, 10 }, color2 = { 255, 170, 40 } }, sound = "Fire",
})
add("Cinder_C", {
	name = "Eruption Pillar", desc = "A column of magma bursts from the ground.",
	owner = "Cinder", slot = "C", cooldown = 14, energy = 28, damage = 60, scaling = "Fruit",
	windup = 0.2, hitbox = { shape = "Ground", radius = 9, fwd = 35, delay = 0.6 },
	launch = 70, stun = 0.7, fx = { kind = "Pillar", color = { 255, 70, 0 }, color2 = { 255, 220, 90 } }, sound = "Explosion",
})
add("Cinder_V", {
	name = "Meteor Rain", desc = "Call down a storm of molten meteors.",
	owner = "Cinder", slot = "V", cooldown = 25, energy = 45, damage = 24, scaling = "Fruit",
	windup = 0.4, hitbox = { shape = "Rain", radius = 22, fwd = 45, count = 10, interval = 0.18, hitRadius = 8 },
	knockback = 20, stun = 0.3, status = { kind = "Burn", dps = 3, dur = 2 }, fx = { kind = "Meteors", color = { 255, 80, 0 }, color2 = { 80, 30, 20 } }, sound = "Explosion",
})

----------------------------------------------------------------- Rime Fruit (frost)
add("Rime_Z", {
	name = "Ice Spear", desc = "Launch a spear of ice that chills the target.",
	owner = "Rime", slot = "Z", cooldown = 6, energy = 15, damage = 36, scaling = "Fruit",
	windup = 0.12, hitbox = { shape = "Projectile", speed = 170, radius = 3, range = 100 },
	status = { kind = "Slow", amount = 0.35, dur = 2.5 }, fx = { kind = "Shard", color = { 170, 230, 255 }, color2 = { 255, 255, 255 } }, sound = "Ice",
})
add("Rime_X", {
	name = "Frost Wave", desc = "A wave of cold that freezes enemies in place.",
	owner = "Rime", slot = "X", cooldown = 11, energy = 22, damage = 30, scaling = "Fruit",
	windup = 0.18, hitbox = { shape = "Box", w = 16, h = 8, d = 22, fwd = 11 },
	status = { kind = "Freeze", dur = 1.2 }, fx = { kind = "Wave", color = { 150, 220, 255 }, color2 = { 230, 250, 255 } }, sound = "Ice",
})
add("Rime_C", {
	name = "Frozen Domain", desc = "Turn the area around you into a field of biting frost.",
	owner = "Rime", slot = "C", cooldown = 15, energy = 28, damage = 10, scaling = "Fruit",
	windup = 0.15, hitbox = { shape = "Self", radius = 20 }, hits = 4, interval = 0.4,
	status = { kind = "Slow", amount = 0.45, dur = 2 }, fx = { kind = "Domain", color = { 180, 235, 255 } }, sound = "Ice",
})
add("Rime_V", {
	name = "Avalanche Lance", desc = "A colossal lance of ice tears across the battlefield.",
	owner = "Rime", slot = "V", cooldown = 25, energy = 44, damage = 80, scaling = "Fruit",
	windup = 0.5, hitbox = { shape = "Line", length = 70, width = 8 },
	status = { kind = "Freeze", dur = 0.9 }, knockback = 30, fx = { kind = "Spikes", color = { 160, 225, 255 }, color2 = { 255, 255, 255 } }, sound = "Ice",
})

----------------------------------------------------------------- Tempest Fruit (storm)
add("Tempest_Z", {
	name = "Thunder Bolt", desc = "An instant bolt of lightning.",
	owner = "Tempest", slot = "Z", cooldown = 5, energy = 14, damage = 34, scaling = "Fruit",
	windup = 0.1, hitbox = { shape = "Line", length = 80, width = 4 },
	stun = 0.3, fx = { kind = "Bolt", color = { 255, 245, 120 }, color2 = { 150, 200, 255 } }, sound = "Thunder",
})
add("Tempest_X", {
	name = "Storm Dash", desc = "Become lightning and flash through your enemies.",
	owner = "Tempest", slot = "X", cooldown = 9, energy = 20, damage = 38, scaling = "Fruit",
	windup = 0.05, hitbox = { shape = "Dash", distance = 45, width = 8 },
	stun = 0.35, fx = { kind = "Flash", color = { 255, 250, 150 } }, sound = "Thunder",
})
add("Tempest_C", {
	name = "Thunderclap", desc = "Discharge a burst of electricity that stuns everyone near you.",
	owner = "Tempest", slot = "C", cooldown = 15, energy = 28, damage = 46, scaling = "Fruit",
	windup = 0.3, hitbox = { shape = "Self", radius = 16 },
	stun = 1.0, knockback = 25, fx = { kind = "Clap", color = { 255, 240, 110 }, color2 = { 120, 180, 255 } }, sound = "Thunder",
})
add("Tempest_V", {
	name = "Skyfall Tempest", desc = "Bring a thunderstorm down on an area.",
	owner = "Tempest", slot = "V", cooldown = 26, energy = 45, damage = 22, scaling = "Fruit",
	windup = 0.45, hitbox = { shape = "Rain", radius = 24, fwd = 40, count = 8, interval = 0.2, hitRadius = 9 },
	stun = 0.3, fx = { kind = "Storm", color = { 255, 250, 140 }, color2 = { 70, 80, 110 } }, sound = "Thunder",
})

----------------------------------------------------------------- Umbra Fruit (shadow)
add("Umbra_Z", {
	name = "Shadow Grasp", desc = "A shadowy hand that drags the target to you.",
	owner = "Umbra", slot = "Z", cooldown = 8, energy = 16, damage = 24, scaling = "Fruit",
	windup = 0.12, hitbox = { shape = "Projectile", speed = 130, radius = 4, range = 70 },
	status = { kind = "Pull", strength = 70 }, stun = 0.5, fx = { kind = "Grasp", color = { 90, 40, 140 }, color2 = { 20, 10, 30 } }, sound = "Dark",
})
add("Umbra_X", {
	name = "Dark Spikes", desc = "Spikes of solid shadow erupt in a line.",
	owner = "Umbra", slot = "X", cooldown = 10, energy = 20, damage = 40, scaling = "Fruit",
	windup = 0.25, hitbox = { shape = "Line", length = 50, width = 7 },
	launch = 30, stun = 0.5, fx = { kind = "DarkSpikes", color = { 70, 20, 110 }, color2 = { 160, 80, 220 } }, sound = "Dark",
})
add("Umbra_C", {
	name = "Void Eclipse", desc = "Drop a sphere of darkness that blinds and wears down foes.",
	owner = "Umbra", slot = "C", cooldown = 15, energy = 28, damage = 30, scaling = "Fruit",
	windup = 0.3, hitbox = { shape = "Ground", radius = 16, fwd = 30, delay = 0.4 }, hits = 3, interval = 0.35,
	status = { kind = "Blind", dur = 2 }, fx = { kind = "Eclipse", color = { 40, 10, 60 }, color2 = { 150, 60, 200 } }, sound = "Dark",
})
add("Umbra_V", {
	name = "Abyssal Maw", desc = "Jaws of shadow close on an area and swallow everything inside.",
	owner = "Umbra", slot = "V", cooldown = 26, energy = 45, damage = 95, scaling = "Fruit",
	windup = 0.35, hitbox = { shape = "Ground", radius = 12, fwd = 25, delay = 0.7 },
	status = { kind = "Pull", strength = 50 }, stun = 1.0, breaksBlock = true, fx = { kind = "Maw", color = { 50, 10, 80 }, color2 = { 200, 90, 255 } }, sound = "Dark",
})

----------------------------------------------------------------- Gravitas Fruit (gravity)
add("Gravitas_Z", {
	name = "Crush Point", desc = "Crush a spot with gravity, pinning anyone in it.",
	owner = "Gravitas", slot = "Z", cooldown = 8, energy = 16, damage = 34, scaling = "Fruit",
	windup = 0.15, hitbox = { shape = "Ground", radius = 8, fwd = 40, delay = 0.3 },
	stun = 0.9, fx = { kind = "Crush", color = { 160, 110, 255 }, color2 = { 60, 30, 120 } }, sound = "Gravity",
})
add("Gravitas_X", {
	name = "Repulse", desc = "Push everything away from you with a wall of force.",
	owner = "Gravitas", slot = "X", cooldown = 10, energy = 20, damage = 30, scaling = "Fruit",
	windup = 0.15, hitbox = { shape = "Self", radius = 18 },
	knockback = 95, stun = 0.4, fx = { kind = "Repulse", color = { 190, 150, 255 } }, sound = "Gravity",
})
add("Gravitas_C", {
	name = "Singularity", desc = "Open a point of crushing gravity that drags enemies in.",
	owner = "Gravitas", slot = "C", cooldown = 15, energy = 28, damage = 9, scaling = "Fruit",
	windup = 0.2, hitbox = { shape = "Ground", radius = 18, fwd = 35, delay = 0.2 }, hits = 5, interval = 0.3,
	status = { kind = "Pull", strength = 35 }, fx = { kind = "Singularity", color = { 120, 70, 220 }, color2 = { 10, 0, 20 } }, sound = "Gravity",
})
add("Gravitas_V", {
	name = "Falling Star", desc = "Drag a burning star out of the sky onto your foes.",
	owner = "Gravitas", slot = "V", cooldown = 28, energy = 48, damage = 110, scaling = "Fruit",
	windup = 0.3, hitbox = { shape = "Ground", radius = 20, fwd = 50, delay = 1.2 },
	launch = 40, stun = 0.8, breaksBlock = true, fx = { kind = "Star", color = { 200, 160, 255 }, color2 = { 255, 140, 60 } }, sound = "Explosion",
})

----------------------------------------------------------------- Wildheart Fruit (beast form)
add("Wildheart_Z", {
	name = "Pounce", desc = "Spring at your prey like a hunting beast.",
	owner = "Wildheart", slot = "Z", cooldown = 6, energy = 14, damage = 34, scaling = "Fruit",
	windup = 0.08, selfLeap = 28, hitbox = { shape = "Dash", distance = 40, width = 7 },
	stun = 0.45, knockback = 25, fx = { kind = "Pounce", color = { 230, 170, 90 } }, sound = "Roar",
})
add("Wildheart_X", {
	name = "Rending Claws", desc = "A savage flurry of claw strikes that leaves wounds.",
	owner = "Wildheart", slot = "X", cooldown = 9, energy = 20, damage = 11, scaling = "Fruit",
	windup = 0.1, hitbox = { shape = "Box", w = 8, h = 7, d = 9, fwd = 5 }, hits = 4, interval = 0.12,
	status = { kind = "Burn", dps = 3, dur = 3 }, stun = 0.25, fx = { kind = "Claws", color = { 255, 80, 60 }, color2 = { 255, 220, 200 } }, sound = "Slash",
})
add("Wildheart_C", {
	name = "Primal Roar", desc = "A roar that freezes nearby enemies with fear.",
	owner = "Wildheart", slot = "C", cooldown = 16, energy = 28, damage = 18, scaling = "Fruit",
	windup = 0.25, hitbox = { shape = "Self", radius = 22 },
	stun = 1.2, fx = { kind = "Roar", color = { 255, 200, 120 } }, sound = "Roar",
})
add("Wildheart_V", {
	name = "Apex Form", desc = "Take your full beast form: bigger, tougher and stronger for a while.",
	owner = "Wildheart", slot = "V", cooldown = 45, energy = 50, damage = 40, scaling = "Fruit",
	windup = 0.6, hitbox = { shape = "Self", radius = 14 },
	knockback = 60, buff = { dur = 18, scale = 1.45, damage = 0.25, defense = 0.2 }, fx = { kind = "Transform", color = { 240, 160, 60 }, color2 = { 255, 240, 200 } }, sound = "Roar",
})

----------------------------------------------------------------- Haze Fruit (smoke)
add("Haze_Z", {
	name = "Smoke Fist", desc = "A fist of dense smoke.",
	owner = "Haze", slot = "Z", cooldown = 6, energy = 14, damage = 32, scaling = "Fruit",
	windup = 0.12, hitbox = { shape = "Projectile", speed = 120, radius = 5, range = 80 },
	knockback = 35, fx = { kind = "SmokeOrb", color = { 200, 200, 205 }, color2 = { 130, 130, 140 } }, sound = "Smoke",
})
add("Haze_X", {
	name = "Choke Cloud", desc = "A lingering cloud that slows and chokes anyone inside.",
	owner = "Haze", slot = "X", cooldown = 12, energy = 22, damage = 7, scaling = "Fruit",
	windup = 0.2, hitbox = { shape = "Ground", radius = 14, fwd = 25, delay = 0.2 }, hits = 6, interval = 0.5,
	status = { kind = "Slow", amount = 0.4, dur = 1.5 }, fx = { kind = "Cloud", color = { 170, 170, 180 } }, sound = "Smoke",
})
add("Haze_C", {
	name = "Smoke Snare", desc = "Coils of smoke that bind the target.",
	owner = "Haze", slot = "C", cooldown = 14, energy = 24, damage = 18, scaling = "Fruit",
	windup = 0.15, hitbox = { shape = "Projectile", speed = 100, radius = 6, range = 70 },
	stun = 1.4, fx = { kind = "Snare", color = { 210, 210, 215 } }, sound = "Smoke",
})
add("Haze_V", {
	name = "Haze Cyclone", desc = "Become a towering cyclone of smoke.",
	owner = "Haze", slot = "V", cooldown = 24, energy = 44, damage = 9, scaling = "Fruit",
	windup = 0.3, hitbox = { shape = "Self", radius = 18 }, hits = 8, interval = 0.2,
	launch = 14, status = { kind = "Pull", strength = 20 }, fx = { kind = "Cyclone", color = { 190, 190, 200 }, color2 = { 110, 110, 120 } }, sound = "Smoke",
})

----------------------------------------------------------------- Coil Fruit (spring body)
add("Coil_Z", {
	name = "Spring Jab", desc = "Your arm coils and snaps forward a long way.",
	owner = "Coil", slot = "Z", cooldown = 5, energy = 12, damage = 30, scaling = "Fruit",
	windup = 0.12, hitbox = { shape = "Line", length = 40, width = 5 },
	knockback = 40, stun = 0.3, fx = { kind = "Jab", color = { 120, 255, 160 } }, sound = "Spring",
})
add("Coil_X", {
	name = "Recoil Leap", desc = "Compress and launch skyward, then crash down.",
	owner = "Coil", slot = "X", cooldown = 10, energy = 20, damage = 50, scaling = "Fruit",
	windup = 0.1, selfLeap = 110, hitbox = { shape = "Ground", radius = 14, fwd = 4, delay = 0.75 },
	launch = 35, stun = 0.5, fx = { kind = "Recoil", color = { 140, 255, 170 }, color2 = { 255, 255, 255 } }, sound = "Spring",
})
add("Coil_C", {
	name = "Bounce Barrage", desc = "A storm of rebounding punches.",
	owner = "Coil", slot = "C", cooldown = 12, energy = 24, damage = 6, scaling = "Fruit",
	windup = 0.1, hitbox = { shape = "Box", w = 7, h = 7, d = 14, fwd = 8 }, hits = 8, interval = 0.09,
	knockback = 35, fx = { kind = "Bounce", color = { 110, 255, 150 } }, sound = "Spring",
})
add("Coil_V", {
	name = "Coil Cannon", desc = "Wind your whole body up and launch yourself like a cannonball.",
	owner = "Coil", slot = "V", cooldown = 24, energy = 44, damage = 85, scaling = "Fruit",
	windup = 0.5, hitbox = { shape = "Dash", distance = 70, width = 10 },
	knockback = 80, stun = 0.6, breaksBlock = true, fx = { kind = "CoilCannon", color = { 100, 255, 140 }, color2 = { 255, 255, 255 } }, sound = "Spring",
})

----------------------------------------------------------------- NPC-only moves
add("Navy_Rifle", {
	name = "Rifle Shot", desc = "Navy service rifle.",
	owner = "NPC", cooldown = 3, energy = 0, damage = 14, scaling = "Physical",
	windup = 0.4, hitbox = { shape = "Projectile", speed = 170, radius = 1.5, range = 110 },
	fx = { kind = "Bullet", color = { 255, 230, 150 } }, sound = "Shot",
})
add("Navy_Cannonade", {
	name = "Hand Cannon", desc = "Officer hand cannon.",
	owner = "NPC", cooldown = 8, energy = 0, damage = 30, scaling = "Physical",
	windup = 0.5, hitbox = { shape = "Projectile", speed = 110, radius = 2, range = 100, gravity = 25, explode = 10 },
	knockback = 40, fx = { kind = "Grenade", color = { 255, 140, 60 }, color2 = { 255, 230, 120 } }, sound = "Explosion",
})

return Moves
