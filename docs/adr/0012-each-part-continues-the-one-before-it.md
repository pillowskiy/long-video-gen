# ADR-0012. Each part continues the one before it

- **Status:** accepted, 2026-11-26; replaces the "anchors first" decision of ADR-0003 and the keyframe storyboard of ADR-0002. Amended 2026-11-27: a part can be remade in place; native extend returns as a continuing model.
- **Sources:** `docs/investigate.md` §8; `docs/evidence/seams/`

## Context

ADR-0003 shipped anchors first: every keyframe drawn, each segment animated from one keyframe to the next. Real clips showed what its known weakness costs.

- **A keyframe fixes position, not motion.** With keyframes drawn independently the camera changed speed at every seam; drawn into one fixed shot, the subject's pose was redrawn at every seam. A person saw a jerk each time.
- **Native extend joins well but damages the clip it makes.** It skipped a frame each second, more along the chain, did not speak the scripted line and cropped the frame.
- **Reference-to-video opened from the previous part's last frame,** seeing the previous 2 s as a motion reference and the bible as images, passed the seams, skipped nothing and spoke the line.

## Decision

- **The film's strategy is to continue.**
  - The first part opens on an opening frame drawn from the bible.
  - Every later part opens on the last frame of the part before it.
  - It sees that part's last 2 s as motion, when the model takes a motion reference and the profile asks for it.
  - It keeps identity from the bible's references.
- **The storyboard is an opening frame and beats.**
  - A beat has its action, camera, sound, length and its lines of dialogue.
  - The lines are a field of their own, so no instruction stands next to a quote in a prompt.
  - Keyframes other than the opening one are gone.
- **A part's inputs include the part before it.**
  - The last frame and the last 2 s of a clip are local steps the codec makes, keyed by the clip.
  - Parts are therefore made one after another.
  - A fix re-makes every part after it, and its quote says so.
- **A part can be remade in place (amended 2026-11-27).**
  - A segment records which take of the segment before it it continues; absent, the selected take.
  - When the next segment continues an earlier take than the selected one, the selected take ends exactly on that earlier take's last frame, the frame the next segment opens on.
  - So the segments after it keep their keys, and only the remade part is made again.
  - The person chooses, with both priced: remake a part in place, or remake it with every part after it.
- **The composer:**
  - drops a continuation's first frame, which repeats the frame it opened on;
  - lays each part's sound on its picture's timeline;
  - crops every part to the frame they share.
- **A model declares how it continues:** whether it opens on a given frame, whether it takes a motion reference, and how many seconds of its source it repeats. The composer cuts by that declaration and knows no endpoint.
- **Whether the motion reference is on by default is settled by the small test** that follows this change: it is dropped if the last frame alone passes the seams.

- **Extend returns as a continuing model (amended 2026-11-27).**
  - On two real films a person saw every seam of reference-to-video: each part is redrawn from one frame, so its light, texture, detail (+10-27 %), manner of motion and sound restart; a tune restarted at each seam. The only seams the person liked were native extend's, which goes on with the same video.
  - A profile names two video models: one opens the film on the keyframe (and remakes a part in place), one continues every later part. Existing profiles use one model for both.
  - Extend continues from the clip before alone, opens on no given frame, cannot end on one, and repeats the last 1.625 s of its source, which the composer drops by the repeat the model declares, clip by clip.
  - A part remade in place on an extend profile is made by the opening model, from the frame before it to the frame the next part opens on.
  - Its known flaws stand: about one skipped frame a second, more along a chain; scripted lines not spoken; the frame cropped. The judge measures them; the model, not fal, decides how a seam looks.

## Alternatives

- **Anchors, keyframes drawn independently.** Rejected: the camera's speed jumps at each seam.
- **Anchors with every keyframe drawn into one fixed shot.** Rejected: the pose is redrawn at each seam, and it only suits a still camera.
- **Native extend.** Rejected: it skips frames, ignores scripted lines and crops.
- **Repairing seams afterwards with interpolation or blends.** Not needed: the seams that fail are failed by the strategy, and repairs blurred or slowed the subject when tried.

## Consequences

- **A film renders part after part,** so it takes longer than parallel anchors.
- **A fix costs more the earlier its part is.** The quote shows the whole tail, so the person decides knowing it.
- **The motion reference costs about $0.26 per part at 768p,** about a third more per minute with 10 s parts, if the small test keeps it.
- **The seam after a part remade in place is pinned to a frame,** so its velocity may step: the remade part is told where to end, not how fast to arrive. The judge measures that seam like any other (ADR-0013).
- **With extend, the model decides how a seam looks.** Its skipped frames and unspoken lines are its own, flagged by the judge, not repaired.
- **A part's camera may still swing in speed inside itself.** That comes from the model, is measured and flagged (ADR-0013), and is not hidden.
