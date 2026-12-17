--!nonstrict
-- Small UI kit: one look for every screen. Big touch-friendly buttons, scales on phones.

local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")
local GuiService = game:GetService("GuiService")

local UI = {}

UI.Colors = {
	Ink = Color3.fromRGB(24, 22, 30),
	Panel = Color3.fromRGB(30, 34, 46),
	Panel2 = Color3.fromRGB(42, 47, 62),
	Line = Color3.fromRGB(70, 78, 100),
	Text = Color3.fromRGB(240, 236, 225),
	Dim = Color3.fromRGB(170, 170, 180),
	Gold = Color3.fromRGB(255, 205, 90),
	Red = Color3.fromRGB(220, 70, 70),
	Green = Color3.fromRGB(90, 200, 110),
	Blue = Color3.fromRGB(90, 160, 255),
	Purple = Color3.fromRGB(170, 110, 255),
	Parchment = Color3.fromRGB(236, 214, 165),
	Robux = Color3.fromRGB(60, 200, 120),
}

UI.Font = Enum.Font.GothamMedium
UI.Bold = Enum.Font.GothamBold
UI.Title = Enum.Font.GothamBlack
UI.Fancy = Enum.Font.Fondamento

function UI.isTouch(): boolean
	return UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled
end

function UI.isGamepad(): boolean
	return UserInputService.GamepadEnabled and not UserInputService.TouchEnabled and GuiService:IsTenFootInterface()
end

-- Creates an instance with properties and children in one call.
function UI.new(class: string, props: { [string]: any }?, children: { Instance }?): any
	local inst = Instance.new(class)
	if props then
		for k, v in props do
			if k ~= "Parent" then
				(inst :: any)[k] = v
			end
		end
	end
	if children then
		for _, c in children do
			c.Parent = inst
		end
	end
	if props and props.Parent then
		inst.Parent = props.Parent
	end
	return inst
end

function UI.corner(parent: Instance, radius: number?): UICorner
	return UI.new("UICorner", { CornerRadius = UDim.new(0, radius or 10), Parent = parent })
end

function UI.stroke(parent: Instance, color: Color3?, thickness: number?): UIStroke
	return UI.new("UIStroke", { Color = color or UI.Colors.Line, Thickness = thickness or 1.5, ApplyStrokeMode = Enum.ApplyStrokeMode.Border, Parent = parent })
end

function UI.padding(parent: Instance, px: number)
	return UI.new("UIPadding", {
		PaddingTop = UDim.new(0, px),
		PaddingBottom = UDim.new(0, px),
		PaddingLeft = UDim.new(0, px),
		PaddingRight = UDim.new(0, px),
		Parent = parent,
	})
end

function UI.list(parent: Instance, padding: number?, horizontal: boolean?, align: Enum.HorizontalAlignment?): UIListLayout
	return UI.new("UIListLayout", {
		Padding = UDim.new(0, padding or 6),
		FillDirection = if horizontal then Enum.FillDirection.Horizontal else Enum.FillDirection.Vertical,
		SortOrder = Enum.SortOrder.LayoutOrder,
		HorizontalAlignment = align or Enum.HorizontalAlignment.Left,
		Parent = parent,
	})
end

function UI.label(props: { [string]: any }): TextLabel
	local defaults = {
		BackgroundTransparency = 1,
		Font = UI.Font,
		TextColor3 = UI.Colors.Text,
		TextSize = 16,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextWrapped = true,
		Size = UDim2.new(1, 0, 0, 22),
	}
	for k, v in props do
		defaults[k] = v
	end
	return UI.new("TextLabel", defaults)
end

local function press(btn: GuiButton)
	local s = btn:FindFirstChildOfClass("UIScale") or UI.new("UIScale", { Parent = btn })
	s.Scale = 0.94
	TweenService:Create(s, TweenInfo.new(0.12, Enum.EasingStyle.Back), { Scale = 1 }):Play()
end

