# Environment design (`engine/envs.js`)

## 1. Location spec & fields
Every location in `screenplay.json` -> `locations` follows this schema:

```jsonc
{
  "id": "bari",
  "name": "মাটির ঘর ও উঠান",
  "type": "village_home",
  "time": "golden",         // morning | day | golden | dusk | night
  "weather": "clear",       // clear | rain | fog
  "extras": ["tree", "haystack", "hens"],
  "sign": "চায়ের দোকান",   // custom board text (tin_house, school, tea_stall, market, hospital, corridor, cafe...)
  "board": "আজকের পড়া",     // blackboard title (classroom)
  "board2": "পঞ্চম শ্রেণি",   // blackboard subtitle (classroom)
  "wall": "#c98a52"         // wall colour override (courtyard, kitchen, blank, or room tinting)
}
```

Additional optional spec knobs supported by classic rooms (`room`, `north_room`):
- `clock`: `[hour, minute]` (e.g. `[23, 30]`) — wall clock time.
- `doorOpen`: `0..1` (fraction open; `1` = open).
- `lantern`: `true | false` — controls table/lantern glow in `room` / `north_room` at night.

---

## 2. Built-in realism, lighting & depth features
All **165** location types in `engine/envs.js` automatically render multi-layer flat-2D depth while keeping the `#2b211b` outline aesthetic:
- **Atmospheric Sky & Parallax:** Wide (`3840px`) outdoor scenes apply camera-linked horizon parallax (`0.22×`), sun/moon radial glow, drifting clouds (`morning`/`day`/`golden`/`dusk`), flying birds (`morning`/`golden`), twinkling stars (`night`), hazy horizon ridge, and **`midParallax`** mid-ground depth layers (`village_home`, `river`, `pond`, `city_street` skylines).
- **Grounded Shadows, Water/Floor Reflections & Rim Light:** Furniture (`sofa`, `bed`, `table`, `chair`, `plantPot`, `shelf`, `floorLamp`), outdoor props (`tree`, `bench`, `rickshaw`, `bicycle`, `car`, `tube_well`, `haystack`), and actors cast time-shifted ground contact shadows (`shadowVec`). Water scenes (`river`, `pond`, `ferry_ghat`, `fish_farming_ghat`, `gher_embankment`, `lakeside_walkway`, `sea_beach`), rain scenes, and glossy indoor floors (`modern_living_room`, `office_lobby`, `modern_cafe`, `fine_dining`, `modern_pharmacy`, `airport_terminal`) render softly clipped `<clipPath>` character reflections below their feet, paired with directional character rim lighting.
- **Window Light, Particles & Animated Props:** `winBox` windows render soft sunbeams with floating dust motes and gently swaying curtains. Built-in `particles` (`dust`, `leaves`, `petals`, `smoke`, `embers`, `fireflies`, **`snow`**, **`steam`**, or `particles: [...]` / `false`) animate smoothly. Built-in scenes also animate rotating `ceiling_fan`s, swaying `tea_stall` bulbs, passing `car`/`rickshaw` wheels, bubbling `pot_boil`, `tap_drip`, `floating_lotus`, `butterfly_orbit`, `flag_wave`, `traffic_signal`, `street_lamp_moths`, `wall_clock_tick`, and `monitor_code` — plus **42** summonable dynamic props in `engine/anim_props.js`.
- **Camera Depth, Color Grading & Room Acoustics:** `close`, `extreme`, and `ots` shots apply DoF background/foreground blur (`dof: "off" | "soft" | "strong"`). Scenes support 5 color `grade` presets (`vintage_sepia`, `cool_thriller`, `golden_drama`, `noir_mono`, `vibrant_morning`) and automatic `acoustics` room reverb/EQ (`indoor`, `hall`, `street`, `outdoor`).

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

## 4. Extended environments (141)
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
- **Animals (all 114 species from `engine/animals.js`, plus `hens`/`ducks` pairs):** e.g. `cow`, `goat`, `hens`, `ducks`, `dog`, `cat`, `crow`, `buffalo`, `horse`, `ox`, `sheep`, `lion`, `tiger`, `elephant`, `giraffe`, `zebra`, `deer`, `monkey`, `rabbit`, `magpie`, `kingfisher`, `peacock`, `owl`, `eagle`, `parrot`, `flamingo`, `swan`, `frog`, `cobra`, `turtle`, `hilsa`, `dolphin`, `whale`, `bee`, `butterfly`, `mosquito`, `fly`, `cockroach`, `ant`, `spider` (see `references/character-design.md` §2 for all 114).
- **Props (`P.*` in `envs.js`):** `tube_well`, `clothesline`, `haystack`, `tree`, `banana`, `coconut`, `bicycle`, `rickshaw`, `car`, `boat`, `bench`, `lamp_post`, `ceiling_fan`, plus **42 dynamic stage props** from `engine/anim_props.js` (`pot_boil`, `tap_drip`, `tv_flicker`, `wall_clock_tick`, `flag_wave`, `floating_lotus`, `ecg_monitor`, `iv_drip`, `traffic_signal`, `kite_fly`, `lantern_swing`, etc.).

---

## 8. Visual realism & contrast checklist
1. **Wall vs Outfit Separation:** Avoid dressing leads in `#c98a52` / `#d9b35c` mud tones in `courtyard` / `village_home`, or pure dark `#1f1d22` tops in unlit `night` rooms.
2. **Keep `extras` Intentional (1–3 max):** Overcrowding `extras` distracts from dialogue; choose props that serve the story (`haystack` + `cow` for poverty/farming, `bicycle` for student/errand, `lamp_post` for night walk).
3. **Match `weather` to `mood`:** Don't put `weather: "rain"` on cheerful upbeat `happy` scenes unless using comedy/irony; `golden` + `clear` elevates warm family endings.
4. **Use Beat Lighting Controls:** Pair `lamp_on` when entering a dark `room`/`modern_living_room`, or `day_to_night` during a slow `pull` shot to signal passage of time inside one continuous scene.
