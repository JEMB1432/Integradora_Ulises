---
name: Liquid Peach Atelier
colors:
  surface: '#fff8f8'
  surface-dim: '#e1d8d9'
  surface-bright: '#fff8f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fbf1f2'
  surface-container: '#f5eced'
  surface-container-high: '#efe6e7'
  surface-container-highest: '#eae0e1'
  on-surface: '#1f1a1b'
  on-surface-variant: '#534439'
  inverse-surface: '#342f30'
  inverse-on-surface: '#f8eeef'
  outline: '#867468'
  outline-variant: '#d8c2b5'
  surface-tint: '#8e4e14'
  primary: '#8e4e14'
  on-primary: '#ffffff'
  primary-container: '#f4a261'
  on-primary-container: '#6f3800'
  inverse-primary: '#ffb780'
  secondary: '#a33d23'
  on-secondary: '#ffffff'
  secondary-container: '#ff8162'
  on-secondary-container: '#731a04'
  tertiary: '#545c83'
  on-tertiary: '#ffffff'
  tertiary-container: '#abb3de'
  on-tertiary-container: '#3c456a'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdcc4'
  primary-fixed-dim: '#ffb780'
  on-primary-fixed: '#2f1400'
  on-primary-fixed-variant: '#6f3800'
  secondary-fixed: '#ffdad2'
  secondary-fixed-dim: '#ffb4a2'
  on-secondary-fixed: '#3c0700'
  on-secondary-fixed-variant: '#83260e'
  tertiary-fixed: '#dde1ff'
  tertiary-fixed-dim: '#bcc4f1'
  on-tertiary-fixed: '#10193c'
  on-tertiary-fixed-variant: '#3c456a'
  background: '#fff8f8'
  on-background: '#1f1a1b'
  surface-variant: '#eae0e1'
typography:
  display-lg:
    fontFamily: Outfit
    fontSize: 56px
    fontWeight: '600'
    lineHeight: 64px
    letterSpacing: -0.03em
  display-lg-mobile:
    fontFamily: Outfit
    fontSize: 38px
    fontWeight: '600'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-xl:
    fontFamily: Outfit
    fontSize: 40px
    fontWeight: '500'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Outfit
    fontSize: 30px
    fontWeight: '500'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Outfit
    fontSize: 32px
    fontWeight: '500'
    lineHeight: 40px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Outfit
    fontSize: 24px
    fontWeight: '500'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Outfit
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: '0'
  body-xl:
    fontFamily: DM Sans
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
    letterSpacing: -0.005em
  body-md:
    fontFamily: DM Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: '0'
  body-sm:
    fontFamily: DM Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-lg:
    fontFamily: DM Sans
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: DM Sans
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 18px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: DM Sans
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.06em
rounded:
  sm: 0.5rem
  DEFAULT: 1rem
  md: 1.5rem
  lg: 2rem
  xl: 3rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 3rem
  margin-mobile: 1.25rem
  space-xs: 0.375rem
  space-sm: 0.75rem
  space-md: 1.25rem
  space-lg: 2rem
  space-xl: 3.5rem
---

## Brand & Style

This design system blends **Minimalist Liquid Glass** with contemporary Latin American youth culture and high-end ready-to-wear aesthetics. The interface is tailored for dynamic, design-conscious youth seeking elevated streetwear, resort silhouettes, and artisanal textile re-interpretations.

### Visual Identity & Movements
- **Liquid Glassmorphism:** Ultra-refined, frosted translucent substrates (`backdrop-filter: blur(24px)`) that float weightlessly above atmospheric backdrops.
- **Prismatic Edge Reflection:** Sub-pixel borders with subtle specular gradient highlights mimic hand-polished optical crystal and refracted light.
- **Organic Warmth:** The energy reflects sun-drenched coastal tones, architectural terracotta, and tropical dusk, balanced by high-contrast typographic anchors.
- **Emotional Resonance:** Tactile yet airy, sensual, effortless, and premium.

## Colors

The palette balances ethereal liquid transparencies against authoritative, deep-toned editorial typography.

### Palette Architecture
- **Primary (`#F4A261` - Durazno Etéreo):** Warm peach used for focal accents, primary active states, subtle glass highlights, and vibrant micro-interactions.
- **Secondary (`#E76F51` - Terracota Solar):** Earthy sun-baked tone reserved for seasonal callouts, badges, dynamic promotional treatments, and high-energy interactive triggers.
- **Tertiary (`#B8C0EC` - Cielo Lavanda):** Cool, prismatic accent tinting background ambient blurs, selected tags, and optical refraction overlays.
- **Neutral Dark (`#191516` - Obsidiana Cálida):** Deep high-contrast tone for headlines, body copy, and solid contrast surfaces.

### Translucent Surface Hierarchy
- **Canvas Base:** Soft off-white canvas (`#FAF7F5`) layered with ambient, slowly drifting circular mesh gradients in primary, secondary, and tertiary hues.
- **Surface Glass Ultra-Light:** `rgba(255, 255, 255, 0.65)` with `backdrop-filter: blur(28px) saturate(180%)`.
- **Surface Glass Elevated:** `rgba(255, 255, 255, 0.82)` with `backdrop-filter: blur(40px)`.
- **Prismatic Border:** Linear gradient `linear-gradient(135deg, rgba(255, 255, 255, 0.85) 0%, rgba(244, 162, 97, 0.25) 50%, rgba(255, 255, 255, 0.3) 100%)`.

## Typography

