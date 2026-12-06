Electrum Final Specification Stability Audit

Evaluation Standard: Immersive prototype source code as authoritative implementation intent; foundation specifications and addenda as architectural authority.  
Documents Under Review:
* `IMMERSIVE_EXPERIENCE_VISION.md` (v3)
* `MEDIA_PHILOSOPHY_AND_HIERARCHY.md` (v3)
* `MEDIA_FOUNDATION.md` (v3)
* `PANORAMA_FOUNDATION.md` (v3)
* `HOTSPOT_FOUNDATION.md` (v3)
* `PROTOTYPE_BEHAVIOR_ADDENDUM.md` (v1)

---

1. Specification Blocking Issues

Issues that could cause differing behavior, navigation semantics, storage behavior, rendering behavior, or accessibility outcomes between independent implementation teams:

1.1 Tactile Pointer Drag Sensitivity vs. Projection Density Coupling
* Impact: Different tactile camera movement and rotation velocity.
* Analysis: The prototype (`src/components/panorama-viewer.tsx` lines 96–99) defines fixed tactile pointer drag sensitivity:
  $$\Delta \text{yaw} = -dx \times 0.25^\circ/\text{px}, \quad \Delta \text{pitch} = dy \times 0.15^\circ/\text{px}$$
  This guarantees that 4 pixels of horizontal pointer movement rotate the camera by exactly $1^\circ$ (1,440 px for a full $360^\circ$ revolution), independent of viewport size or resolution.  
  `PROTOTYPE_BEHAVIOR_ADDENDUM.md` §10 specifies only the visual projection density ($imgH = \text{viewportHeight} \times 1.35$, $imgW = imgH \times 2$, $pxPerDeg = imgW / 360$). If an engineering team derives pointer drag velocity dynamically from projection density ($1 / pxPerDeg$) rather than fixed angular drag coefficients, on a 900 px viewport ($pxPerDeg = 6.75$), drag sensitivity drops to $0.148^\circ/\text{px}$—over 40% slower and more sluggish than the prototype, varying unpredictably whenever the window resizes.

1.2 Geodetic North Calibration vs. Default Panorama Center ($pan\_x = 0.5$)
* Impact: Different compass rendering and incorrect cardinal direction display.
* Analysis: `PROTOTYPE_BEHAVIOR_ADDENDUM.md` §7 defines an 8-point compass rose readout calculated as:
  $$\text{heading} = \text{String}(\text{round}((\text{yaw} + 360) \pmod{360})).\text{padStart}(3, \text{"0"}) + \text{"°"}$$
  The prototype maps image center ($pan\_x = 0.5$) to $\text{yaw} = 0^\circ$ and displays this as `000° N`. In authentic civic equirectangular photography, the center of the camera rig rarely faces true geographic North. Neither `PANORAMA_FOUNDATION.md` §8 nor `HOTSPOT_FOUNDATION.md` defines a `north_offset_degrees` attribute or establishes whether $000^\circ$ represents true geodetic North or arbitrary image-space meridian zero. One team would build a true-north calibration pipeline, while another would hardcode image-space relative angles, resulting in conflicting azimuth headings.

---

2. Internal Specification Inconsistencies

Statements that contradict another specification, conflict with the prototype, or produce incompatible requirements:

2.1 Degradation Ladder Tier 4 Header Residue in `MEDIA_FOUNDATION.md`
* References: `MEDIA_FOUNDATION.md` §9 (lines 380–385) vs. `PANORAMA_FOUNDATION.md` §12 (lines 479–489) vs. `MEDIA_PHILOSOPHY_AND_HIERARCHY.md` §4.1.
* Conflict: In version 3, the ladder was successfully reconciled across `PANORAMA_FOUNDATION.md` and `MEDIA_PHILOSOPHY_AND_HIERARCHY.md`:
  * Tier 3: Parent / Territory 360° Panorama Inheritance
  * Tier 4: Architectural Blueprint / Historical Map / Evidence Image
  
  In `MEDIA_FOUNDATION.md` §9, Tier 3 was updated to "Inherited parent panorama," but under Tier 4, the prior version's title line was not removed when "Evidence image" was inserted:
  ```markdown
  ### Tier 4

  Inherited parent visual context

  Evidence image
  ```
  This creates an internal contradiction where Tier 4 retains the label "Inherited parent visual context" (which belongs to Tier 3) directly above "Evidence image."

---

3. Missing Behavioral Requirements

Behaviors present in the prototype and material to user experience, but missing from both Foundation specs and `PROTOTYPE_BEHAVIOR_ADDENDUM.md`:

3.1 Pointer Interaction Exclusions on Hotspot Activation
* Prototype Reference: `src/components/panorama-viewer.tsx` lines 86–91:
  ```tsx
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,a")) return;
    drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  ```
* Omission: `PANORAMA_FOUNDATION.md` §18 states that pointer interaction must support click-versus-drag discrimination, but neither it nor `PROTOTYPE_BEHAVIOR_ADDENDUM.md` specifies the DOM event exclusion rule. Without explicitly bypassing pointer capture when initiating contact on interactive child elements (`button, a`), touch events on mobile browsers register an immediate 1-pixel drag, intercepting pointer capture and canceling the hotspot click event.

3.2 Auto-Rotation Resumption Semantics (Manual Toggle Only)
* Prototype Reference: `src/components/panorama-viewer.tsx` lines 105–110:
  ```tsx
  const onDown = (e: React.PointerEvent) => {
    ...
    setAutoPaused(true);
  };
  ```
