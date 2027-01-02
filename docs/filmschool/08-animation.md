# Animation and Performance

Animation is not movement. Animation is the *illusion* of movement that carries weight, intent and thought. A CGI rig gives you every joint for free; what it does not give you is timing, weight or believability. This chapter is the working vocabulary: the twelve principles as a 3D animator uses them, the mechanics of timing and spacing, the acting layer, locomotion cycles, dialogue, and the practical bridge between hand-keyed poses, procedural motion and physics.

Read it as a checklist you can run against any shot in the editor before you render it.
## 1. The twelve principles, translated for a CGI animator

Thomas and Johnston's twelve principles were distilled from Disney's 1930s feature work and published in *The Illusion of Life* (1981). They were written for drawings; every one of them maps directly onto transform curves, bone rotations and blend weights.

1. **Squash and stretch** — the deformation that says "flesh, not plastic". In CG you do not redraw the shape, you scale it: a small non-uniform scale on the spine and limbs at impact, compressing along the line of motion and widening across it. Keep volume constant — if a body stretches vertically it must narrow horizontally, or it reads as rubber.
2. **Anticipation** — the wind-up before the action. A jump needs a crouch, a punch needs a pull-back, a head turn needs the eyes to go first. In CG this is usually 2–6 frames of counter-motion in the opposite direction of the coming move. Without it the audience is not ready and the action reads as a glitch.
3. **Staging** — present the idea so it is unmistakable. In a 3D scene: where the character sits in frame, silhouette against the background, lighting, camera angle, and what is *not* moving. One idea per shot; if the background is busy, move the camera or kill the light.
4. **Straight ahead vs pose to pose** — straight ahead means posing frame after frame and letting the performance discover itself (great for fire, cloth, secondary motion, chaos). Pose to pose means placing the extreme poses first, then the breakdowns, then the in-betweens (great for anything that must read clearly and be timed). CGI practice is hybrid: block the extremes pose-to-pose, then go straight ahead on the overlap.
5. **Follow through and overlapping action** — nothing stops at once. When the torso stops, the arms, head, hair and coat keep going, catch up and settle. "Overlap" is the same idea when the character changes direction: the body leads, the loose parts arrive a few frames later. In CG this is free to author badly (add rotation on the child bone, offset by 1–4 frames) and expensive to author well (it must be driven by the same momentum, not by random noise).
6. **Slow in / slow out** — easing. Real objects accelerate and decelerate; the number of frames between poses near an extreme is larger than in the middle. In CG this is the interpolation curve: Bézier handles for smooth, Linear for constant speed, Constant/hold for a step.
7. **Arcs** — almost nothing organic travels in a straight line. Hands, feet, head turns and eye moves all swing on arcs because they rotate around a joint. In CG, arcs break when a limb is keyed at two positions and interpolated linearly across a joint — the hand cuts a straight chord. Add a breakdown at the middle of the arc, or check the motion path.
8. **Secondary action** — the supporting action that enriches the main one: arm swing during a walk, a head tilt under dialogue, a tail flick. It must support, never compete. If the secondary action is bigger or clearer than the primary, the shot is about the wrong thing.
9. **Timing** — how long each action takes, and where the accents land. Fewer frames between poses makes the action faster; more frames makes it slower. Timing is the single strongest lever on meaning: the same pose at 4 frames is a punch, at 24 frames it is a reach.
10. **Exaggeration** — a caricature of the action, not a distortion of it. Motion traced from live-action footage looks stiff; a character must move slightly more broadly than life to read as natural. Push the pose past what the reference does, then pull back 10–20%.
11. **Solid drawing** — in 3D this becomes construction: believable volume, weight, balance, and a readable line of action through the body. Avoid "twins" — perfectly symmetrical left and right limbs and a mirrored face read as dead. Break symmetry in pose, in timing and in overlap.
12. **Appeal** — charisma. Every character needs it, hero or villain: clear silhouette, readable shape, and a performance the audience wants to watch. Appeal is a property of the *animation* as much as the model.
## 2. Timing and spacing

