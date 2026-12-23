# RESIDENT-103 Design System V1.0

## 1. Design Direction

- Cinematic psychological horror
- Realistic apartment environment
- Dark and desaturated color palette
- Minimal and immersive game interface
- Based on approved V0.7 design direction

## 2. Color Palette

| Token | Value |
| --- | --- |
| Background | #101211 |
| Surface | #191b19 |
| Environment | #64695a |
| Accent | #c4ae7d |
| Danger | #b87e73 |
| Text | #e6e0d4 |
| Muted Text | #b0b1a6 |
| Border | #373a35 |

## 3. Typography

- Display: Noto Serif KR / Batang
- Body: Noto Sans KR / Malgun Gothic
- HUD: Inter / Arial
- Minimum supporting text: 13px
- Font assets are not bundled yet.

## 4. Components

| Component | Responsibility |
| --- | --- |
| GameButton | Buttons, variants and loading states |
| GameInput | Accessible input and validation |
| GamePanel | Common content panel |
| GameModal | Native dialog and confirmation |
| GameTooltip | Contextual help |
| GameLoader | Loading feedback |

## 5. Animation

- Fast interaction: 150ms
- Panel transition: 300ms
- Scene transition: 650ms
- Cinematic transition: 1200ms
- Respect prefers-reduced-motion

## 6. Accessibility

- Visible keyboard focus
- Input labels and error descriptions
- Disabled interaction states
- Native modal dialog
- Keyboard-accessible tooltips
- Reduced-motion support

## 7. Development Preview

URL: /dev/ui

The preview route is enabled only in development.

## 8. Remaining Work

- Font asset integration
- Game HUD and cinematic layout
- Scene background transitions
- Horror effects and accessibility settings
- Visual verification against the original V0.7 reference
