# Seam study: debug films

Real fal runs from 2026-11-26, kept so that a seam can be judged by numbers as well as by eye. Each `.debug.mp4` is a film with the composer's debug panel under it; each `.debug.json` holds the same measures per frame and the verdict per seam.

| File                            | What it is                                                                                                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fox-plate-vs-extend.debug.mp4` | Left: anchors with every keyframe drawn into one fixed shot (3 segments of 3 s). Right: the same first segment, then two H3 Max Turbo extends (raw join, sound from the right). 480p.                               |
| `fox-plate.debug.json`          | The left film's measures.                                                                                                                                                                                           |
| `fox-extend.debug.json`         | The right film's measures.                                                                                                                                                                                          |
| `market-extend.debug.mp4`       | A woman crosses a night market: one H3 Max Turbo image-to-video part of 5 s, then five Turbo extends of 5 s, joined by the continuation's documented 1.625 s repeat, sound on the picture's timeline. 480p, 33.5 s. |
| `market-extend.debug.json`      | Its measures.                                                                                                                                                                                                       |

The panel shows the parts (with skipped frames and the swing of the camera's speed), then per frame: the camera's speed and the subject's speed against it (px per frame at 576 px wide), the change of the picture, its detail and the sound's level. Each seam is framed green or red for the frames around it, with its checks: the step of the half-second mean speed of the camera and of the subject, the share of the picture that motion cannot explain, a one-frame pop, a dip of the sound and a step of detail.

The thresholds are relative to what the same film does inside its parts, and they are not yet calibrated against a person's eye: in a still shot they flag changes too small to see.