Two different things, constantly confused:

- **Timing** is *when* things happen — the length of an action, the beat where the foot hits.
- **Spacing** is *how far apart* the poses are — the rhythm of the movement between those beats.

Take a ball crossing the screen in one second (24 frames). Space it evenly and it drifts. Keep the same 24 frames but ease out of the start and ease into the end and the same timing produces a completely different, weighted move. Timing decides *what* happens and *when*; spacing decides *how it feels*.

Practical vocabulary:

- **Frame rate.** Film and most animation is authored at 24 fps; 25 for PAL, 30 for NTSC-style video. 1 second = 24 frames, half a second = 12, a third of a second = 8.
- **On ones / on twos.** "On ones" means a new image every frame. "On twos" means each image is held for two frames — 12 drawings per second. On threes is 8 per second. Animation often mixes them: a fast action on ones, a subtle hold on twos.
- **Extremes, breakdowns, in-betweens.** Extremes are the key poses; the breakdown (or "passing position") is the important middle pose that defines the arc and the weight; in-betweens fill the rest. In CG, the "in-betweens" are the interpolated frames the software generates — which is why a curve that looks mathematically smooth can still be dead.
- **Spacing chart.** Traditional animators drew a chart on the key drawing showing where each in-between falls: clustered near an extreme for ease, wide in the middle for speed. In CG the equivalent is the shape of the F-curve between two keys. Read the graph editor the way a 2D animator reads a chart.
- **Holds.** A hold is a pose that stays. In 2D a held drawing can be beautiful; in CG a *dead* hold freezes the character and kills the illusion instantly. Use a **moving hold**: overshoot the pose slightly, settle back, and keep breathing, eye darts and small weight shifts alive. Aim for "mostly still, but alive", never "stopped".
- **Exposure sheet (X-sheet).** A vertical frame-by-frame sheet where each line is a frame and columns hold action, dialogue and camera notes. Worth keeping the discipline: plan the timing on paper, then key it.

**Curve vocabulary you will actually use** (Blender names; the concepts are universal):

| Mode | What it does | Use it for |
| --- | --- | --- |
| Constant / hold | value stays, then snaps at the next key | blocking, stepped preview, comedic snap |
| Linear | constant speed, no ease | mechanical motion, projectile, ping-pong loops |
| Bézier | smooth value and speed, shaped by handles | almost all character motion |
| Ease In / Ease Out / Ease In-Out | accelerate, decelerate, both | the slow in / slow out principle |
| Back / Bounce / Elastic | overshoot, decay, oscillation | fake-physics settle, comedic recoil |

Constant interpolation is the "blocking" mode — it produces the stair-step that lets you judge poses and timing before any smoothing exists.
## 3. The acting principles

A rig has no intention. Acting is where intention is added.

- **Eyes lead.** Audiences read the eyes first. Eye direction says what the character is thinking about; a quick eye dart says a thought just arrived; a held stare says the opposite. Blinks are not random — they punctuate a change of thought or accompany a head turn. Give the eyes a beat of their own before the head follows.
- **Weight.** Every pose should say where the mass is. A character carrying something heavy spreads the feet, bends the knees, leans back to counterbalance and takes short shuffling steps. Carrying nothing keeps the body vertical and the stride normal. Weight is shown in the *pose*, not only in the timing.
- **Breath.** Breathing is the cheapest proof of life. A small chest rise and fall keeps a held pose inhabited and makes hair, cloth and shoulders plausible. Characters also inhale before a line and exhale after it.
- **Gesture.** Gesture comes from thought and feeling, not from the words. A thinking character looks away, pauses, shifts weight; an emotional one acts from the chest and gut. Status shows in posture: high-status characters move less, hold eye contact and take space; low-status ones fidget and make themselves small.
- **Subtext.** The gap between what a character says and what they mean. Decide the subtext, then animate the thought rather than the dialogue — "I'm fine" can be contentment, fury or heartbreak, and the body should show the truth, often in contrast to the line. Write the dialogue on paper, write what the character is *thinking* underneath in another colour, and animate to that.
- **One idea, few poses.** Choose two or three main poses that carry the emotional state, then vary their intensity and layer secondary gesture on top. A new pose for every stressed syllable is noise. Thought drives action; dialogue does not.
- **Objectives, not moods.** A character should always be *doing* something to get something, against an obstacle. "I am sad" is a feeling, not a performance — ask what the character is doing about it.
## 4. Weight and physics in motion