Typography establishes an editorial mood, setting structural geometric titles (`Outfit`) against legible, human-crafted body copy (`DM Sans`).

- **Outfit (Display & Titles):** Clean geometric letterforms deliver high-fashion attitude without losing youthful energy. Tighter tracking on larger scales keeps headlines punchy and editorial.
- **DM Sans (Body & Microcopy):** Low-contrast sans-serif geometry provides clarity across translucent, luminous, glass backgrounds.
- **Hierarchy:** High contrast in weight and scale prevents the frosted glass styling from overpowering text readability.

## Layout & Spacing

The layout is built on a spacious, breathable grid designed to showcase imagery and translucent layers without clutter.

### Spatial Grid System
- **Desktop (12-column fluid):** Max width 1440px, centered container, `3rem` margins, `1.5rem` gutters. Accommodates editorial asymmetry, alternating lookbook mosaics, and generous product viewports.
- **Tablet (8-column fluid):** `2rem` margins, `1.25rem` gutters.
- **Mobile (4-column fluid):** `1.25rem` margins, `1rem` gutters. Horizontal edge-to-edge product carousels with intentional snap points.

### Spacing Rhythm
- Negative space around glass panels must equal at least `space-lg` (`2rem`) to preserve the feeling of floating layers.
- Internal component padding uses `space-md` (`1.25rem`) to `space-lg` (`2rem`) to keep frosted backgrounds visible around nested content.

## Elevation & Depth

Visual depth is achieved through liquid optical refraction, frosted light diffusion, and subtle specular highlights rather than heavy drop shadows.

### Atmospheric Glass Layers
1. **Backdrop Ambient Field:** Soft, saturated radial gradient blobs (`#F4A261`, `#B8C0EC`, `#E76F51` at 18–35% opacity) blurred by `120px` move gently behind fixed layers.
2. **Layer 01 (Base Cards & Shells):**
   - Fill: `rgba(255, 255, 255, 0.65)`
   - Backdrop Filter: `blur(24px) saturate(160%)`
   - Shadow: `0 8px 32px -4px rgba(220, 140, 110, 0.08), 0 2px 8px rgba(0, 0, 0, 0.03)`
   - Edge: `1px solid rgba(255, 255, 255, 0.7)` with an inner bevel highlight `inset 0 1px 1px 0 rgba(255, 255, 255, 0.8)`
3. **Layer 02 (Floating Navigation, Modals & Cart Drawer):**
   - Fill: `rgba(255, 255, 255, 0.82)`
   - Backdrop Filter: `blur(40px) saturate(190%)`
   - Shadow: `0 20px 48px -8px rgba(25, 21, 22, 0.07), 0 4px 16px -2px rgba(244, 162, 97, 0.12)`
   - Edge: `1px solid rgba(255, 255, 255, 0.95)` with dual inner specular rims
4. **Specular Edge Treatment:** All liquid glass containers use a 1px border gradient transitioning from white at the top-left to translucent warm peach at the bottom-right, simulating direct sunlight through curved glass.

## Shapes

The interface embraces pill contours and fluid radii, complementing the liquid glass aesthetic.

- **Pill Primitives (`roundedness: 3`):** Buttons, chips, navigation docks, and form elements default to fully rounded pill contours (`9999px` / `1rem` - `3rem`).
- **Surface Containers (`rounded-lg` & `rounded-xl`):** Product lookbook cards, checkout drawers, and floating panels use generous curvature (`2rem` to `3rem`) to evoke smooth sea-glass pebble forms.
- **Micro-Elements:** Checkboxes, sliders, and image thumbnails feature softer, matching liquid radii (`1rem`).

## Components

### Buttons
- **Primary Liquid Button:** Pill-shaped (`roundedness: 3`), vibrant `#F4A261` background with an internal linear highlight `linear-gradient(180deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0) 100%)`. High-contrast dark text (`#191516`). Hover triggers a luminous peach glow: `0 8px 24px rgba(244, 162, 97, 0.4)`.
- **Glass Floating Button:** `rgba(255, 255, 255, 0.7)` fill, `backdrop-filter: blur(20px)`, border `1px solid rgba(255, 255, 255, 0.8)`. Text in `#191516`.

### Product Cards
- Translucent canvas with a top-down prismatic border.
- Floating product imagery on a neutral backdrop with interactive zoom and a frosted glass quick-add pill dock positioned along the bottom edge.
- Subtle price and title typography with high-contrast text and a peach badge for collection tags.

### Filter Chips & Tags
- Semi-transparent pill shapes (`rgba(255, 255, 255, 0.5)`).
- Active state transitions to `#191516` text over a soft, warm peach gradient with a crisp 1px pure white border.

### Input Fields
- Pill-shaped input fields with frosted backgrounds (`rgba(255, 255, 255, 0.6)`), 1px translucent borders, and subtle peach focus rings (`box-shadow: 0 0 0 3px rgba(244, 162, 97, 0.25)`).
- Floating, compact uppercase labels in `DM Sans` (`label-sm`).

### Checkboxes & Radios
- Radios are circular rings with a floating solid peach bead indicator.
- Checkboxes feature rounded corners (`0.5rem`) with semi-transparent glass fills that turn solid `#F4A261` when checked.

### Floating Cart Drawer & Sticky Navigation
- A floating island navigation dock at the screen edge, styled in ultra-frosted glass (`blur(40px)`).
- Slide-over checkout drawer using a frosted glass sheet with soft specular edge borders and blurred cart preview thumbnails.