# Sound design for film

A film soundtrack is not captured, it is built. Even when the dialogue recorded on set is kept, most of what you hear in a finished scene was added afterwards — footsteps, doors, wind, traffic, each on its own track. Sound editing is the collecting and recording of those pieces; sound mixing is assembling them into one whole. The picture and the soundtrack are two independent tracks, and that independence is the entire craft: you decide what the audience hears, not the location.

## The layers

The industry splits the soundtrack into DM&E — dialogue, music, effects — and delivers them as separate **stems** so the mix can be rebalanced later. Broken down further, the working layers are:

- **Dialogue** — production audio, ADR (re-recorded lines), voiceover. Audiences listen to this most consciously, so clarity is non-negotiable.
- **Foley** — performed everyday sound: footsteps, cloth, hands on objects, doors.
- **Hard effects** — specific, frame-accurate sounds cut to picture: a punch, a gunshot, a glass breaking.
- **Ambience (atmos, backgrounds)** — the continuous bed of a place: room tone, city hum, wind, crowd.
- **Music** — score or source music; the most direct emotional layer, mixed to support and never to bury.
- **Silence** — the deliberate absence of any of the above. Treated later in this chapter as a full layer, because it is one.

## Diegetic vs non-diegetic

**Diegetic** sound originates inside the story world — anything a character could plausibly hear: speech, footsteps, a car engine, a song on a radio. **Non-diegetic** sound exists for the audience alone: the score, a narrator, a sound effect added purely for dramatic effect. A finer cut separates *external* diegetic (in the world, audible to anyone) from *internal* diegetic (inside a character's head — a voiceover of thought, a tinnitus ring, a hallucination). The border is a toy, not a wall: music can start as score and be revealed as a radio, a song can be diegetic for the characters while carrying an emotion they do not feel. A sound whose source is outside the frame is still diegetic — it is **off-screen** sound, one of the cheapest and strongest tools you have.

## Sound as story: the off-screen image

Sound has no frame. Chion's point is that picture is bounded by the rectangle and sound is not, so sounds arrange themselves *around* the image: some inside it, some at its edges, some outside the story entirely. An off-screen sound therefore does something a shot cannot — it forces the audience to build the missing image. Walter Murch describes the mechanism as a perceptual vacuum: because sound is "incomplete", the mind rushes in to complete it, and a sound chosen slightly at odds with the picture creates a dimensionality the audience projects back onto the screen. The greater the distance between what is seen and what is heard, the deeper the result — provided the audience can bridge it.

Chion's **acousmêtre** is the extreme case: a voice heard but never seen, which the fiction grants near-omnipotence until the moment the face is revealed (**de-acousmatization**), when the power drains into an ordinary body. Practical version: the thing making the noise in the dark is scarier than the thing you show. There is even experimental evidence that narrative events presented by sound alone can leave some viewers confident they saw them — sound does not just support the image, it can plant one.

## The frequency spectrum

Hearing spans roughly 20 Hz to 20 kHz, split into bands that do different jobs. Two facts drive most decisions: the ear is most sensitive around 1–6 kHz (why a whisper reads clearly) and least sensitive below about 100 Hz, so sub content must be much louder to be perceived at all — it is felt as vibration as much as heard. And energy piles up: stack five layers of traffic and the low-mids turn to mud that masks dialogue, so carve with EQ rather than adding volume.

| Band | Range | Carries |
|---|---|---|
| Sub-bass | 20–60 Hz | Weight, felt more than heard; chest thump, rumble, power |
| Bass | 60–250 Hz | Fundamentals of kick, bass, low impacts; warmth or mud |
| Low-mids | 250–500 Hz | Body of many instruments; too much is boxy, too little is hollow |
| Mids | 500 Hz–2 kHz | Fundamentals and intelligibility; where most instruments live |
| High-mids | 2–6 kHz | Vocal presence, attack of percussion, also harshness |
| Highs | 6–20 kHz | Air, sparkle, sibilance, sizzle |

## The physics of an impact

Every impact is an **envelope**: attack, decay, sustain, release. The attack is the rise from silence, and it splits into the **transient** — the excitation, typically 5–50 ms, often louder than the rest of the sound — and the **rise**, while vibrational energy is still building in the object. Attacks under about 10 ms are heard as a click. The smaller the object, the faster the attack. For a struck object the useful four-part model is:

- **Transient / attack** (0–10 ms): high-frequency content. Tells the brain something happened before it knows what.
- **Body** (10–100 ms): mid content. This is where size and material live — wood versus metal is decided here.
- **Sub layer** (concurrent, below ~80 Hz): physical weight. In a cinema you feel it in the chest.
- **Tail** (100 ms+): decay and reverb, which place the sound in a room and sell the environment.

Timing between these is audible. A body layer arriving simultaneously with the transient reads punchy; delayed 20–30 ms it reads explosive, as if a shockwave were expanding. Sub that arrives late sounds woofy. Past about 50 ms the layers stop fusing and the audience hears two events.

## Layering a hit

A convincing hit is rarely one file. A working recipe — **sub thump + mid crack + high sizzle**:

1. **Sub thump.** Sine or triangle wave, or a pitched-down boom. Low-pass around 60–80 Hz. Mono. Consider a pitch envelope: a one-octave drop over ~50 ms gives weight and power. Tune it to the project key where possible; a sub at a dissonant interval fights the score.
2. **Mid crack.** The body: filtered noise burst, wooden knock, low thump. High-pass 60–90 Hz and low-pass 1.2–2 kHz so it neither fights the sub nor the transient. This is where most of the perceived size lives — too short and it is a click, too long and it is a door slam.
3. **High sizzle.** The transient and debris: a click or snap high-passed at 2–4 kHz, plus crackle, shatter, falling grit. It sits above everything and reads as "something happened".

Offset the layers on purpose: body 5–15 ms after the transient, tail 20–40 ms later. Keep everything below ~120 Hz mono and check the mono sum before shipping — layered impacts collapse when layers are out of phase. Then listen at low volume: if the transient vanishes the layers are over-balanced; if the tail dominates, the reverb is doing too much work. An explosion is this same recipe at scale: concussive thump in the lows, a roar in the lower mids for power, crackle and debris in the upper mids and highs, held together by a tail.

## Foley and footsteps

Foley is named after Jack Foley, and it is performance, not library search: an artist watches the picture and mimics the action in sync, with props, on a Foley stage of pits and surfaces. It splits into **feet** (steps on different floors, in different shoes), **moves** (cloth rustle, a hand on a cup, a chair creak) and **specifics**. Foley exists because sets are fake — lightweight props and staged fights do not sound like their real counterparts — and because a merely *accurate* sound often reads as flat. Chion's observation: a sound that renders the feeling of a situation can be more convincing than the literal recording.

For footsteps, four variables do the work: surface (marble, gravel, wood, carpet), shoe (heel, sole, boot), pace, and weight. A footstep is a small impact — a low thud under a high scuff — so build it the same way as any hit, and keep the two in step with the actor's heel strike rather than the frame cut.

## Ambience beds and the four-layer ambience

Distinguish three things that get called "ambience": **room tone** (the quiet of a specific real location, recorded so gaps between lines are not dead air), **ambience/backgrounds** (layers added in post to make a space feel alive), and **spot effects** (single intentional sounds at exact moments). Beds are the long washes that prime the canvas; specifics are the brush strokes on top.

The standard four-layer build for one location:

1. **Base** — the broad, neutral tone of the place: room tone, air, distant traffic wash. Runs the whole scene, fairly flat, centred.
2. **Mid-ground** — character without demanding attention: HVAC hum, distant crossing signal, muffled crowd, wind in trees.
3. **Foreground / specifics** — articulate, close, transient: a single car horn, a dog bark, a newspaper skidding.
4. **Story element** — one sound cued to a character's reaction or a plot beat: the elevator ding down the hall.

Rules that keep it alive: cut at least one bed that changes slowly over time (a tight loop sounds looped); place specifics in the pauses between lines so they never step on dialogue; crossfade backgrounds across cuts so hard edits vanish; and vary density with the drama — thicken for tension, thin to near-silence for intimacy. Mismatches break the illusion instantly: crickets in a winter scene, an aeroplane in a period piece.

## The sound of a place

R. Murray Schafer's vocabulary for the acoustic character of a location is the best short tool for designing one:

- **Keynote sounds** — the constant background created by geography and climate (wind, water, insects, traffic, electrical hum). They are overheard, not listened to, and condition everything else — like the ground in figure/ground perception. A power cut makes you aware of them.
- **Signals** — foreground sounds listened to consciously because they communicate: bells, horns, sirens, voices.
- **Soundmarks** — sounds unique to a community, worth protecting, like a landmark in sound.

Schafer also separates a **hi-fi** soundscape (low ambient noise, discrete sounds clear, real foreground/background perspective, you can hear far) from a **lo-fi** one, where signals are buried in broadband noise and perspective is lost: "there is no distance; there is only presence." A designed location is a choice between those two conditions, made deliberately.

## Reverb and space

A space answers a sound in two parts: **early reflections**, the first discrete echoes off nearby surfaces, which tell the ear how big the room is and how close the source sits; and the **late reverb** (tail), where echoes thicken into an unbroken decay. Decay length is quoted as **RT60** — the time to fall 60 dB below the direct sound. A dead room sits near 0.3 s; a hall runs 2–3 s; a cathedral past 10 s.

Character comes from the shape, not just the length. A small room answers almost at once and sounds lively and close; a big hall waits tens of milliseconds, builds slowly, then hangs; a plate has no early slap at all and arrives as a dense bright smear. In a large hall the highs die fastest — air absorbs them — so a big space sounds dark and far away, which is exactly how distance is encoded.

Two technologies: **convolution** replays a recorded impulse response (a balloon pop or starter pistol in a real room) — simple, static, exactly that space; **algorithmic** simulates the reflections in real time and lets you change everything. Practical starting points: room decay 0.3–0.8 s, pre-delay 0–10 ms; chamber 0.8–1.5 s; plate 1–2.5 s, pre-delay 10–30 ms; hall 1.8–3 s, pre-delay 20–40 ms. And a hard rule for anything rhythmic: the tail should die before the next hit arrives, or the space turns to wash. Dry equals close and intimate; wet equals far and large — most of "the sound of a place" is just this one dial, applied consistently to every sound in the scene.

## Dynamics and loudness

- **dBFS** — decibels relative to full scale; 0 dBFS is the largest value a digital file can hold. Going past it is clipping. A *sample-peak* meter misses peaks that occur between samples; a **true-peak** meter (dBTP) estimates the reconstructed waveform and is what you deliver against.
- **LUFS** — loudness units relative to full scale, the ITU-R BS.1770 measurement of *perceived* loudness, weighted roughly the way hearing works. **Integrated** is the average over the whole programme; **short-term** covers ~3 s and **momentary** ~400 ms (for spotting hot moments, not for delivery); **LRA** (loudness range) measures how dynamic the piece is.
- **The -14 LUFS web target.** Streaming services normalise playback: Spotify turns everything to -14 LUFS under the ITU 1770 standard, with Premium users able to pick -11 (loud), -14 (normal) or -19 (quiet). Apple Music sits around -16 and Deezer around -15, and these numbers can change. Spotify's mastering guidance: target about -14 LUFS integrated, keep true peak below -1 dBTP, and below -2 dBTP if the master is louder than -14. Sound On Sound's version adds that short-term level should not exceed about -9 LUFS.
- **What normalisation means for craft.** A master at -7 LUFS is simply turned down 7 dB and, having been squeezed by a limiter, often sounds flatter than a dynamic one at the same playback volume. Loudness is not an advantage; **contrast is what survives**. A quiet scene genuinely quieter than the loud one is the whole point — and the loud moment only reads as loud because something quiet preceded it.

## Mixing: balance, panning, ducking, sidechain

**Balance** is the hierarchy: dialogue clear on top, ambience and effects giving the world, music supporting. Backgrounds should support dialogue, not compete with it — a gentle high-shelf dip and a midrange notch on the ambience does more than turning it down.

**Panning** places elements left to right. Two conventions worth keeping: keep low frequencies (kick, bass, sub, impact bottoms) and the lead voice centred — bass is non-directional and eats headroom, and dialogue is the focal point; spread higher-frequency detail and specifics to the sides. Keep the energy roughly symmetrical, and check the mix in mono — many playback systems sum to mono, and phasey low end collapses there. If a bass must move, split it: mono below ~150 Hz, panned above.

**Ducking** is lowering one element while another plays — classically music under speech. It is usually automated by hand, but **sidechain compression** does it automatically: put a compressor on the music bus and feed its sidechain (key) input from the dialogue bus, so the voice triggers the gain reduction rather than the music itself. Starting points from working engineers: ratio 2:1 to 5:1, attack around 15–20 ms, release long — 600–700 ms — so the music does not pop back up between phrases. Set the threshold so the quietest real speech crosses it. The goal is never to *hear* the ducking; it is to hear the voice unobstructed. The same trick works inside a hit: duck the sub from the transient so they do not mask each other.

## Sync and hit-timing to picture

Sync work begins at the **spotting session**, where you and the picture are watched together and you decide where sound or music enters, exits, and what each moment needs. The questions are: what should the audience feel here, should the sound lead or follow the action, is there dialogue the music must stay clear of, and does this scene need silence instead of score.

A **hit point** is a marked location of visual and musical emphasis — a cut, a door slam, a reveal. Work in timecode, not bars. Then choose a tempo that puts the hit points on bar lines: if a cut lands mid-bar, a bar of 3/4 or 5/4 can pull it onto a downbeat, and a bar of silence can absorb a tempo change invisibly. Tempo can also do dramatic work — raising it adds urgency, dropping it signals tragedy — but changes of more than a beat or two per minute become audible.

A cue has a shape: **in** (soft sneak or hard on a cut), **establish** (key, tempo, colour, a motif fragment), **build** (rising line, crescendo, more instruments, dominant pedal), **hit** (lands on the picture's event), **release**, **out** (button, fade, tail). Not every cue needs every part; a suspense cue may build and never hit. And restrain yourself: scoring every action is *mickey-mousing* and reads as cartoon. The sync points you skip matter as much as the ones you hit.

## Music theory basics for scoring a short

- **Tempo** sets the pulse and most of the energy. Practical map: 46–48 for thriller, horror, an evocative adagio; 54–56 for tender or sad; 60 is a heartbeat; 68 a funeral march; 72 a slow moderato; 92 a medium moderato; 112 reads as montage; 132 escalating or figuring something out; 144 true allegro; 160 standard action; 180–184 frenetic. The 93–111 band is awkward for dramatic scoring. Composer shorthand: tempo first, then **tessitura** (how high or low), then **tune** (the material).
- **Key and mode** colour it. Consonant major harmony reads safe, resolved, heroic; minor reads sad, tense, fearful; chromatic notes from outside the key and unresolved dissonance read uneasy or uncanny; harmony that avoids a clear key reads mysterious. But it is not mechanical — a major-key cue over a death scene can be devastating precisely because it refuses to match. Focus matters as much as key: a major chord held inside a minor key can lift a scene into hope.
- **Instrumentation** is character: low brass and dark strings for menace or power, solo flute or harp for innocence, a solo horn for nobility. A short **leitmotif** — a few notes tied to a character or idea — can be re-harmonised, re-tempoed or re-orchestrated each time it returns to show change.
- **The riser and the drop.** A riser is a synthesised or instrumental sound that builds tension into a hit point — rising pitch, tightening rhythm, widening noise. The drop is the release on the other side: the hit lands and the tension resolves. This build-tension/release cycle is the most reliable engine in scoring, and it works in sound design too: a riser into an impact is the same gesture as a dominant chord into a tonic.

## Silence as a tool

Silence is negative space. Sound editors describe it as the thing that resets the ear and gives the sounds you do play meaning — the painting is meaningless all-white; it is the contrast that reads. In practice that means a moment with nothing but room tone, or nothing at all, draws attention and pulls the audience *in*, while a wall of sound pushes them back.

Three uses: **contrast** (cut from the loudest moment of the film to nothing — the classic pre-explosion hush, which also relieves the ear so the next hit lands harder); **subjective silence** (the world drops away as a character focuses — the CIA vault scene in *Mission: Impossible* plays almost empty, and audiences lean in); **diegetic silence** (characters themselves in a world where noise is lethal). A useful discipline at the spotting stage is to name the loudest and the quietest moment of the whole film, and push the quiet one all the way. Two cautions: silence is only a shock in small doses, and true silence is not the same as missing ambience — a scene with no ambience at all feels dead and wrong, so cut to room tone unless the void is the point.

## How this maps to CGI Studio

CGI Studio ships a procedural sound engine, **CGISfx**, with 21 generators. They map neatly onto the layers above. (This section is written from the engine description supplied with the chapter; the repository was not reachable from the writing environment, so exact `opts` keys — gain, pan, pitch, reverb send — and engine limits are **not stated** here. Check the source before relying on them.)

| Family | Generators | Layer |
|---|---|---|
| Impact | `boom`, `thud`, `explosion`, `drumHit`, `subDrop` | Hard effects, sub layer of a hit |
| Metal and glass | `metalHit`, `metalClash`, `metalRing`, `bell`, `glassBreak` | Body and tail of an impact |
| Movement | `whoosh`, `swing`, `riser`, `powerUp`, `shimmer`, `zap` | Transitions, the build into a drop |
| Body | `footsteps`, `heartbeat` | Foley, tension |
| Place | `rain`, `wind`, `thunder` | Ambience beds |

- **`CGI.sfxAdd(name, t, opts)`** places one cue at time `t` (seconds). Follow the layering discipline: a single hit is several cues, not one — e.g. `subDrop` for the thump, `thud` for the mid crack, `zap` or `glassBreak` for the high sizzle, all at the same `t` or offset by 5–40 ms for weight. A footstep is `footsteps` plus a faint `thud` underneath. An explosion is `subDrop` + `explosion` + `glassBreak` or `zap` debris.
- **Layer by frequency, not by volume.** Keep sub generators doing only sub work; leave the mids to the crack and the highs to the sizzle. If the mix sounds muddy, the fix is which cue you chose, not how loud it is.
- **`sfxMaster`** is the overall output level; **`sfxOn`** toggles the engine (use it to test the picture with and without sound, and to cut a bed deliberately for a silent beat). Both are cheap, so audition every cue change in context rather than soloed.
- **`sfxRenderWav`** renders the cue sheet offline to a WAV. That is the delivery check: measure **integrated LUFS and true peak** on the render, and hold the targets in `docs/lessons/11-sound-and-delivery.md` — around -14 LUFS integrated with true peak at or below -1 dBTP for web delivery. If the render is much louder than -14 with a crushed peak, you have bought loudness with dynamics, which is the wrong trade.
- **Cue sheet as score.** Treat the timeline of cues like a cue structure: an ambience bed running the length of a scene, specifics dropped in the gaps between any dialogue, a `riser` building into a `boom` on the cut, and a stretch of nothing before it.
- **Silence needs an API call too.** Cutting all cues for a beat and leaving only a quiet bed is a design decision, not an accident — but never leave the track truly empty unless the void is the point.

## Ten rules worth memorising

1. Build the layers separately — dialogue, foley, hard effects, ambience, music — then blend them in one hierarchy: dialogue on top, world underneath, music supporting.
2. Diegetic is in the story, non-diegetic is for the audience; off-screen diegetic sound is the strongest and cheapest tool you have, because the audience builds the image for you.
3. Every impact is transient (high), body (mid), sub (weight), tail (space) — and the gaps between them, not the sounds themselves, create weight.
4. Separate layers by frequency, not by volume; stack five things in the low-mids and dialogue disappears.
5. Sub-bass is felt, not heard: mono, centred, tuned to the key, and never above ~120 Hz stereo.
6. Foley is performed, not downloaded — surface, shoe, pace and weight are the four dials on a footstep.
7. Ambience is four layers (base, mid-ground, specifics, story element), and at least one of them must change over time.
8. Reverb is distance: dry is close and intimate, wet is far and large, and the tail must die before the next hit.
9. Target about -14 LUFS integrated with true peak below -1 dBTP; after normalisation loudness is free and contrast is everything.
10. Silence is a layer. Name the loudest and quietest moments of the film before you cut a single sound.

## Sources

- *Sound Design & Mixing Handbook* — BFI / Bournemouth University. https://eprints.bournemouth.ac.uk/36627/1/BFI%20Sound%20Design%20&%20Mixing%20Handbook.pdf
- *Sound* — Introduction to Film & TV, Oklahoma State University Open Library. https://open.library.okstate.edu/introfilmtv/part/sound/
- *Film Sound Layers: Dialogue, Effects, Ambience & Music* — Filmmaker Genius Academy. https://filmmakergenius.com/academy/sound-design-for-film/film-sound-layers
- *Chapter 2: Elements of the Soundtrack* — FilmTVSound.com. https://www.filmtvsound.com/index.php/elements-of-the-soundtrack/147-chapter-2-elements-of-the-soundtrack
- *Foley (sound design)* — Wikipedia. https://en.wikipedia.org/wiki/Foley_(sound_design)
- Michel Chion, *Audio-Vision: Sound on Screen* (excerpts) — Monoskop. https://monoskop.org/images/6/6d/Chion_Michel_Audio-Vision.pdf
- Michel Chion, *Acousmatic* (edited excerpt) — FilmSound.org. https://filmsound.org/chion/acous.htm
- Walter Murch, *Stretching Sound to Help the Mind See* — FilmSound.org. https://filmsound.org/murch/stretching.htm
- *False memory at the movies* — Psychology of Aesthetics, Creativity, and the Arts (abstract). https://doi.org/10.1037/aca0000808
- *Audio Frequency Ranges Explained* — Mastering The Mix. https://www.masteringthemix.com/blogs/learn/understanding-the-different-frequency-ranges
- *Audio Spectrum* — Teach Me Audio. https://www.teachmeaudio.com/mixing/techniques/audio-spectrum
- Andy Farnell, *Designing Sound* (envelopes chapter) — MIT Press. https://wp.ufpel.edu.br/labcomp/files/2022/09/PureData-Designing_Sound-Andy_Farnell.pdf
- *Layering Techniques for Impact Sounds* — Tonalux. https://tonalux.org/blog/layering-impact-sounds
- *Layering Impact Sounds: A Practical Structure for Hits That Land* — MusicPromptAI. https://musicpromptai.com/articles/layering-impact-sounds/
- *Explosion Sound Effects: A Complete Guide* — Pixflow. https://pixflow.net/blog/explosion-sound-effects-a-complete-guide/
- *Sound effects editing and sound design* (FILM-310 Lesson 8) — HSM University. https://hsmuniversity.org/us/course/film-310-sound-for-film/lesson-8-sound-effects-editing-and-sound-design
- *Sound ambiences: building acoustic space* — Postproduction.studio. https://postproduction.studio/en/sound/ambiances
- R. Murray Schafer, *The Soundscape: Our Sonic Environment and the Tuning of the World* — Monoskop. https://monoskop.org/images/d/d4/Schafer_R_Murray_The_Soundscape_Our_Sonic_Environment_and_the_Tuning_of_the_World_1994.pdf
- *Reverb From First Principles* — Sound On Sound. https://www.soundonsound.com/techniques/reverb-first-principles
- *Plate, hall, room or convolution: choosing a reverb* — Rise Up Mastering. https://riseupmastering.com/docs/choosing-a-reverb/
- *Loudness normalization on Spotify* — Spotify for Artists. https://support.spotify.com/us/artists/article/loudness-normalization/
- *LUFS and True Peak, Explained Without the Jargon* — Studio.Audio. https://studio.audio/lufs-true-peak-explained
- *How to master for streaming platforms: normalization, LUFS, and loudness* — iZotope. https://izotope.com/community/blog/mastering-for-streaming-platforms
- *Q. How loud should I master tracks intended for streaming?* — Sound On Sound. https://www.soundonsound.com/sound-advice/q-how-loud-should-master-tracks-intended-streaming
- *Duck Tales* (ducking) — Sound On Sound. https://www.soundonsound.com/techniques/duck-tales
- *Beyond The Basics: Sidechain Compression* — SonicScoop. https://sonicscoop.com/beyond-the-basics-sidechain-compression/
- *Ultimate Guide to Panning Audio & Instruments in a Mix* — Avid. https://www.avid.com/pro-tools/learn/mixing/audio-panning
- *Film Scoring Fundamentals Every Composer Should Know* — Ravenfilm Journal. https://ravenfilm.com/blog/film-scoring-fundamentals-every-composer-should-know
- *Producing Music To Picture Part Two — Working With Hit Points* — MusicTech. https://musictech.com/tutorials/logic-tutorial-producing-music-to-picture-part-two-working-with-hit-points/
- *Cue Structure: In, Build, Hit, Out and Stingers* — ExcelTAD. https://calculator-toolbox.com/apps/learn/genre-media-scoring/cue-structure/
- *Selecting The Right Tempo* — Scott Starrett. https://www.scottstarrett.com/blog/tempo
- *The Psychology of Film Scores* — Maestro Billy. https://maestrobilly.substack.com/p/the-psychology-of-film-scores-how
- *'A Quiet Place' Sound Designers on a Trend That Defines This Year's Oscars* — Inverse. https://www.inverse.com/article/53388-a-quiet-place-oscars-sound-design-nomination
- *Working with Silence* — HISSandaROAR. https://hissandaroar.com/v3/working-with-silence/

See also: `docs/AUDIO_LAB.md` — the audio lab (TTS voices, the dialogue builder, dubbing, QC).
