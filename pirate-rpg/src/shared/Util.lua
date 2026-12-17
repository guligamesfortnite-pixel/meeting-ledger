--!strict
-- Small helpers shared by server and client.

local Util = {}

function Util.rgb(c: { number }?, fallback: Color3?): Color3
	if not c then
		return fallback or Color3.new(1, 1, 1)
	end
	return Color3.fromRGB(c[1], c[2], c[3])
end

-- {x, z} offset from an island center -> world Vector3 at height y
function Util.at(center: { number }, offset: { number }?, y: number): Vector3
	local ox = offset and offset[1] or 0
	local oz = offset and offset[2] or 0
	return Vector3.new(center[1] + ox, y, center[2] + oz)
end

function Util.flat(v: Vector3): Vector3
	local f = Vector3.new(v.X, 0, v.Z)
	if f.Magnitude < 1e-4 then
		return Vector3.new(0, 0, -1)
	end
	return f.Unit
end

function Util.isFiniteVector(v: any): boolean
	if typeof(v) ~= "Vector3" then
		return false
	end
	local vec = v :: Vector3
	for _, n in { vec.X, vec.Y, vec.Z } do
		if n ~= n or n == math.huge or n == -math.huge then
			return false
		end
	end
	return true
end

function Util.part(props: { [string]: any }): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in props do
		if k ~= "Parent" then
			(p :: any)[k] = v
		end
	end
	if props.Parent then
		p.Parent = props.Parent
	end
	return p
end

function Util.weld(a: BasePart, b: BasePart): WeldConstraint
	local w = Instance.new("WeldConstraint")
	w.Part0 = a
	w.Part1 = b
	w.Parent = b
	return w
end

-- The humanoid root part of a character model, or nil.
function Util.root(model: Instance?): BasePart?
	if not model then
		return nil
	end
	local r = model:FindFirstChild("HumanoidRootPart")
	if r and r:IsA("BasePart") then
		return r
	end
	return nil
end

function Util.humanoid(model: Instance?): Humanoid?
	if not model then
		return nil
	end
	return model:FindFirstChildOfClass("Humanoid")
end

function Util.alive(model: Instance?): boolean
	local h = Util.humanoid(model)
	return h ~= nil and h.Health > 0 and Util.root(model) ~= nil
end

function Util.shuffle<T>(list: { T }, rng: Random): { T }
	for i = #list, 2, -1 do
		local j = rng:NextInteger(1, i)
		list[i], list[j] = list[j], list[i]
	end
	return list
end

return Util