* Omission: `PANORAMA_FOUNDATION.md` §7 specifies that auto-rotation halts immediately upon user interaction. However, it does not specify whether auto-rotation resumes automatically after an idle dwell (e.g., 5 or 10 seconds of pointer inactivity) or remains stopped indefinitely until manually restarted. In the prototype, auto-rotation stays permanently paused until the user explicitly toggles the Play/Pause control in the motion cluster. Omitting this rule allows implementations to introduce unwanted idle-timer camera spins while visitors are reading captions.

---

4. Unresolved Data Model Dependencies

Requirements that cannot currently be implemented because schema attributes or entity relationships remain undefined:

4.1 Storage of Curator Orientation Vectors for Tier 3 Inherited Panoramas
* Reference: `PANORAMA_FOUNDATION.md` §12:
  "Inherited panorama views use curator-defined orientation values... The inherited perspective should be established through manually selected camera vectors that orient the visitor toward the most relevant view of the child object. Storage implementation is deferred to future data-model specifications."
* Dependency Gap: When a child Place inherits a parent Neighborhood's panorama, the initial camera vector must frame the specific child Place, not the parent's default coordinates (`pan_x_initial`, `pan_y_initial` stored on `panoramas`). `DATA_MODEL.md` currently provides no columns on `places` (e.g., `inherited_pan_x`, `inherited_pan_y`) and no junction table to store child-specific orientation overrides on parent panoramas.
* Status: This is an explicit, documented architectural deferral. Tier 3 fallback can render the parent panorama, but custom framing for the child entity is blocked until schema columns are added.

4.2 Primary Panorama Designation Mechanism
* Reference: `PANORAMA_FOUNDATION.md` §5:
  "A parent object may contain 0..N panoramas. One panorama may be designated: primary_panorama for initial display."
* Dependency Gap: In the prototype (`src/lib/oakland-fixtures.ts` and `src/routes/$citySlug.$objectType.$slug.tsx`), the primary panorama is determined by the lowest `display_order` (i.e. `panoramas[0]`). `DATA_MODEL.md` lacks a dedicated `is_primary` boolean column on the `panoramas` table and does not define a `primary_panorama_id` foreign key on civic object tables. Teams must know whether `display_order = 0` (or `min(display_order)`) is the authoritative convention or if a schema migration is required.

---

5. Foundation vs. Addendum Placement Check

Classification of all identified issues:

| Issue | Description | Proper Specification Classification |
| :--- | :--- | :--- |
| 1.1 | Tactile Drag Sensitivity Coefficients ($0.25^\circ/\text{px}$ yaw, $0.15^\circ/\text{px}$ pitch) | Behavior Addendum Issue (belongs in `PROTOTYPE_BEHAVIOR_ADDENDUM.md` §9/§10) |
| 1.2 | Compass True North Calibration (`north_offset_degrees`) vs. Image Meridian | Foundation Issue (belongs in `PANORAMA_FOUNDATION.md` §8) |
| 2.1 | Degradation Ladder Tier 4 Header Residue ("Inherited parent visual context") | Foundation Issue (cleanup in `MEDIA_FOUNDATION.md` §9) |
| 3.1 | Pointer Event Capture Bypass for Hotspots & Interactive Elements | Behavior Addendum Issue (belongs in `PROTOTYPE_BEHAVIOR_ADDENDUM.md` §6/§8) |
| 3.2 | Auto-Rotation Permanent Pause on Interaction (No Idle Auto-Resume) | Behavior Addendum Issue (belongs in `PROTOTYPE_BEHAVIOR_ADDENDUM.md` §9) |
| 4.1 | Schema Columns for Tier 3 Inherited Panorama Framing Vectors | Data Model Issue (deferred in `PANORAMA_FOUNDATION.md` §12 to Data Model) |
| 4.2 | Primary Panorama Selection Rule (`min(display_order)` vs. `is_primary` flag) | Data Model Issue (belongs in `DATA_MODEL.md` / `PANORAMA_MODEL.md`) |

---

6. Stability Determination

Ready for Implementation

The core architectural invariants and interaction bounds of Electrum are stabilized:
* Architecture is Stable: The Bifocal Dual-Register paradigm, equirectangular sphere mandate, 5-tier degradation ladder, asset storage paths (`universal-media/cities/{cityId}/...`), and polymorphic hotspot typing are aligned across all foundation documents.
* Behavior Specifications are Stable: Version 3 of the foundation models and `PROTOTYPE_BEHAVIOR_ADDENDUM.md` successfully reconciled the prior major blockers:
  1. Intra-object panorama switching is authoritatively assigned to `PanoramaThumbs` in viewer state (zero URL changes).
  2. Hotspot-to-panorama traversal is formally deferred out of MVP.
  3. Hotspot activation navigates immediately (pre-navigation camera panning is explicitly optional).
  4. Exact timings, easing curves, focus states, responsive horizon offsets ($45\%$ desktop vs. $30\%$ mobile), and culling buffers ($\pm 80\text{ px}$) are formally codified.
* Implementation May Begin: Implementation of the Media Foundation, Panorama Foundation, and Hotspot Foundation pipelines may proceed immediately, applying the following minimal adjustments during sprint setup:
  1. Record fixed pointer drag sensitivity coefficients ($0.25^\circ/\text{px}$ horizontal, $0.15^\circ/\text{px}$ vertical) and manual-only auto-rotation resumption in `PROTOTYPE_BEHAVIOR_ADDENDUM.md`.
  2. Remove the orphan "Inherited parent visual context" line from Tier 4 in `MEDIA_FOUNDATION.md` §9.
  3. Standardize `display_order = 0` as the authoritative primary panorama selector in data queries until future schema expansions address Tier 3 camera vector overrides.