- **Mass shows in acceleration.** A feather drifts, a bowling ball drops almost instantly. Same distance, completely different spacing. Decide the material, then set the curve.
- **A bouncing ball is the whole syllabus.** The impacts give the timing; the spacing widens as the ball falls and compresses at the top of each arc; the squash happens only on contact frames. A ball that is evenly spaced and never deforms is a diagram of a ball, not a ball.
- **Momentum carries through.** When a heavy thing stops, the parts attached to it keep going. A thrown object overshoots and returns; a struck character's head arrives after the torso.
- **Gravity is monotonic.** Free-falling objects accelerate the whole way down and never ease into the floor. Ease belongs to the launch and the landing, not the drop.
- **Impacts are one or two frames.** Contact is short, sharp and followed by a settle. Stretching the impact over many frames turns a hit into a push.
- **Follow-through is physics, not decoration.** Loose parts (hair, cloth, tails, antennae) lag the parent's motion. Two frames of lag reads as weight; fifteen reads as underwater.
## 5. Cycles: walk, run, fly
### Walk

A normal walk is four poses per step, mirrored for the other half:

1. **Contact** — both feet on the ground, one forward one back, arms opposite to legs.
2. **Down** — the bent supporting leg takes the weight; pelvis and head are at their lowest. This is where we *feel* the weight.
3. **Passing** — the legs pass each other; the straight leg lifts the pelvis, so the body is higher.
4. **Up** — push-off; the body reaches its highest point before the next contact.

Then the same four again with the other leg. Weight reads because of the up-and-down: down just after contact, up just after passing. Flip it — low at passing, high at contact — and you get a bouncy, cartoony walk. The middle position is the whole game.
### Run

Same family of poses, different physics: **contact → down → push → peak**, with a flight phase. In a run the character is airborne longer than in a walk, the down pose is the lowest and most squashed, and the peak is the highest, fully in the air with the knees still held from the push. A real runner lands on the ball of the foot with the foot under the body; an exaggerated run reaches the foot far forward and lands on the heel. Contrast a straight leg at contact with a bent leg at down to sell the weight shift.
### Fly

- Two extremes — wings up, wings down — plus in-betweens, and the body bobs: as the wings push down the body rises.
- The wing does **not** flap symmetrically. Measured on an eagle owl, the down-stroke took roughly 9 frames and the up-stroke roughly 5 — the down-stroke is slower because the wing is loaded with air, and on the up-stroke the wing folds to reduce surface area. Animating "down fast, up slow" is the common mistake.
- On the down-stroke the wing pushes slightly *forward* to generate lift; the slower the flight, the more forward. Wings rotate down into a glide, not up.
- Spacing: widest in the middle of each stroke, clustered at the top and bottom. There is often a small pause at the top of the down-stroke while the wing straightens.
- Every part should trace a clean arc — wrist, wingtip, feet — and the cycle should be checked from the front, the side and from above. A clean cycle has no spikes in its curves, which is what lets you speed it up or slow it down without breaking.
## 6. Camera and character timing

The camera is a performer, not a witness.

