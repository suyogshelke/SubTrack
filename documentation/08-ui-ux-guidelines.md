# 08 — UI/UX Design System & Visual Guidelines

## 1. Visual Direction & Proportion Rule

Inspired by the cinematic motion, layered spatial depth, and crisp visual hierarchy of modern fintech & health-analytics interfaces (Nixtio reference), SubTrack balances beauty with instant financial legibility:
- **70% Clean Fintech Dashboard:** High-contrast legible tables, structured grids, unambiguous numeric hierarchy.
- **20% Glassmorphism:** Frosted translucent cards, subtle inner hairlines, controlled `backdrop-filter: blur(24px)`, ambient soft light blooms.
- **10% 3D Visual Storytelling:** Strategic WebGL / Three.js Subscription Orb on the landing page, floating service cards, and subtle depth tilt on hero KPI cards — never behind dense tables or charts.

---

## 2. Design Tokens (CSS Custom Properties)

### Dark-First Palette (Default)
| Token | Value | Usage |
| --- | --- | --- |
| `--bg-primary` | `#090B14` | Root canvas |
| `--bg-secondary` | `#111526` | Elevated panels, sidebar, drawers |
| `--glass-surface` | `rgba(255, 255, 255, 0.055)` | Frosted glass cards |
| `--glass-border` | `rgba(255, 255, 255, 0.09)` | Hairline borders |
| `--accent-primary` | `#9B8CFF` | Primary actions, active indicators, user-customizable |
| `--accent-secondary` | `#55D6BE` | Positive trends, secondary charts, savings |
| `--accent-highlight` | `#B7A5FF` | Focus rings, radial aura highlights |
| `--color-success` | `#39D98A` | Active status, healthy score, savings |
| `--color-warning` | `#FFB86B` | Expiring trials, price hike warnings, pending approvals |
| `--color-danger` | `#FF6B81` | Unused waste alerts, overdue/cancelled states |
| `--text-primary` | `#F5F5FA` | Primary headings & figures |
| `--text-secondary` | `#9298AB` | Labels, metadata, axis ticks |

### Warm Light Mode Tokens
| Token | Value | Usage |
| --- | --- | --- |
| `--bg-primary` | `#F6F5F1` | Warm alabaster canvas (reduces harsh white glare) |
| `--bg-secondary` | `#FFFFFF` | Elevated cards & navigation |
| `--glass-surface` | `rgba(255, 255, 255, 0.78)` | Frosted light cards |
| `--glass-border` | `rgba(17, 21, 38, 0.08)` | Subtle hairline borders |
| `--text-primary` | `#121629` | Primary headings & figures |
| `--text-secondary` | `#5A6178` | Secondary labels |

### Customizable User Accents
Users can switch accent presets (`Electric Lavender #9B8CFF`, `Emerald Mint #39D98A`, `Cyan Pulse #38BDF8`, `Amber Gold #FFB86B`, `Rose Coral #FF6B81`) or pick a custom hex value, updating `--accent-primary` and `--accent-glow` live.

---

## 3. Typography System

| Font | Role | Weights |
| --- | --- | --- |
| **Space Grotesk** | Display headings, brand wordmark, hero titles | `500`, `600`, `700` |
| **Manrope** | Primary UI copy, navigation, card labels | `400`, `500`, `600`, `700` |
| **Inter** | Dense tables, license grids, audit logs | `400`, `500`, `600` |
| **JetBrains Mono** | Monetary amounts (`₹1,49,900`), tabular figures (`tabular-nums`), IDs, FX tags | `400`, `500`, `600` |

---

## 4. Glass Card & Component Recipe

```css
.glass-card {
  background: var(--glass-surface);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--glass-border);
  border-radius: 22px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
}
```

---

## 5. Motion & 3D Specifications

| Surface | Motion Spec | Reduced-Motion Behavior |
| --- | --- | --- |
| **3D Subscription Orb (Landing)** | Three.js / R3F icosahedral core + 3 tilted glowing orbital torus rings + pointer-reactive subtle parallax | Renders crisp animated/static layered SVG orbital ring illustration |
| **Dashboard KPI Numbers** | Smooth 550ms ease-out count-up via `requestAnimationFrame` | Immediate value snap |
| **KPI Glass Cards** | Staggered entrance (`40ms` step) + restrained max `3deg` 3D tilt | Static fade, zero tilt |
| **Modals & Drawers** | Scale `0.96 → 1` + blur backdrop fade (`180ms`) | Instant opacity transition |
| **Charts** | Smooth animated SVG curve/bar draw (`600ms`) | Immediate render |

Users also have explicit **Interface Density** (`Compact`, `Comfortable`, `Spacious`) and **Animation Intensity** (`Full`, `Reduced`, `Minimal`) controls in Settings, automatically defaulting down if `prefers-reduced-motion: reduce` is active.

