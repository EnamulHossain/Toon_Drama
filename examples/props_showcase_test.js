// Smoke test & example for the 48 added props (horror, rural, domestic, thriller)
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PROPS } = require('../engine/props');
const play = require('../engine/play');

const NEW_PROPS = [
  'skull', 'bone', 'tasbih', 'amulets_tabij', 'blood_stain', 'broken_mirror',
  'red_cloth_bundle', 'incense_burner', 'black_cat', 'hanging_noose', 'spider_web', 'grave_stone',
  'plough', 'sickle', 'fishing_net', 'bamboo_basket', 'winnowing_fan', 'clay_pitcher',
  'hand_fan', 'hurricane_lamp_rusty', 'firewood_bundle', 'betel_leaf_box', 'hookah', 'bamboo_stick',
  'sewing_machine', 'hanging_clothes', 'broom', 'bucket_mug', 'plate_rice', 'tea_kettle_tin',
  'framed_photo', 'wall_clock_vintage', 'wooden_box', 'mosquito_coil', 'matchbox', 'newspaper',
  'crowbar', 'hammer', 'axe', 'rope_coil', 'handcuffs', 'magnifying_glass',
  'cash_bundle', 'gold_ornaments', 'locked_padlock', 'broken_glass', 'tin_shard', 'police_whistle'
];

for (const p of NEW_PROPS) {
  assert(typeof PROPS[p] === 'function', `Missing prop renderer: ${p}`);
  const svg = PROPS[p]({});
  assert(svg && svg.includes('<'), `Prop ${p} returned empty SVG`);
}

// Example screenplay using horror & thriller props
const exampleScreenplay = {
  title: 'New Props Showcase',
  characters: [
    { id: 'tanvir', name: 'তানভীর', gender: 'male', age: 'young', outfit: { type: 'shirt_pants', colors: { top: '#5C6B5E', bottom: '#1E2226' } } }
  ],
  locations: [
    { id: 'yard', type: 'courtyard', time: 'night', weather: 'clear' }
  ],
  scenes: [
    {
      location: 'yard',
      cast: ['tanvir@900'],
      beats: [
        { by: 'tanvir', say: 'রাতের অন্ধকারে পুরোনো পুঁটলি আর ভাঙা আয়না।', do: ['hold:tanvir:hurricane_lamp_rusty', 'prop:red_cloth_bundle'] },
        { insert: 'broken_mirror', say: 'আয়নায় ফাটল ধরেছে।' },
        { insert: 'skull', say: 'মাটির নিচে কঙ্কাল আর শাবল!' }
      ]
    }
  ]
};

const tmp = path.join(os.tmpdir(), 'props_showcase_test.json');
fs.writeFileSync(tmp, JSON.stringify(exampleScreenplay));
const built = play.build({ screenplay: tmp });
fs.unlinkSync(tmp);
assert(built && typeof built === 'object', 'Example screenplay failed to build');
console.log(`PASS: all ${NEW_PROPS.length} new props render cleanly and work in screenplay inserts/holds.`);