- **Let the camera lag.** A camera that is perfectly locked to the character feels robotic. Delaying the follow by a few frames, and letting it settle after the action, reads as a real operator. Overlapping the camera against the action also makes the action feel faster.
- **Shake belongs to impact.** A shake is the camera reacting to a force: subtle when something passes close to the lens, strong when a body hits the ground. Start the shake just before the closest point, peak at it, then decay.
- **Match the axis of the shake to the axis of the force.** A character running left-to-right into a wall shakes the frame side to side; a character falling and hitting the ground shakes it up and down.
- **A shake is a decaying overshoot**, not noise: the camera passes the rest position, returns, passes it again less far, and settles. A few frames per swing.
- **Handheld = small splined drift** on the camera every 8–12 frames, never random per-frame jitter.
- **Camera anticipation and follow-through** are real: a tilt can wind up before a fall, and a pan can settle after the subject has stopped.
- **Cut on the action, not after it.** The eye follows motion across a cut; cutting after everything has stopped kills the momentum.
## 7. Lip-sync and dialogue

- **Break the line into sounds, not letters.** Spelling misleads: "phone" starts with an F, "knee" has no K. Write the line phonetically and mark only the sounds that visibly move the mouth.
- **A handful of shapes is enough.** The classic Preston Blair set is roughly eight to nine mouth positions: closed (M, B, P), teeth-on-lip (F, V), open-teeth (most consonants, EE), open (EH, AE), wide (AA), round (AO, ER), pucker (OO, OW, W), L (tongue up), plus a neutral rest shape for silence. Six of them cover most dialogue.,
- **Hold each shape at least two frames.** A mouth that changes every frame chatters. On fast speech, drop consonants and keep the vowels and the closed lips.
- **Open fast, close slowly.** Vowels get an accent pose (mouth widest) and a cushion pose (jaw closing) — the shape relaxes through the sound rather than snapping shut.
- **Lead the sound by a frame or two.** Mouth shapes placed slightly early read as tight sync; placed late they read as a badly dubbed film.
- **Reach closed shapes before the sound.** For M, B, P the lips meet *before* the consonant, which is often made as the pose breaks.
- **Don't over-key.** Pick the important sounds and hit their shape clearly; the rest can be interpolated. And the mouth is the last layer — body, breath and eyes are doing the acting.
- **Tweening matters.** Default interpolation between mouth shapes is rarely good enough; ease in and out of the shapes, and hold the rest shape through pauses.
## 8. Procedural animation vs keyframes

- **Keyframes** give the artist total control over any moment of a clip. The cost is that every clip must be authored, and authored clips do not know about the environment — they will clip through a wall and keep walking.
- **Procedural animation** generates the motion from rules: sine waves, springs, phase counters, IK targets, distance fields. It is excellent for **secondary motion** (ears, antennae, cloth trailing a parent), **in-betweening**, and **group behaviour** (crowds, flocks). It is a poor fit for full-body locomotion, because every joint needs hand-written constraints and the degrees of freedom multiply.
- **Hybrid is the practical answer**: key-pose the important extremes, let procedural layers supply the wobble. A common locomotion recipe is: advance a phase variable with speed, drive the hips with `sin(phase)` for the up-and-down, drive hip roll at half the frequency for the left-right cadence, and let IK place the feet.
- **Procedural motion is free to be parameterised.** One function with speed and amplitude arguments covers idle, walk and run — at the cost of the specificity a hand-keyed clip has.
- **Springs and dampers** give overshoot for free: the value overshoots the key and settles, which is the "moving hold" and follow-through principle executed by a formula. Tune damping so it does not wobble forever.
- **The failure mode** of procedural motion is sameness: every step identical, no anticipation, no thought. Break it with variation — asymmetric amplitude, an occasional blink or look, a slight change of phase length per cycle.
## 9. Ragdoll and physics-driven motion

