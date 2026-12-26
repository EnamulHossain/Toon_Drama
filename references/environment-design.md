# Environment design (`engine/envs.js`)

<!-- AUTO:counts -->
226 location types · 235 props · 42 moving stage props · 114 animal species · 60 ready characters · 24 outfits
<!-- /AUTO:counts -->

**Choosing a place:** pick the type from the story (lists below), then look in [§9](#9-what-each-location-offers) whether it has the door or seat your acting needs.
Pictures: `assets/environments_overview*.jpg`. Lists marked `AUTO` come from the code (`node engine/tools/refdocs.js`), do not edit them by hand.

## 1. Location spec & fields
Every location in `screenplay.json` -> `locations` follows this schema:

```jsonc
{
  "id": "bari",
  "name": "মাটির ঘর ও উঠান",
  "type": "village_home",
  "time": "golden",         // morning | day | golden | dusk | night
  "weather": "clear",       // clear | rain | fog
  "extras": ["tree", "haystack", "hens"],      // drawn only in some locations, see §9
  "sign": "চায়ের দোকান",   // custom board text (tin_house, school, tea_stall, market, hospital, corridor, cafe...)
  "board": "আজকের পড়া",     // blackboard title (classroom)
  "board2": "পঞ্চম শ্রেণি",   // blackboard subtitle (classroom)
  "wall": "#c98a52"         // wall colour override (courtyard, kitchen, blank, or room tinting)
}
```

Additional optional spec knobs supported by classic rooms (`room`, `north_room`):
- `clock`: `[hour, minute]` (e.g. `[23, 30]`) — wall clock time.
- `doorOpen`: `0..1` (fraction open; `1` = open).
- `lantern`: `true | false` — controls table/lantern glow in `room` / `north_room` / `bamboo_banyan_veranda` / `dawn_banyan_mud_house` at night.
- `envState` (at location, scene, or beat level): `{ fog: "none"|"low"|"medium"|"thick", lid: "closed"|"opening"|"open", lantern: true|false, doorOpen: true|false, inPit: true|false, pcOff: true|false, darkness: 0..1 }` (also triggered via `stageFx`: `lamp_off`, `lamp_on`, `door_open`, `day_to_night`).

### Hybrid & Custom Image Backgrounds (`type: "image"` / `layers`)
You can replace or layer **any** location's procedural background with custom PNG/JPG/WebP artwork while keeping parallax, `envState`, ground-band fog, lighting, shadows, and spatial anchors active:
```json
{
  "id": "graveyard",
  "type": "image",
  "layers": {
    "bg": "bgs/graveyard_day.png",
    "bgNight": "bgs/graveyard_night.png",
    "mid": "bgs/fog_trees.png",
    "fg": "bgs/foreground_branches.png",
    "pitFg": "bgs/pit_front_rim.png"
  },
  "parallax": { "bg": 0, "mid": 0.25, "fg": 0 },
  "width": 2400, "floor": 985, "sc": 1.42, "slots": [420, 1020, 1520],
  "anchors": { "pillars": [820], "zones": [{ "id": "pit", "x": 980, "x2": 1420, "elev": -70, "occlude": true }] }
}
```
- `type` can be `"image"` (or `"custom"`, or omitted when `bg`/`bgImage`/`layers.bg` is given).
- Add `layers` or `bg`/`mid`/`fg` to any existing preset (`"mossy_graveyard_fog"`, etc.) to keep its presets/anchors; set `"hybridMode": "underlay"` to draw the SVG scene on top of an illustrated sky/backdrop.
- If `bgNight` is omitted for `"night"`/`"dusk"`, `autoNightTint` applies an atmospheric tint automatically.

---

## 2. Built-in realism, lighting & depth features
All location types in `engine/envs.js` automatically render multi-layer flat-2D depth while keeping the `#2b211b` outline aesthetic:
- **Atmospheric Sky & Parallax:** Wide (`3840px`) outdoor scenes apply camera-linked horizon parallax (`0.22×`), sun/moon radial glow, drifting clouds (`morning`/`day`/`golden`/`dusk`), flying birds (`morning`/`golden`), twinkling stars (`night`), hazy horizon ridge, and **`midParallax`** mid-ground depth layers (`village_home`, `river`, `pond`, `city_street` skylines).
- **Grounded Shadows, Water/Floor Reflections & Rim Light:** Furniture (`sofa`, `bed`, `table`, `chair`, `plantPot`, `shelf`, `floorLamp`), outdoor props (`tree`, `bench`, `rickshaw`, `bicycle`, `car`, `tube_well`, `haystack`), and actors cast two-layer ground contact/AO shadows (`shadowVec` + `groundShadowSvg`). Water scenes (`river`, `pond`, `ferry_ghat`, `fish_farming_ghat`, `gher_embankment`, `lakeside_walkway`, `sea_beach`), rain scenes, and glossy indoor floors (`modern_living_room`, `office_lobby`, `modern_cafe`, `fine_dining`, `modern_pharmacy`, `airport_terminal`) render softly clipped `<clipPath>` character reflections below their feet, paired with vector 2-tone cel-shading and directional rim lighting.
- **Spatial Anchors (`k.anchors()`):** Locations expose `{ doors, seats, zones, pillars, beds, windows, ledges }`, so `lean`, `peek`, `lie_down`, and `hold_railing` lock directly onto real pillars, beds, windows, and balcony/rooftop railings via 2-bone IK.
- **Window Light, Ground-Band Fog, Particles & Animated Props:** `winBox` windows emit clipped screen-blended volumetric rays (`LT.volumetricCone`) with floating dust motes (warm sunbeam by day/golden, cool `#a8d0ff` moonlight ray by night). Fog uses `LT.groundFogBand` clipped strictly below knee/ground level so faces never turn grey. Hurricane lanterns and hanging scene lamps use natural radial `softGlow` (no downward spotlight cone). Built-in `particles` (`dust`, `leaves`, `petals`, `smoke`, `embers`, `fireflies`, **`snow`**, **`steam`**, or `particles: [...]` / `false`) animate smoothly. Built-in scenes also animate rotating `ceiling_fan`s, swaying `tea_stall` bulbs, passing `car`/`rickshaw` wheels, bubbling `pot_boil`, `tap_drip`, `floating_lotus`, `butterfly_orbit`, `flag_wave`, `traffic_signal`, `street_lamp_moths`, `wall_clock_tick`, and `monitor_code` — plus **42** summonable dynamic props in `engine/anim_props.js`.
- **Organic Trees, Smoke & Clouds:** All trees use `L.tree(x, y, s, { variant: 'broad' | 'banyan' | 'jhau' | 'forest', color, sway, seed })` (`P.tree(...)` wraps it) — root-flared curved trunks, exposed forked limbs, and multi-tone scalloped leaf-cluster boughs (no lollipop circles). Clouds stay strictly in `sky()` behind buildings and trees, and chimneys/hearths emit feathered `L.smokePlume` wisps (no hard-edged bubbles).
- **Camera Depth, Contrast-Safe Color Grading & Room Acoustics:** `close`, `extreme`, and `ots` shots apply DoF background/foreground blur (`dof: "off" | "soft" | "strong"`). Color `grade` presets (`vintage_sepia`, `cool_thriller`, `golden_drama`, `noir_mono`, `vibrant_morning`) use split-tone radial multiply + screen highlights (`LT.gradeFX`) so edge shadows stay deep without washing out faces or warm key-lights. Automatic `acoustics` room reverb/EQ (`indoor`, `hall`, `street`, `outdoor`).

---

## 3. Classic Bangladeshi presets (24)
| type | size | what it is | best use / notes |
|---|---|---|---|
| `village_home` | 1920 | mud house, thatched roof, teal door, banana & coconut trees, haystack | classic rural exterior |
| `tin_house` | 1920 | blue tin house with red roof | wealthier / member home; `sign` = board text |
| `courtyard` | 1920 | close mud wall (`wall`) + door, tube well, clothesline | intimate family talks outdoors |
| `room` | 1920 | bedroom: chouki bed, window, calendar, `clock`, lantern, `doorOpen` | `time: night` lights warm lantern (`lantern: false` = dark) |
| `north_room` | 1920 | damp cracked wall, barred moonlit window, almirah, lantern | horror / suspense indoor |
| `kitchen` | 1920 | mud stove (`chula`) with animated fire & steaming pot, shelves | mother / cooking scenes |
| `classroom` | 1920 | blackboard (`board`, `board2`), ceiling fans, student rows | school scenes |
| `exam_hall` | 1920 | exam hall layout | competitive exam / career scenes |
| `school` | 1920 | brick school building, `sign` board, Bangladesh flag | school exterior |
| `office` | 1920 | interview / office room, blinds, bookshelf (`desk` foreground) | job interviews, formal talks |
| `corridor` | 1920 | office corridor with waiting bench and door (`sign`) | tension / waiting |
| `hospital` | 1920 | classic hospital ward with `sign` | illness / recovery |
| `market` | 1920 | 4 bazaar stalls with awnings and produce | bustling village market |
| `tea_stall` | 1920 | tong tea stall with kettle, biscuit jars, bench (`sign`) | adda / local gossip |
| `river` | 1920 | flowing river, animated waves, swaying boat, ghat steps, palms | travel / farewell / memory |
| `pond` | 1920 | village pond with ghat steps and palms | quiet village reflection |
| `field` | 1920 | green paddy field | farming / hardship |
| `bamboo_grove` | 1920 | dense bamboo forest | mystery / village walk |
| `mosque` | 1920 | white mosque with domes & minaret | prayer / moral turn / Eid |
| `city_street` | 3840 | wide city street, animated rickshaw, buildings, lamp posts | walking & commute |
| `road` | 3840 | wide village road, shops, electric poles | journey / departure |
| `desert` | 1920 | Saudi/Gulf camp backdrop | migrant worker stories |
| `alley` | 1920 | night alley with flickering street light | suspense / confrontation |
| `blank` | 1920 | warm vignette backdrop (`wall` tint) | dramatic inserts / inner monologue |

---

## 4. Extended environments
*(Use `3840` types for `enter`, `walk`, and panning establishers; use `1920` types for focused dialogue scenes.)*

### Home & Residential (1–15)
- **Indoor (1920px):** `modern_living_room`, `minimal_bedroom`, `modern_kitchen`, `dining_room`, `study_room`, `bathroom`, `guest_room`, `kids_playroom`, `staircase`
- **Indoor (3840px, walk):** `home_hallway`
- **Outdoor (1920px):** `balcony`
- **Outdoor (3840px, walk):** `rooftop_terrace`, `village_yard`, `apartment_gate`, `garden_villa`

### Cafe, Restaurant & Food (16–30)
- **Indoor (1920px):** `fast_food`, `bakery`, `ice_cream_parlor`, `local_hotel`, `sweet_shop`
- **Indoor (3840px, walk):** `modern_cafe`, `fine_dining`, `food_court`, `supermarket`
- **Outdoor (1920px):** `roadside_tea_stall`, `juice_bar`
- **Outdoor (3840px, walk):** `food_cart`, `rooftop_restaurant`, `vegetable_market`, `sidewalk_cafe`

### Office, Workspace & Commercial (31–45)
- **Indoor (1920px):** `conference_room`, `boss_cabin`, `atm_booth`, `design_studio`, `server_room`, `tailor_shop`, `salon`
- **Indoor (3840px, walk):** `open_office`, `office_lobby`, `coworking_space`, `bank_interior`, `garment_factory`, `warehouse`, `gadget_shop`, `clothing_boutique`

### Health, Education & Public (46–60)
- **Indoor (1920px):** `modern_pharmacy`, `doctor_chamber`, `hospital_ward`, `modern_classroom`, `science_lab`, `post_office`, `police_station`
- **Indoor (3840px, walk):** `hospital_corridor`, `public_library`, `bookstore`, `auditorium`, `gym`, `art_gallery`
- **Outdoor (3840px, walk):** `university_campus`, `mosque_courtyard`

### City, Streets & Transport (61–80)
- **Indoor (1920px):** `train_cabin`, `bus_interior`, `auto_garage`, `car_interior`
- **Indoor (3840px, walk):** `metro_station`, `airport_terminal`, `mall_corridor`, `cinema_lobby`
- **Outdoor (1920px):** `bus_stop`, `petrol_pump`
- **Outdoor (3840px, walk):** `main_city_road`, `train_platform`, `narrow_alley`, `foot_overbridge`, `launch_ghat`, `city_park`, `under_flyover`, `lakeside_walkway`, `old_town_street`, `night_market`

### Nature, Village & Special (81–100)
- **Outdoor (1920px):** `pond_ghat`, `waterfall`, `camping_site`, `snow_cabin`
- **Outdoor (3840px, walk):** `sea_beach`, `mountain_road`, `tea_garden`, `village_paddy_path`, `kashful_riverbank`, `deep_forest`, `village_haat`, `rainy_city_street`, `foggy_morning`, `desert_dunes`, `flower_nursery`, `old_zamindar_ruin`, `playground`, `stadium`, `scifi_city`, `magic_forest`

### ১৯৯০ দশকের গ্রামীণ বাংলা (1990s Rural Nostalgia, 101–112)
- **Indoor / Veranda (1920px):** `veranda_90s` (টিনের ঘরের বারান্দা, রেডিও ও হারিকেন), `village_tv_adda` (সাদাকালো শ্যাটার টিভি ও ১২ ভোল্টের ব্যাটারি)
- **Outdoor Static (1920px):** `rice_mill_husking` (ঢেঁকিঘর ও ধানের বস্তা), `cattle_shed` (গোয়ালঘর ও মশা তাড়ানোর ধুঁয়োনি), `union_office_90s` (ইউনিয়ন পরিষদ ও লাল ডাকবাক্স), `khejur_ras_dawn` (শীতের সকালে খেজুর রসের হাঁড়ি ও মই)
- **Outdoor Walking (3840px):** `bamboo_bridge` (খালের ওপর বাঁশের সাঁকো ও শাপলা), `banyan_square` (বটতলার শানবাঁধানো বেদি), `ferry_ghat` (নদীর খেয়াঘাট ও ছইওয়ালা নৌকা), `rail_crossing_village` (গ্রামীণ মিটার-গেজ রেল ক্রসিং), `mela_fair_90s` (নাগরদোলা-সহ গ্রামীণ মেলা), `mango_orchard` (আমবাগান ও বাঁশের মাচা)

### আরও ৯০ দশকের গ্রামীণ ও মফস্বল দৃশ্য (Extended 90s Rural Pack, 113–136)
- **Crafts, Trade & Indoor (1920px):** `potter_yard` (কুমারপাড়া ও চাকা), `blacksmith_forge` (কামারশালা ও হাপর), `weaver_loom` (তাঁতঘর), `country_fair_bioscope` (বায়োস্কোপ), `tulsi_courtyard` (তুলসীমঞ্চ), `tubewell_bathing` (টিউবওয়েল গোসলখানা), `winter_pitha_hearth` (ভাপা পিঠার চুলা), `cycle_repair_stall` (সাইকেল সারাই দোকান), `mahajan_gaddi` (মহাজনের গদিঘর ও হালখাতা), `cassette_tape_shop` (ক্যাসেট রেকর্ডিং দোকান), `mud_stove_veranda` (বর্ষায় দাওয়ায় রান্না)
- **Fields, River & Gathering (3840px):** `brick_kiln_rural` (ইটভাটা), `jatra_pandal` (রাতের যাত্রাপালা মঞ্চ), `palm_tree_path` (তালগাছ ও বাবুই বাসা), `rainy_pond_lotus` (শাপলা বিল ও ডোঙ্গা), `paddy_harvest_field` (পাকা ধানক্ষেত), `primary_school_field` (প্রাথমিক স্কুল ও ঘণ্টা), `boat_race_river` (নৌকা বাইচ), `jute_drying_yard` (পাট শুকানো ও পাটখড়ি), `village_graveyard_edge` (নির্জন কবরস্থান পথ), `open_field_football` (বর্ষার ফুটবল মাঠ), `eid_gah_field` (গ্রামীণ ঈদগাহ), `mustard_field` (হলুদ সরিষা ক্ষেত), `launch_pontoon_rural` (মফস্বল স্টিমার ও লঞ্চ ঘাট)

### বিশেষ গ্রামীণ দৃশ্য (Custom Rural Scenes, 137–141)
- **Outdoor Walking (3840px):** `village_mela_day` (দিনের বেলা জমজমাট গ্রামের মেলা, বেলুন ও স্টল), `metho_path` (বক্র মেঠো পথ ও বুনো ফুল), `fish_farming_ghat` (মাছ চাষের পুকুর, জালের মাচা ও খাবারের বস্তা), `gher_embankment` (চিংড়ি/মাছের ঘের ও বেড়িবাঁধ), `kids_play_afternoon` (সোনালি বিকেলে বাচ্চাদের দৌড়াদৌড়ি, খেলা ও ঘুড়ি ওড়ানো)

### রান্নাঘর, শোবার ঘর, বসার ঘর: গ্রাম / শহর / ৯০ দশক (1920px, indoor)
| | গ্রাম | শহর | ৯০ দশক |
|---|---|---|---|
| রান্নাঘর | `kitchen_village` | `kitchen_city` | `kitchen_90s` |
| শোবার ঘর | `bedroom_village` | `bedroom_city` | `bedroom_90s` |
| বসার ঘর | `living_village` | `living_city` | `living_90s` |

### ড্রোন-ভিউ ও খোলা প্রকৃতি (establishing shots, silent beats, narration)
`drone_village_panorama` (উপর থেকে গ্রাম), `drone_golden_paddy` (সোনালি ধানক্ষেত), `tree_avenue_breeze` (গাছের সারির রাস্তা), `banyan_tree_field` (মাঠে বটগাছ), `drone_playground_field` (খেলার মাঠ), `drone_river_delta` (নদী ও নৌকা)

### সাদা স্টুডিও
`plain` (এক রঙের পটভূমি, শুধু অভিনয় দেখানোর জন্য) · `blank` (উষ্ণ vignette, `wall` দিয়ে রঙ)

---

## 5. Cinematic Time, Weather, Camera & Lighting Guide

| Story mood | `time` | `weather` | `mood` (music) | `move` / beat lighting FX |
|---|---|---|---|---|
| **নতুন আশা / সকালের শুরু** | `morning` | `clear` | `light` / `theme` | `push` + `prop:curtain_sway` |
| **স্বাভাবিক দৈনন্দিন সংলাপ** | `day` | `clear` | `light` / `sparse` | `still` / `push` |
| **বিচ্ছেদ / নস্টালজিয়া / আবেগ** | `golden` | `clear` | `sad` / `memory` | `pull` or slow `cam_pan_left` |
| **অপেক্ষা / বিষণ্ণ সন্ধ্যা** | `dusk` | `clear` / `fog` | `sad` / `sparse` | `push` + `day_to_night` |
| **দুঃখ / নিঃসঙ্গতা / সংকট** | `night` | `rain` | `sad` / `tense` | `lamp_on` (উষ্ণ ফোকাস) বা `lamp_off` |
| **ভয় / রহস্য / সাসপেন্স** | `night` | `fog` | `tense` | `cam_zoom_in` + `cam_shake` + `prop:door_open` |
| **ক্যাফে / কোজি আড্ডা** | `golden` / `night` | `clear` / `rain` | `light` | `prop:steam_rise` + `lamp_on` |

- **Time progression across scenes:** To show time passing in the same place, reuse the same `location` ID and override `time` or `weather` on the scene object (`{ "location": "bari", "time": "night", "weather": "rain" }`), paired with `"transition": "dip"`.
- **Ambience audio (`autoSound`):** Automatically maps place/time to birds, roosters, river flow, market/station chatter, city traffic/horns, night crickets, desert/mountain wind, and rain (`"ambience": false` disables background sound for quiet moments).

---

## 6. Framing: `1920` vs `3840` and `16:9` vs `9:16`
- **Static `1920px` rooms:** Place 2 characters near the centre (`[760, 1140]`), keeping both comfortably inside narrow `9:16` vertical (`--vertical`) close/two-shots.
- **Wide `3840px` walking scenes:** Default stage center is `1900`. Start walkers at `1500` -> walk to `2150` with `"shot": "wide", "move": "follow"` so parallax sky & foreground foliage glide smoothly.
- **Vertical Reels/Shorts (`--vertical` / `1080×1920`):** Avoid spreading two speaking actors too far apart (`< 520px` gap works best); keep crucial `sign` text near center `x ≈ 960` (or `1920` on wide stages).

---

## 7. Ready-to-use storytelling location recipes

```jsonc
// 1. Rural winter/rain night drama with warm hearth feel
{
  "id": "bari_raat",
  "name": "গ্রামের বাড়ি",
  "type": "village_home",
  "time": "night",
  "weather": "rain",
  "extras": ["tree", "haystack", "cow"]
}

// 2. Cozy city cafe conversation at sunset
{
  "id": "cafe",
  "name": "আধুনিক ক্যাফে",
  "type": "modern_cafe",
  "time": "golden",
  "weather": "clear"
}

// 3. Tense midnight indoor bedroom reveal
{
  "id": "shobar_ghor",
  "name": "শোবার ঘর",
  "type": "room",
  "time": "night",
  "clock": [23, 45],
  "doorOpen": 0.35,
  "lantern": true
}

// 4. Village tong tea stall gossip (custom sign)
{
  "id": "tong",
  "name": "রহিম চা স্টল",
  "type": "tea_stall",
  "time": "dusk",
  "extras": ["bicycle", "dog"],
  "sign": "বিসমিল্লাহ টি স্টল"
}
```

### Supported `extras` quick list
- **Only in the locations listed in §9.** **Animals (every species of `engine/animals.js`, plus `hens`/`ducks` pairs):** e.g. `cow`, `goat`, `hens`, `ducks`, `dog`, `cat`, `crow`, `buffalo`, `horse`, `ox`, `sheep`, `lion`, `tiger`, `elephant`, `giraffe`, `zebra`, `deer`, `monkey`, `rabbit`, `magpie`, `kingfisher`, `peacock`, `owl`, `eagle`, `parrot`, `flamingo`, `swan`, `frog`, `cobra`, `turtle`, `hilsa`, `dolphin`, `whale`, `bee`, `butterfly`, `mosquito`, `fly`, `cockroach`, `ant`, `spider` (see `references/character-design.md` §2 for all 114).
- **Props (`P.*` in `envs.js`):** `tube_well`, `clothesline`, `haystack`, `tree`, `banana`, `coconut`, `bicycle`, `rickshaw`, `car`, `boat`, `bench`, `lamp_post`, `ceiling_fan`, plus **42 dynamic stage props** from `engine/anim_props.js` (`pot_boil`, `tap_drip`, `tv_flicker`, `wall_clock_tick`, `flag_wave`, `floating_lotus`, `ecg_monitor`, `iv_drip`, `traffic_signal`, `kite_fly`, `lantern_swing`, etc.).

---

## 8. Visual realism & contrast checklist
1. **Wall vs Outfit Separation:** Avoid dressing leads in `#c98a52` / `#d9b35c` mud tones in `courtyard` / `village_home`, or pure dark `#1f1d22` tops in unlit `night` rooms.
2. **Keep `extras` Intentional (1–3 max):** Overcrowding `extras` distracts from dialogue; choose props that serve the story (`haystack` + `cow` for poverty/farming, `bicycle` for student/errand, `lamp_post` for night walk).
3. **Match `weather` to `mood`:** Don't put `weather: "rain"` on cheerful upbeat `happy` scenes unless using comedy/irony; `golden` + `clear` elevates warm family endings.
4. **Use Beat Lighting Controls:** Pair `lamp_on` when entering a dark `room`/`modern_living_room`, or `day_to_night` during a slow `pull` shot to signal passage of time inside one continuous scene.

---

## 9. What each location offers

<!-- AUTO:anchors -->
**Doors** (`enter:a:door>x`, `exit:a:door`, `open_door:a`): `village_home` `tin_house` `courtyard` `room` `north_room` `corridor` `hospital` `school` `dining_room` `home_hallway` `village_yard` `garden_villa` `kobiraj_hut` `boss_cabin_podcast` `atm_booth` `hospital_corridor` `police_station` `narrow_alley` `veranda_90s` `tulsi_courtyard` `courtyard_bloom` `pond_ghat_home` `dawn_banyan_mud_house` `haunted_tea_estate_bungalow` `interview_board_room` `patra_dekha_drawing_room` `bachelor_mess_room`

**Bed to lie on** (`lie:a`, `lie_down:a`, `sleep:a` lock to it): `room` `minimal_bedroom` `guest_room` `hospital_ward` `bedroom_village` `bedroom_city` `bedroom_90s` `old_partition_room_mirror` `bachelor_mess_room`

**Pillars** (`lean:a`, `peek:a` IK-lock): `veranda_90s` `village_veranda_cozy` `bamboo_banyan_veranda` `old_partition_room_mirror` `dawn_banyan_mud_house` `haunted_tea_estate_bungalow`

**Windows** (`peek:a`, `lean:a` IK-lock): `village_home` `tin_house` `modern_living_room` `minimal_bedroom` `modern_kitchen` `dining_room` `study_room` `bathroom` `guest_room` `village_yard` `staircase` `modern_cafe` `fine_dining` `sidewalk_cafe` `open_office` `boss_cabin` `coworking_space` `doctor_chamber` `hospital_ward` `public_library` `modern_classroom` `train_cabin` `bus_interior` `airport_terminal` `old_town_street` `car_interior` `veranda_90s` `village_tv_adda` `weaver_loom` `mahajan_gaddi` `courtyard_bloom` `pond_ghat_home` `dawn_banyan_mud_house` `haunted_tea_estate_bungalow` `pc_hospital_icu` `patra_dekha_drawing_room` `bachelor_mess_room`

**Ledges / Railings** (`hold_railing:a` IK-lock): `balcony` `rooftop_terrace`

**`sit:a:chair`**: `minimal_bedroom` `dining_room` `balcony` `study_room` `kids_playroom` `modern_cafe` `fine_dining` `ice_cream_parlor` `food_court` `rooftop_restaurant` `local_hotel` `sidewalk_cafe` `conference_room` `boss_cabin` `boss_cabin_podcast` `coworking_space` `salon` `doctor_chamber` `bus_interior` `winter_pitha_hearth` `scammer_den` `personal_gaming_room` `personal_gaming_room_side` `interview_board_room` `bachelor_mess_room` `lively_restaurant` `waj_mahfil`

**`sit:a:sofa`**: `modern_living_room` `guest_room` `fast_food` `office_lobby` `train_cabin` `living_city` `living_90s` `patra_dekha_drawing_room`

**`sit:a:bench`**: `corridor` `tea_stall` `rooftop_terrace` `roadside_tea_stall` `tong_tea_stall` `hospital_corridor` `art_gallery` `train_platform` `bus_stop` `city_park` `banyan_square` `rice_mill_husking` `country_fair_bioscope`

**`sit:a:bed`**: `room` `minimal_bedroom` `guest_room` `hospital_ward` `mahajan_gaddi` `bedroom_village` `bedroom_city` `bachelor_bedroom` `bedroom_90s` `old_partition_room_mirror` `bachelor_mess_room`

**`extras` are drawn only here** (animals and outdoor objects; elsewhere they are silently not seen): `village_home` `tin_house` `courtyard` `room` `kitchen` `field` `road` `market` `tea_stall` `river` `pond` `mosque` `school` `bamboo_grove` `village_yard` `tong_tea_stall` `bamboo_bridge` `banyan_square` `ferry_ghat` `rice_mill_husking` `cattle_shed` `rail_crossing_village` `mela_fair_90s` `union_office_90s` `mango_orchard` `khejur_ras_dawn` `potter_yard` `blacksmith_forge` `brick_kiln_rural` `country_fair_bioscope` `jatra_pandal` `palm_tree_path` `tulsi_courtyard` `tubewell_bathing` `paddy_harvest_field` `cycle_repair_stall` `primary_school_field` `jute_drying_yard` `village_graveyard_edge` `open_field_football` `eid_gah_field` `mud_stove_veranda` `mustard_field` `launch_pontoon_rural` `village_mela_day` `metho_path` `fish_farming_ghat` `gher_embankment` `kids_play_afternoon` `courtyard_bloom` `golden_paddy_path` `dhaka_bus_traffic_outside` `bamboo_banyan_veranda` `mossy_graveyard_fog` `dawn_banyan_mud_house` `abandoned_zamindar_palace_pan` `midnight_river_fog_ghat` `haunted_tea_estate_bungalow` `sunset_kashful_char_pan` `winter_date_palm_fog_pan` `monsoon_flooded_village_pan` `village_rail_crossing_90s` `old_dhaka_alley_pan` `dhaka_flyover_rain_night` `garment_shift_evening_pan` `hill_tracts_cloud_valley_pan` `coastal_cyclone_shore_pan` `personal_gaming_room` `personal_gaming_room_side` `pc_hospital_icu` `pc_service_center` `interview_board_room` `patra_dekha_drawing_room` `bachelor_mess_room`
<!-- /AUTO:anchors -->

Plain `sit:a` uses a seat that is close by, otherwise a stool; `floor:a` sits on a mat anywhere. Where there is no door, `enter:a:door` comes from the side and `open_door:a` puts a door beside the person.

### Every location
`width` 1920 = one screen (dialogue), 3840 = two screens (walking, `ride`, `"move": "follow"`).

<!-- AUTO:table -->
| type | width | in/out | door | seats | extras |
|---|---|---|---|---|---|
| `village_home` | 1920 | out | yes |  | yes |
| `tin_house` | 1920 | out | yes |  | yes |
| `courtyard` | 1920 | out | yes |  | yes |
| `room` | 1920 | in | yes | bed | yes |
| `north_room` | 1920 | in | yes |  |  |
| `kitchen` | 1920 | in |  |  | yes |
| `classroom` | 1920 | in |  |  |  |
| `exam_hall` | 1920 | in |  |  |  |
| `office` | 1920 | in |  |  |  |
| `corridor` | 1920 | in | yes | bench |  |
| `hospital` | 1920 | in | yes |  |  |
| `field` | 1920 | out |  |  | yes |
| `desert` | 1920 | out |  |  |  |
| `alley` | 1920 | out |  |  |  |
| `road` | 3840 | out |  |  | yes |
| `market` | 1920 | out |  |  | yes |
| `tea_stall` | 1920 | out |  | bench | yes |
| `river` | 1920 | out |  |  | yes |
| `pond` | 1920 | out |  |  | yes |
| `city_street` | 3840 | out |  |  |  |
| `mosque` | 1920 | out |  |  | yes |
| `school` | 1920 | out | yes |  | yes |
| `bamboo_grove` | 1920 | out |  |  | yes |
| `plain` | 1920 | in |  |  |  |
| `blank` | 1920 | in |  |  |  |
| `modern_living_room` | 1920 | in |  | sofa |  |
| `minimal_bedroom` | 1920 | in |  | bed chair |  |
| `modern_kitchen` | 1920 | in |  |  |  |
| `dining_room` | 1920 | in | yes | chair |  |
| `balcony` | 1920 | out |  | chair |  |
| `rooftop_terrace` | 3840 | out |  | bench |  |
| `study_room` | 1920 | in |  | chair |  |
| `bathroom` | 1920 | in |  |  |  |
| `home_hallway` | 3840 | in | yes |  |  |
| `guest_room` | 1920 | in |  | bed sofa |  |
| `village_yard` | 3840 | out | yes |  | yes |
| `apartment_gate` | 3840 | out |  |  |  |
| `kids_playroom` | 1920 | in |  | chair |  |
| `staircase` | 1920 | in |  |  |  |
| `garden_villa` | 3840 | out | yes |  |  |
| `modern_cafe` | 3840 | in |  | chair |  |
| `roadside_tea_stall` | 1920 | out |  | bench |  |
| `tong_tea_stall` | 1920 | out |  | counter bench | yes |
| `kobiraj_hut` | 1920 | in | yes | mat |  |
| `fine_dining` | 3840 | in |  | chair |  |
| `fast_food` | 1920 | in |  | sofa |  |
| `bakery` | 1920 | in |  |  |  |
| `ice_cream_parlor` | 1920 | in |  | chair |  |
| `food_court` | 3840 | in |  | chair |  |
| `food_cart` | 3840 | out |  |  |  |
| `rooftop_restaurant` | 3840 | out |  | chair |  |
| `local_hotel` | 1920 | in |  | chair |  |
| `juice_bar` | 1920 | out |  |  |  |
| `sweet_shop` | 1920 | in |  |  |  |
| `vegetable_market` | 3840 | out |  |  |  |
| `supermarket` | 3840 | in |  |  |  |
| `sidewalk_cafe` | 3840 | out |  | chair |  |
| `open_office` | 3840 | in |  |  |  |
| `conference_room` | 1920 | in |  | chair |  |
| `boss_cabin` | 1920 | in |  | chair |  |
| `boss_cabin_podcast` | 1920 | in | yes | chair |  |
| `office_lobby` | 3840 | in |  | sofa |  |
| `coworking_space` | 3840 | in |  | chair |  |
| `bank_interior` | 3840 | in |  |  |  |
| `atm_booth` | 1920 | in | yes |  |  |
| `design_studio` | 1920 | in |  |  |  |
| `garment_factory` | 3840 | in |  |  |  |
| `warehouse` | 3840 | in |  |  |  |
| `server_room` | 1920 | in |  |  |  |
| `tailor_shop` | 1920 | in |  |  |  |
| `salon` | 1920 | in |  | chair |  |
| `gadget_shop` | 3840 | in |  |  |  |
| `clothing_boutique` | 3840 | in |  |  |  |
| `modern_pharmacy` | 1920 | in |  |  |  |
| `doctor_chamber` | 1920 | in |  | chair |  |
| `hospital_corridor` | 3840 | in | yes | bench |  |
| `hospital_ward` | 1920 | in |  | bed |  |
| `public_library` | 3840 | in |  |  |  |
| `modern_classroom` | 1920 | in |  |  |  |
| `university_campus` | 3840 | out |  |  |  |
| `science_lab` | 1920 | in |  |  |  |
| `bookstore` | 3840 | in |  |  |  |
| `post_office` | 1920 | in |  |  |  |
| `police_station` | 1920 | in | yes |  |  |
| `auditorium` | 3840 | in |  |  |  |
| `gym` | 3840 | in |  |  |  |
| `art_gallery` | 3840 | in |  | bench |  |
| `mosque_courtyard` | 3840 | out |  |  |  |
| `main_city_road` | 3840 | out |  |  |  |
| `train_platform` | 3840 | out |  | bench |  |
| `bus_stop` | 1920 | out |  | bench |  |
| `metro_station` | 3840 | in |  |  |  |
| `train_cabin` | 1920 | in |  | sofa |  |
| `bus_interior` | 1920 | in |  | chair |  |
| `narrow_alley` | 3840 | out | yes |  |  |
| `foot_overbridge` | 3840 | out |  |  |  |
| `launch_ghat` | 3840 | out |  |  |  |
| `airport_terminal` | 3840 | in |  |  |  |
| `city_park` | 3840 | out |  | bench |  |
| `under_flyover` | 3840 | out |  |  |  |
| `petrol_pump` | 1920 | out |  |  |  |
| `auto_garage` | 1920 | in |  |  |  |
| `lakeside_walkway` | 3840 | out |  |  |  |
| `old_town_street` | 3840 | out |  |  |  |
| `mall_corridor` | 3840 | in |  |  |  |
| `cinema_lobby` | 3840 | in |  |  |  |
| `car_interior` | 1920 | in |  |  |  |
| `night_market` | 3840 | out |  |  |  |
| `sea_beach` | 3840 | out |  |  |  |
| `mountain_road` | 3840 | out |  |  |  |
| `tea_garden` | 3840 | out |  |  |  |
| `village_paddy_path` | 3840 | out |  |  |  |
| `kashful_riverbank` | 3840 | out |  |  |  |
| `deep_forest` | 3840 | out |  |  |  |
| `pond_ghat` | 1920 | out |  |  |  |
| `waterfall` | 1920 | out |  |  |  |
| `camping_site` | 1920 | out |  |  |  |
| `village_haat` | 3840 | out |  |  |  |
| `rainy_city_street` | 3840 | out |  |  |  |
| `foggy_morning` | 3840 | out |  |  |  |
| `desert_dunes` | 3840 | out |  |  |  |
| `snow_cabin` | 1920 | out |  |  |  |
| `flower_nursery` | 3840 | out |  |  |  |
| `old_zamindar_ruin` | 3840 | out |  |  |  |
| `playground` | 3840 | out |  |  |  |
| `stadium` | 3840 | out |  |  |  |
| `scifi_city` | 3840 | out |  |  |  |
| `magic_forest` | 3840 | out |  |  |  |
| `bamboo_bridge` | 3840 | out |  |  | yes |
| `banyan_square` | 3840 | out |  | bench | yes |
| `veranda_90s` | 1920 | in | yes |  |  |
| `village_tv_adda` | 1920 | in |  |  |  |
| `ferry_ghat` | 3840 | out |  |  | yes |
| `rice_mill_husking` | 1920 | out |  | bench | yes |
| `cattle_shed` | 1920 | out |  |  | yes |
| `rail_crossing_village` | 3840 | out |  |  | yes |
| `mela_fair_90s` | 3840 | out |  |  | yes |
| `union_office_90s` | 1920 | out |  |  | yes |
| `mango_orchard` | 3840 | out |  |  | yes |
| `khejur_ras_dawn` | 1920 | out |  |  | yes |
| `potter_yard` | 1920 | out |  |  | yes |
| `blacksmith_forge` | 1920 | out |  |  | yes |
| `weaver_loom` | 1920 | in |  |  |  |
| `brick_kiln_rural` | 3840 | out |  |  | yes |
| `country_fair_bioscope` | 1920 | out |  | bench | yes |
| `jatra_pandal` | 3840 | out |  |  | yes |
| `palm_tree_path` | 3840 | out |  |  | yes |
| `tulsi_courtyard` | 1920 | out | yes |  | yes |
| `tubewell_bathing` | 1920 | out |  |  | yes |
| `rainy_pond_lotus` | 3840 | out |  |  |  |
| `paddy_harvest_field` | 3840 | out |  |  | yes |
| `winter_pitha_hearth` | 1920 | out |  | chair |  |
| `cycle_repair_stall` | 1920 | out |  |  | yes |
| `primary_school_field` | 3840 | out |  |  | yes |
| `mahajan_gaddi` | 1920 | in |  | bed |  |
| `boat_race_river` | 3840 | out |  |  |  |
| `jute_drying_yard` | 3840 | out |  |  | yes |
| `village_graveyard_edge` | 3840 | out |  |  | yes |
| `cassette_tape_shop` | 1920 | in |  |  |  |
| `open_field_football` | 3840 | out |  |  | yes |
| `eid_gah_field` | 3840 | out |  |  | yes |
| `mud_stove_veranda` | 1920 | out |  |  | yes |
| `mustard_field` | 3840 | out |  |  | yes |
| `launch_pontoon_rural` | 3840 | out |  |  | yes |
| `village_mela_day` | 3840 | out |  |  | yes |
| `metho_path` | 3840 | out |  |  | yes |
| `fish_farming_ghat` | 3840 | out |  |  | yes |
| `gher_embankment` | 3840 | out |  |  | yes |
| `kids_play_afternoon` | 3840 | out |  |  | yes |
| `kitchen_village` | 1920 | in |  |  |  |
| `kitchen_city` | 1920 | in |  |  |  |
| `kitchen_90s` | 1920 | in |  |  |  |
| `bedroom_village` | 1920 | in |  | bed |  |
| `bedroom_city` | 1920 | in |  | bed |  |
| `bachelor_bedroom` | 1920 | in |  | bed |  |
| `scammer_den` | 1920 | in |  | chair |  |
| `bedroom_90s` | 1920 | in |  | bed |  |
| `living_village` | 1920 | in |  |  |  |
| `living_city` | 1920 | in |  | sofa |  |
| `living_90s` | 1920 | in |  | sofa |  |
| `drone_village_panorama` | 1920 | out |  |  |  |
| `drone_golden_paddy` | 1920 | out |  |  |  |
| `tree_avenue_breeze` | 1920 | out |  |  |  |
| `banyan_tree_field` | 1920 | out |  |  |  |
| `drone_playground_field` | 1920 | out |  |  |  |
| `drone_river_delta` | 1920 | out |  |  |  |
| `courtyard_bloom` | 1920 | out | yes |  | yes |
| `pond_ghat_home` | 1920 | out | yes |  |  |
| `village_veranda_cozy` | 1920 | in |  |  |  |
| `modern_duplex_garden` | 1920 | out |  |  |  |
| `golden_paddy_path` | 1920 | out |  |  | yes |
| `dhaka_bus_crowded` | 1920 | in |  |  |  |
| `dhaka_bus_door` | 1920 | out |  |  |  |
| `dhaka_bus_traffic_outside` | 1920 | out |  |  | yes |
| `mirpur10_bus_jam_door` | 2800 | out |  |  |  |
| `mirpur10_bus_interior` | 1920 | in |  |  |  |
| `bamboo_banyan_veranda` | 1920 | out |  |  | yes |
| `mossy_graveyard_fog` | 1920 | out |  |  | yes |
| `ruined_mud_pit` | 1920 | out |  |  |  |
| `old_partition_room_mirror` | 1920 | in |  | bed |  |
| `old_archive_study` | 1920 | in |  |  |  |
| `ritual_mud_chamber` | 1920 | in |  |  |  |
| `dawn_banyan_mud_house` | 3840 | out | yes |  | yes |
| `abandoned_zamindar_palace_pan` | 3840 | out |  |  | yes |
| `midnight_river_fog_ghat` | 3840 | out |  |  | yes |
| `haunted_tea_estate_bungalow` | 3840 | out | yes |  | yes |
| `sunset_kashful_char_pan` | 3840 | out |  |  | yes |
| `winter_date_palm_fog_pan` | 3840 | out |  |  | yes |
| `monsoon_flooded_village_pan` | 3840 | out |  |  | yes |
| `village_rail_crossing_90s` | 3840 | out |  |  | yes |
| `old_dhaka_alley_pan` | 3840 | out |  |  | yes |
| `dhaka_flyover_rain_night` | 3840 | out |  |  | yes |
| `garment_shift_evening_pan` | 3840 | out |  |  | yes |
| `hill_tracts_cloud_valley_pan` | 3840 | out |  |  | yes |
| `coastal_cyclone_shore_pan` | 3840 | out |  |  | yes |
| `personal_gaming_room` | 1920 | in |  | chair | yes |
| `personal_gaming_room_side` | 1920 | in |  | chair | yes |
| `pc_hospital_icu` | 1920 | in |  |  | yes |
| `pc_service_center` | 1920 | in |  |  | yes |
| `interview_board_room` | 1920 | in | yes | chair | yes |
| `patra_dekha_drawing_room` | 1920 | in | yes | sofa | yes |
| `bachelor_mess_room` | 1920 | in | yes | bed chair | yes |
| `lively_restaurant` | 1920 | in |  | chair |  |
| `waj_mahfil` | 3840 | out |  | chair |  |
| `image` | 1920 | out |  |  |  |
| `custom` | 1920 | out |  |  |  |
<!-- /AUTO:table -->

## Horror / Mystery / Vintage Locations (Visual Guide)
| type | mood & key elements |
|---|---|
| `dawn_banyan_mud_house` | 3840px wide panoramic dawn shot for `drone_pan`: misty dawn glow, dense bamboo grove, centuries-old banyan tree with swaying aerial roots shading an old thatched mud house with veranda lantern, clay pitcher, and drifting morning fog. |
| `bamboo_banyan_veranda` | Dense misty bamboo grove, giant centuries-old banyan tree with swaying aerial roots, blue-grey foggy sky; foreground veranda pillar with swaying hurricane lantern and dry bamboo leaves. |
| `mossy_graveyard_fog` | Four moss-covered masonry graves in a row, empty human-sized dark damp burnt-ash bare patch (no grass) on the west/left corner, drifting low ground fog. |
| `ruined_mud_pit` | Crumbling mud wall ruins, 5-foot dark damp pit, thick terracotta/clay lid slid aside, curling greenish-grey rotten vapor rising from the pit. |
| `old_partition_room_mirror` | Old wooden plank partition room, bed with draped mosquito net, deep corner shadows, antique wooden-framed wall mirror with aged stains/smudges in the corners. |
| `old_archive_study` | Tall wooden almirah packed with old books & paper stacks, grilled window with slanted morning sunbeams, animated floating dust motes, old wooden study table. |
| `ritual_mud_chamber` | Deep sepia & crimson mud chamber, floor geometric yantra-mandala diagram, four flickering corner clay oil lamps (`মাটির প্রদীপ`), drifting incense smoke & subtle blood splatters. |