-- A button. `onClick` runs on click/tap/gamepad A.
function UI.button(props: { [string]: any }, onClick: (() -> ())?): TextButton
	local defaults = {
		AutoButtonColor = true,
		BackgroundColor3 = UI.Colors.Panel2,
		Font = UI.Bold,
		TextColor3 = UI.Colors.Text,
		TextSize = 16,
		Size = UDim2.new(0, 140, 0, 40),
		Text = "",
	}
	for k, v in props do
		defaults[k] = v
	end
	local b = UI.new("TextButton", defaults)
	UI.corner(b, 8)
	if onClick then
		b.Activated:Connect(function()
			press(b)
			onClick()
		end)
	end
	return b
end

function UI.panel(props: { [string]: any }): Frame
	local defaults = { BackgroundColor3 = UI.Colors.Panel, BorderSizePixel = 0 }
	for k, v in props do
		defaults[k] = v
	end
	local f = UI.new("Frame", defaults)
	UI.corner(f, 12)
	return f
end

-- A horizontal bar with fill. Returns frame and a setter(fraction, text?).
function UI.bar(props: { [string]: any }, color: Color3): (Frame, (number, string?) -> ())
	local back = UI.panel({ BackgroundColor3 = Color3.fromRGB(20, 20, 26), Size = props.Size, Position = props.Position, AnchorPoint = props.AnchorPoint, Parent = props.Parent, Name = props.Name })
	UI.corner(back, 6)
	UI.stroke(back, Color3.fromRGB(0, 0, 0), 1.5)
	local fill = UI.new("Frame", { BackgroundColor3 = color, BorderSizePixel = 0, Size = UDim2.fromScale(1, 1), Parent = back })
	UI.corner(fill, 6)
	UI.new("UIGradient", { Rotation = 90, Color = ColorSequence.new(Color3.new(1, 1, 1), Color3.fromRGB(170, 170, 170)), Parent = fill })
	local text = UI.label({ Size = UDim2.fromScale(1, 1), TextXAlignment = Enum.TextXAlignment.Center, Font = UI.Bold, TextSize = 14, TextStrokeTransparency = 0.4, ZIndex = 3, Parent = back })
	local function set(f: number, t: string?)
		f = math.clamp(f, 0, 1)
		TweenService:Create(fill, TweenInfo.new(0.15), { Size = UDim2.fromScale(f, 1) }):Play()
		text.Text = t or ""
	end
	return back, set
end

function UI.screen(name: string, order: number?): ScreenGui
	local player = Players.LocalPlayer
	local gui = UI.new("ScreenGui", {
		Name = name,
		ResetOnSpawn = false,
		IgnoreGuiInset = false,
		DisplayOrder = order or 0,
		ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
	})
	gui.Parent = player:WaitForChild("PlayerGui")
	return gui
end

-- Scales a whole screen down on small phones so everything fits.
function UI.autoscale(gui: ScreenGui)
	local s = UI.new("UIScale", { Parent = gui })
	local cam = workspace.CurrentCamera
	local function update()
		local v = cam.ViewportSize
		s.Scale = math.clamp(math.min(v.X / 1100, v.Y / 640), 0.6, 1.15)
	end
	cam:GetPropertyChangedSignal("ViewportSize"):Connect(update)
	update()
	return s
end

function UI.tween(inst: Instance, t: number, props: { [string]: any }, style: Enum.EasingStyle?)
	local tw = TweenService:Create(inst, TweenInfo.new(t, style or Enum.EasingStyle.Quad, Enum.EasingDirection.Out), props)
	tw:Play()
	return tw
end

function UI.scroll(props: { [string]: any }): ScrollingFrame
	local defaults = {
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		ScrollBarThickness = 6,
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		CanvasSize = UDim2.new(),
		Size = UDim2.fromScale(1, 1),
		ScrollingDirection = Enum.ScrollingDirection.Y,
	}
	for k, v in props do
		defaults[k] = v
	end
	return UI.new("ScrollingFrame", defaults)
end

return UI