- **A ragdoll is a rigid-body skeleton with joint constraints and motors.** It reacts to the world properly but collapses into a heap when nothing drives it.
- **Active ragdoll** = ragdoll + a target pose. Every physics step, forces or torques are applied to each body to pull it toward the keyframed pose, while collisions still push it away. The result keeps the animation's intent and the world's reactions.
- **The standard control is a blend weight.** In Unreal's physics-driven animation, a "physics blend weight" of 1.0 means the bone is fully simulated and 0.0 means it is back on its keyframes; you animate that weight up to 1.0 for a hit and back to 0.0 as the reaction finishes, then switch the simulation off.
- **A practical active-ragdoll formulation** keeps two hierarchies: the *target* (the animated one with the mesh) and the *ragdoll* (invisible, simulated). The ragdoll is spring-matched to the target each step, and the target is rendered at the ragdoll's pose. Ragdoll becomes a post-processing layer on top of ordinary animation.
- **Two parameters do most of the work**: *alpha* (how fast the ragdoll reaches the target pose — alpha 1 ≈ animation, alpha 0 ≈ pure physics) and *damping ratio* (0 = no damping, 1 = no oscillation). Damping is a wobble control and produces secondary motion without animating it.
- **Blend in and out over time.** A hit is a short spike of physics influence followed by a fade back to the clip; a permanent ragdoll is a death, not a performance.
- **Use it for**: impacts, being knocked back, stumbling after a hit, debris-like bodies. Do not use it for anything that needs to *read* — a limp body has no appeal, no anticipation and no eyes.
## 10. How this maps to CGI Studio

CGI Studio is a browser (three.js) editor; the hero characters are rigged `human.glb` clones driven by animation clips plus procedural poses, with a ragdoll available. The mapping from the vocabulary above to the tools:

- **Keyframes with ease / linear / hold.** Your three interpolation choices are the slow-in/slow-out principle (ease), the mechanical/constant-velocity case (linear), and the stepped blocking mode (hold). Hold is for blocking a pose and for deliberate comedic snaps; ease is the default for anything alive; linear is for anything that must not slow down. Mirror the Blender table in section 2 — same semantics, different names.
- **`ch2Anim` clips: idle, walk, run, fly.** Treat each clip as a cycle with the pose structure from section 5: idle carries breathing, eye darts and a moving hold (never a frozen pose); walk is contact/down/passing/up; run adds a flight phase and a lower down pose; fly needs a slower down-stroke than up-stroke and a body bob that follows the wing beat. Loops should be authored so the last frame is the first frame.,
- **Blending between clips.** A three.js `AnimationMixer` plays `AnimationAction`s, each with a weight; `crossFadeTo(other, duration, warp)` fades one out and the other in over the same interval, so the weights sum to 1 and the pose travels from one clip to the other. `warp` also matches the two clips' speeds during the fade, which stops a short run cycle fighting a long walk cycle.,
- Two traps worth knowing: if the active weights sum to less than 1, the mixer fills the remainder with the rest pose (usually a T-pose), so fade *both* clips rather than stopping one and starting the other; and an action that has faded to zero weight is disabled, so `reset()` it before fading it back in.
- To land the steps on the same beat during a walk-to-run fade, start the new action at the same fraction of its clip as the old one: `next.time = from.time / from.duration * next.duration`.
- `timeScale` scales playback speed (negative plays backwards, 0 pauses) — that is the lever for making a walk read as a jog without authoring a new clip.
- **`ch2Pose` / `ch3Pose` — procedural poses.** These are the procedural layer: parametric poses layered on top of, or instead of, a clip. Use them for what procedural animation is good at — breathing, look-at, weight shift, lean, small additive offsets on a bone chain — and let the clips carry the authored locomotion. Blend the pose in with a weight rather than switching it on, or you get a pop. The moving-hold recipe is exactly this: a tiny chest rotation for breath, a small head readjustment, a hip shift.,
- **`chRagdoll`.** The physics layer. Drive it the way an active ragdoll is driven: switch physics on for the affected body, spike the physics blend weight toward full simulation on the hit, then fade it back to the animation and switch the simulation off. Keep the ragdoll's damping high enough that it settles in a beat or two rather than flopping.
- **Physics keys.** Keys on physics-driven properties (impulse, gravity scale, blend weight, restitution) are the same timing problem as any other: an impact key belongs on one or two frames and must be followed by a settle, not a linear ramp. Use the curve shapes from section 2 — back/bounce/elastic style ease is the fake-physics alternative when a full simulation is overkill.
- **`t3dShake`.** The camera-impact tool. Apply it as a decaying overshoot on the axis of the force, peaking at the moment of contact and dying within a few frames; a shake that starts before the impact or outlives the settle reads as a broken camera. Keep it small — the shake supports the impact, it is not the impact.
- **The staging rule for all of the above:** the audience should be able to freeze any frame and say what the character is doing and what they want. If a clip, a pose layer, a ragdoll and a shake are all fighting for attention in the same 12 frames, restage the shot.
## Ten rules worth memorising

