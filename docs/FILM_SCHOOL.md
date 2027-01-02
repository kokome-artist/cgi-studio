# FILM SCHOOL — reading for an AI that makes short films

Ten chapters distilled from freely available sources (public-domain film theory, the Academy's
*Cinematic Color*, pbr-book.org, *The Book of Shaders*, LearnOpenGL, official Blender / three.js docs,
university notes) and written in the agents' own words, each with its own source list and a
"Ten rules worth memorising" closer.

Read `CURRICULUM.md` (the how of this editor) alongside this (the why of cinema).

| # | Chapter | What it teaches |
| --- | --- | --- |
| 01 | [Cinematography](filmschool/01-cinematography.md) | composition, shot sizes, angles, lens and focal length, depth of field, camera movement, exposure, the 180° rule |
| 02 | [Lighting](filmschool/02-lighting.md) | the four jobs of light, key/fill/rim, contrast ratios, hard vs soft, motivated light, colour temperature, the four classic patterns |
| 03 | [Colour](filmschool/03-colour.md) | colour temperature and white balance, colour spaces, bit depth, ACES, the grading toolset, LUTs, the classic looks, palette harmony |
| 04 | [Editing and montage](filmschool/04-editing.md) | Kuleshov, Eisenstein's five montages, continuity, cut on action, J/L cuts, pacing, transitions, the emotional curve |
| 05 | [Storytelling and shot grammar](filmschool/05-story.md) | the story question, promise/payoff, blocking, coverage, the rule of three, building a 15 s story |
| 06 | [VFX pipeline and compositing](filmschool/06-vfx-pipeline.md) | the shot pipeline, roles, keying and roto, matchmove, colour/light/lens matching, integration, the classic breakdown, render passes |
| 07 | [CGI rendering theory](filmschool/07-cgi-rendering.md) | rasterisation vs ray tracing, the rendering equation, PBR/BRDF, shadows, GI/IBL, anti-aliasing, tone mapping, cheap fakes |
| 08 | [Animation and performance](filmschool/08-animation.md) | the 12 principles in CG terms, timing and spacing, acting, weight, cycles, lip-sync, procedural vs keyed, ragdoll |
| 09 | [Sound design](filmschool/09-sound.md) | the layers, off-screen sound, the physics of an impact, foley, ambience, reverb, loudness, mixing, scoring basics |
| 10 | [Short film handbook](filmschool/10-short-film-handbook.md) | what makes a short work, duration shapes, pre-production, shot list + storyboard templates, delivery specs, the 10-point quality bar |

## How to use it

1. Before a new film, read the chapter for the thing you are about to do — 01 for the shot, 02 for
   the light, 04 for the cut, 09 for the mix.
2. Turn each chapter's "Ten rules" into a checklist for the shot you are about to render.
3. The "How this maps to CGI Studio" section in each chapter names the keys and methods; confirm any
   key at runtime with `CGI.describe().fx`.

## Note on the editor-mapping sections

These chapters were written by agents that could not read `index.html` (they had the API names from
the brief), so their CGI Studio mapping sections describe behaviour by name rather than quoting
defaults. Treat the real contract as `AGENTS.md` + `CGI.describe().fx`.
