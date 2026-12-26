/**
 * A picture for words that name one clear, visible thing. These are emoji: they
 * come with every device, weigh nothing and work offline. Chosen by hand for
 * the meaning the library gives, so a word without a fitting one has none.
 */
const NOUNS = Object.fromEntries(`
airport 🛫|baby 👶|backpack 🎒|bag 👜|bandage 🩹|bathroom 🛁|battery 🔋|beach 🏖️|bed 🛏️|bedroom 🛏️|bicycle 🚲|bird 🐦|birthday 🎂|book 📖|bowl 🥣|box 📦|boy 👦|bread 🍞|bridge 🌉|broom 🧹|bucket 🪣|bus 🚌|butter 🧈
cake 🍰|car 🚗|cat 🐈|chair 🪑|cheese 🧀|chocolate 🍫|clock 🕰️|cloud ☁️|coffee ☕|compass 🧭|computer 💻|cup ☕|desert 🏜️|dessert 🍨|dictionary 📖|doctor 🧑‍⚕️|dog 🐕|door 🚪|dress 👗|ear 👂|egg 🥚|email 📧|envelope ✉️|eye 👁️
factory 🏭|family 👪|ferry ⛴️|finger ☝️|flower 🌼|foot 🦶|football ⚽|forest 🌲|fuel ⛽|garden 🏡|gift 🎁|girl 👧|glasses 👓|grandfather 👴|grandmother 👵|hand ✋|hat 👒|headset 🎧|heart ❤️|helmet ⛑️|hiking 🥾|hospital 🏥|hotel 🏨|house 🏠
insect 🐜|island 🏝️|jacket 🧥|juice 🧃|key 🔑|knife 🔪|ladder 🪜|laboratory 🧪|leg 🦵|lightning ⚡|luggage 🧳|magazine 📰|man 👨|map 🗺️|meat 🥩|medicine 💊|milk 🥛|mirror 🪞|money 💰|mountain ⛰️|mouth 👄|music 🎵|night 🌙|nose 👃
password 🔑|pedestrian 🚶|phone 📱|plate 🍽️|police officer 👮|present 🎁|puddle 💧|rain 🌧️|rainforest 🌴|receipt 🧾|recycling ♻️|rice 🍚|river 🏞️|road 🛣️|salad 🥗|salt 🧂|sandwich 🥪|school 🏫|sea 🌊|ship 🚢|shirt 👕|shoes 👞|shopping cart 🛒
sneeze 🤧|snow ❄️|soup 🍲|spoon 🥄|stairs 🪜|storm ⛈️|suitcase 🧳|sun ☀️|sunscreen 🧴|surprise 😮|tea 🍵|teacher 🧑‍🏫|tent ⛺|thermometer 🌡️|tooth 🦷|train 🚆|tree 🌳|trousers 👖|vaccine 💉|vegetable 🥕|waiter 🤵|watch ⌚|water 💧|wind 🌬️|window 🪟|woman 👩|world 🌍
`.trim().split(/[|\n]/).map((entry) => { const at = entry.lastIndexOf(' '); return [entry.slice(0, at), entry.slice(at + 1)]; }));

/** @returns {string|undefined} */
export const pictureOf = ({ displayWord, partOfSpeech }) => (partOfSpeech === 'Noun' && Object.hasOwn(NOUNS, displayWord.toLowerCase()) ? NOUNS[displayWord.toLowerCase()] : undefined);
export const pictured = Object.keys(NOUNS);