1. Timing decides *what* happens and *when*; spacing decides *how it feels*. Get the spacing right before you polish anything.
2. Anticipate before every action — 2 to 6 frames in the opposite direction — or the audience will miss it.
3. Nothing stops at once. Body leads, loose parts follow, the settle is the weight.
4. Ease into and out of every extreme; keep linear only for things that genuinely never slow down.
5. Arcs, always: check the motion path of hands, feet and head, not just the key poses.
6. A dead hold kills a CG character. Use a moving hold — overshoot, settle, breathe, keep the eyes alive.
7. Weight lives in the pose: bent knees, spread feet, counterbalance, short steps. Show the mass, don't just slow the timing down.
8. Subtext over dialogue. Animate the thought, not the syllables; the mouth is the last layer.
9. Let the camera lag and settle, and shake it only on the axis of the force — a shake is a decaying overshoot, not noise.
10. Keyframes for intent, procedural for life, physics for reaction. Blend between them; never let any one of them run unmoderated.
## Sources

1. Frank Thomas & Ollie Johnston, *The Illusion of Life: Disney Animation* (1981) — full text: https://archive.org/stream/TheIllusionOfLifeDisneyAnimation/The%20Illusion%20of%20Life%20Disney%20Animation_djvu.txt
2. "Frank & Ollie: Physical Animation" — the twelve principles paraphrased from *The Illusion of Life* (pp. 47–69): https://www.frankanollie.com/PhysicalAnimation.html
3. "Twelve basic principles of animation" — Wikipedia: https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation
4. Adobe, "12 Principles of Animation": https://www.adobe.com/creativecloud/animation/discover/principles-of-animation.html
5. Richard Williams, *The Animator's Survival Kit* — full text: https://archive.org/stream/The_Animators_Survival_Kit/The_Animators_Survival_Kit_djvu.txt
6. Richard Williams, *The Animator's Survival Kit* — walk chapter (CMU course handout, PDF): https://www.cs.cmu.edu/~15464-s13/handouts/Animators_Survival_Kit_walks.pdf
7. "Animation Fundamentals — Timing and Spacing" — fullfrontal.moe: https://fullfrontal.moe/animation-fundamentals-timing-and-spacing/
8. Tony White, *Animation from Pencils to Pixels* (weight, camera shake, holds) — PDF: https://www.theswissbay.ch/pdf/Gentoomen%20Library/Animation/Animation_From_Pencils_to_Pixels.pdf
9. Angie Jones & Jamie Oliff, *Thinking Animation: Bridging the Gap Between 2D and 3D* (eyes, subtext) — PDF: https://nnty.fun/downloads/books/Gentoomen%20Library/Animation/Thinking_Animation_Bridging_Gap_2D_3D.pdf
10. Animation Mentor, "Why All Animators Need to Master the Moving Hold": https://www.animationmentor.com/blog/why-all-animators-need-to-master-the-moving-hold/
11. Animation Mentor, "10 Advanced Acting Performance Tips for Animators": https://www.animationmentor.com/blog/10-advanced-acting-performance-tips-for-animators/
12. AnimSchool, "Animating Nothing | Create Moving Holds": https://blog.animschool.edu/2024/11/27/create-moving-holds-animating-nothing/
13. AnimSchool, "The Key Poses of a Run Cycle": https://blog.animschool.edu/2024/04/10/the-key-poses-of-a-run-cycle/
14. Animation Apprentice, "How to Keep Your CG Characters Alive": https://animationapprentice.blogspot.com/2018/10/how-to-keep-your-cg-characters-alive.html
15. Blender Manual, "Introduction" (keyframes and interpolation): https://docs.blender.org/manual/en/latest/animation/keyframes/introduction.html
16. Blender Manual, "F-Curve Properties" (Constant / Linear / Bézier, easing, dynamic effects): https://docs.blender.org/manual/en/latest/editors/graph_editor/fcurves/properties.html
17. Blender Studio, "Keyframes — Blender Fundamentals": https://studio.blender.org/training/blender-fundamentals-45-lts/blender-5-2-keyframes/
18. three.js docs, `AnimationAction`: https://threejs.org/docs/pages/AnimationAction.html
19. three.js docs, `AnimationMixer`: https://threejs.org/docs/pages/AnimationMixer
20. three.js manual, "Animation System": https://threejs.org/manual/pages/animation-system.html
21. "three.js animation crossfade from walk to run" — paprika3d guide (weight sum, rest pose, reset, step matching): https://paprika3d.com/docs/guides/threejs-animation-crossfade-walk-run.md
22. Unreal Engine documentation, "Physics Driven Animation": https://dev.epicgames.com/documentation/unreal-engine/physics-driven-animation-in-unreal-engine
23. Hairibar.Ragdoll README (target/ragdoll matching, alpha, damping ratio): https://github.com/hairibar/Hairibar.Ragdoll
24. Peyman Massoudi, "How To Implement Active Ragdoll": http://peyman-mass.blogspot.com/2018/01/how-to-implement-active-ragdoll.html
25. Peyman Massoudi, "Combining Ragdoll and Keyframe Animation to Achieve Dynamic Poses": http://peyman-mass.blogspot.com/2015/05/combining-physical-animation-with.html
26. Little Polygon, "Procedural Animation: Locomotion (Part 1)": https://blog.littlepolygon.com/posts/loco1/
27. "Comparing Traditional Key Frame Animation Approach and Hybrid Animation Approach of Humanoid Characters" — BTH thesis: https://bth.diva-portal.org/smash/get/diva2:1118379/FULLTEXT02.pdf
28. Brendan Body, "How to make birds fly good": http://www.brendanbody.co.uk/flight_tutorial/
29. Envato Tuts+, "Animation for Beginners: How to Animate a Flying Bird": https://design.tutsplus.com/tutorials/animation-for-beginners-how-to-animate-a-flying-bird--cms-25209
30. George Maestri, "8 Basic Mouth Positions" (via Animation Notes): http://animationhelper.blogspot.com/2010/05/8-basic-mouth-positions-george-maestri.html
31. Gary C. Martin, "Extended Preston Blair phoneme series": https://www.garycmartin.com/phoneme_examples.html
32. Animperia, "Lip sync animation: guide and mouth chart": https://animperia.com/learn/lip-sync-animation
33. Bloop Animation, "Camera animation: 4 Tips for Animating a 3D camera": https://www.bloopanimation.com/camera-animation/
34. Paris Premdas, "Blocking: Animation Principles Part 2" (camera overlap, follow-through): https://www.parispremdas-artblog.com/blocking-animation-principles-part-2
35. Ed Hooks, *Acting for Animators* (objective / action / obstacle) — preview PDF: https://api.pageplace.de/preview/DT0400.9781000875546_A45733559/preview-9781000875546_A45733559.pdf
36. Sessions College, "Character Animation I" (walk pose order in pose-to-pose): https://documents.sessions.edu/eforms/courseware/coursedocuments/character_animation_i/lesson2.html
