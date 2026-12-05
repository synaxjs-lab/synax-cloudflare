# SYNAX Workspace — design direction and provenance

## Direction
- Character: calm, technical, personal; an uncluttered two-account messenger.
- Material: ink and graphite, quiet borders, system typography.
- Accent: restrained indigo with account-specific original emblems.
- Signature detail: matching display names, distinct 01 / 02 account badges and identity emblems.
- Motion: quick opacity and small position transitions, small press feedback; no continuous decorative canvas.

## Applied changes
New entry/identity screen, opening sequence, both sign-in screens; consistent focus indicators, readable typography and touch targets. The admin and chat surfaces retain their existing feature components with calmer shared styling, compact controls, and improved mobile layout. Admin data loading is partial-failure tolerant. The original SYNAX logo remains.

Motion: used the React API and MotionConfig / useReducedMotion from the supplied Motion source as implementation reference. The application continues to import the published `motion` dependency; the full upstream monorepo and its tests are not bundled. Motion is MIT-licensed, copyright Motion B.V. https://github.com/motiondivision/motion

Unslop: adapted the supplied design guidance (neutral ramps, spacing, typographic hierarchy, restrained accent, motion timings) by Damir Sokolovsky (@heydamir), CC BY 4.0. https://github.com/heydamir/unslop — https://creativecommons.org/licenses/by/4.0/
Changes: SYNAX-specific interface design and implementation; no upstream example images or third-party account portraits included in the new entry experience.

## Limits
No browser rendering or live two-device visual validation was possible in the build environment. This is a source-level redesign with offline tests, not a screenshot-certified design.
