const SANS = '800 34px Arial, sans-serif', WIDE = '900 30px "Arial Black", Arial, sans-serif', SERIF = '700 36px Georgia, serif',
  SLANT = 'italic 700 38px Georgia, serif', SCRIPT = '700 48px "Snell Roundhand", "Brush Script MT", cursive',
  ROUND = '700 38px "Arial Rounded MT Bold", Arial, sans-serif', TYPE = '700 33px "Courier New", monospace', SLIM = '900 42px Impact, sans-serif';

// name on the sign, word on the blade sign, font, colours (sign, letters, woodwork, wall inside), how the window is
// filled (shop-displays.js), what is in it (shop-goods.js), the big shape on the front (shop-shapes.js), and the
// picture on its blade sign
const SHOP_KINDS = [
  ['FRITUUR', 'FRIET', ROUND, 0xf2c21a, 0xb3131b, 0xb3131b, 0xf4e3b0, 'counter', 'fries fries hotdog burger fries drink', 'fries', '🍟'],
  ['Chocolatier', 'PRALINES', SCRIPT, 0x3a1d12, 0xe8c27a, 0x4a2616, 0xe9d2b4, 'treats', 'chocolate gift bonbons chocolate berry bonbons', 'bonbon', '🍫'],
  ['PIZZA', 'PIZZA', SLANT, 0xc4161c, 0xfff1d6, 0x1c6b3a, 0xd99a5b, 'counter', 'pizza pizza slice drink pizza tomato', 'slice', '🍕'],
  ['Trattoria', 'PASTA', SCRIPT, 0x1d5a34, 0xfff3dc, 0x7d1b1b, 0xc98a56, 'tables', 'pasta wineglass pizza redwine pasta wineglass', null, '🍝'],
  ['WAFFLES & SHAKES', 'WAFFLES', ROUND, 0xf6d9a0, 0x6b3714, 0x8a4b20, 0xf4d9b0, 'counter', 'waffle waffle berry waffle banana sundae', 'waffle', '🧇'],
  ['Gelato', 'GELATO', SCRIPT, 0xf49ab4, 0xffffff, 0x7fd1c0, 0xfde4ea, 'counter', 'sundae cone sundae sundae cone sundae', 'cone', '🍨'],
  ['DONUT CORNER', 'DONUTS', ROUND, 0xf062a4, 0xffffff, 0x5a2e1c, 0xffd6e8, 'treats', 'donut chocodonut coffee donut chocodonut cupcake', 'donut', '🍩'],
  ['BARBER SHOP', 'BARBER', SERIF, 0x14233f, 0xf4efe2, 0x8f1a1e, 0xa9b4bd, 'pieces', 'chair pole mirror chair snakeplant', 'pole', '💈'],
  ['OPTICIAN', 'OPTICAL', SANS, 0xe9eef0, 0x12384f, 0x2a6f8e, 0xe6eef0, 'shelves', 'glasses shades succulent glasses mirror shades', 'glasses', '👓'],
  ['DENTIST', 'DENTAL', SANS, 0x2aa7b8, 0xffffff, 0xe6f1f2, 0xdff0f2, 'pieces', 'tooth toothbrush orchid tooth snakeplant', 'tooth', '🦷'],
  ['Flowers', 'FLOWERS', SCRIPT, 0x2c5a3a, 0xf7e9ef, 0x2f5d3f, 0xd5e2cb, 'garden', 'bouquet tulips violets orchid sunflowers fern daisies bouquet', 'flower', '💐'],
  ['GREEN GROCER', 'FRUIT', ROUND, 0x2f7d32, 0xfff6c8, 0x23521f, 0xc9d9a5, 'crates', 'apple orange lemon banana grapes broccoli tomato melon kiwi pear', null, '🍎'],
  ['FISH MARKET', 'FISH', SLIM, 0x0f4c81, 0xffffff, 0x9fc4d6, 0xcfe4ec, 'crates', 'fish shrimp lobster redfish crab mackerel', 'fish', '🐟'],
  ['BAKERY', 'BAKERY', SLANT, 0x5d3a1c, 0xf6dba6, 0x7b4c22, 0xf0d4a2, 'shelves', 'loaf baguette croissant pretzel bagel loaf', 'pretzel', '🍞'],
  ['COFFEE HOUSE', 'COFFEE', SERIF, 0x2b1a12, 0xeed9b9, 0x3b2417, 0x9a7350, 'tables', 'coffee croissant latte succulent cakeslice monstera coffee', 'cup', '☕'],
  ['BURGERS & SHAKES', 'BURGERS', SLIM, 0xe2461f, 0xffe08a, 0x26211f, 0xf1b24a, 'counter', 'burger fries drink burger burger sundae', 'burger', '🍔'],
  ['SUSHI BAR', 'SUSHI', SANS, 0x15161a, 0xf04a3a, 0x2a1f1a, 0x7d5a3e, 'counter', 'nigiri bento maki bonsai shrimp nigiri maki', null, '🍣'],
  ['NOODLE KITCHEN', 'NOODLES', ROUND, 0xa81c1c, 0xffd75e, 0x35100e, 0xb8552c, 'tables', 'noodles dumplings noodles noodles lantern noodles', null, '🍜'],
  ['TAQUERIA', 'TACOS', WIDE, 0x1fa6a0, 0xffe45c, 0xe2543b, 0xf3a54a, 'counter', 'taco burrito taco avocado chili taco', null, '🌮'],
  ['CANDY SHOP', 'CANDY', ROUND, 0x8d3fc4, 0xffe14d, 0xff6fae, 0xffd9ec, 'shelves', 'sweets lollipop gumballs teddy lollipop chocolate', 'lollipop', '🍬'],
  ['TOY BOX', 'TOYS', ROUND, 0xffcb1f, 0xd6232b, 0x1f62c4, 0xbfe3ff, 'shelves', 'teddy train rocket robot toycar blocks dino', 'blocks', '🧸'],
  ['GUITARS & DRUMS', 'MUSIC', SLIM, 0x1a1a1d, 0xff8c1a, 0x3a1c12, 0x7c3b26, 'hanging', 'guitar violin redguitar banjo sax drum', 'guitar', '🎸'],
  ['VINYL RECORDS', 'VINYL', WIDE, 0xf2ebdc, 0x1a1a1a, 0xd3432b, 0xc9803e, 'shelves', 'record album headphones record radio player', 'disc', '💿'],
  ['OLD BOOKS', 'BOOKS', SERIF, 0x19402f, 0xe4c57e, 0x4e2f1a, 0x6f4a2b, 'books', 'bookpile openbook candle book fern', 'book', '📚'],
  ['COMICS', 'COMICS', SLIM, 0xffd400, 0x111111, 0xe0231f, 0x2f7fd0, 'posters', 'figure comic robot comic2 dino comic3', null, '💥'],
  ['ARCADE', 'ARCADE', WIDE, 0x1b0f3a, 0x37f0e0, 0xff2fa0, 0x3a1b7a, 'pieces', 'arcade arcade robot arcade teddy', null, '👾'],
  ['PET SHOP', 'PETS', ROUND, 0x36a3dc, 0xffffff, 0xf08a24, 0xd8efc8, 'pieces', 'puppy kitten aquarium bunny birdcage aquarium', 'bone', '🐶'],
  ['SNEAKERS', 'KICKS', SLIM, 0xffffff, 0x111111, 0x111111, 0xd9dde0, 'shelves', 'sneaker bluesneaker boot whitesneaker shoebox', null, '👟'],
  ['HATS & CAPS', 'HATS', SERIF, 0x3e2f27, 0xefdcb8, 0x6d4a32, 0xb79a78, 'shelves', 'tophat sunhat cap bowler cap', 'hat', '🎩'],
  ['Bridal', 'BRIDAL', SCRIPT, 0xf6eef0, 0xa06f7c, 0xe7d3d6, 0xf7ecee, 'pieces', 'gown bouquet gown ring', null, '💍'],
  ['JEANS & CO', 'JEANS', WIDE, 0x21406b, 0xf2b45a, 0x1b2c45, 0x9fb1c6, 'hanging', 'jeans jacket darkjeans tee dress jeans', null, '👖'],
  ['JEWELLER', 'GOLD', SERIF, 0x10131c, 0xd9b45a, 0x20242f, 0x2f3850, 'treats', 'ring gems necklace crown ring watch', 'diamond', '💎'],
  ['CLOCKS & WATCHES', 'CLOCKS', SERIF, 0x3b1f16, 0xf0d28a, 0x5a3321, 0x8c6142, 'posters', 'longclock alarm watch clock alarm', 'clock', '⏰'],
  ['HARDWARE', 'TOOLS', SLIM, 0xd8391e, 0xffffff, 0x2b2b2d, 0xc4b89a, 'hanging', 'hammer wrench saw screwdriver drill paint', 'hammer', '🔨'],
  ['KEYS & LOCKS', 'KEYS', SANS, 0xf0b81c, 0x1a1a1a, 0x232323, 0xb8a888, 'hanging', 'key padlock silverkey key safe silverkey', 'key', '🔑'],
  ['BIKE SHOP', 'BIKES', WIDE, 0x118a55, 0xffffff, 0x1c1d1f, 0xd7dcc8, 'pieces', 'bicycle helmet bicycle kickscooter', 'wheel', '🚲'],
  ['PHARMACY', 'PHARMACY', SANS, 0xf3f7f3, 0x0e8a4a, 0x0e8a4a, 0xe4f2e8, 'shelves', 'pills lotion plasters soap medicine toothbrush', 'cross', '💊'],
  ['LAUNDROMAT', 'LAUNDRY', ROUND, 0x59b7e6, 0xffffff, 0xf2f5f7, 0xcfe8f4, 'washers', 'basket shirt sock basket', null, '🧺'],
  ['Nail Salon', 'NAILS', SCRIPT, 0xd8347f, 0xffffff, 0x8d1d55, 0xf8cfe0, 'shelves', 'polish redpolish orchid lipstick lilacpolish lotion', null, '💅'],
  ['CHEESE SHOP', 'CHEESE', SLANT, 0xf5b91f, 0x4c2c0c, 0x7a4a18, 0xf0d08a, 'shelves', 'cheese cheesewheel baguette cheese grapes cheesewheel', 'cheese', '🧀'],
  ['CORNER BAR', 'BAR', SERIF, 0x3d1f0f, 0xf4c65a, 0x2b160b, 0x6d4020, 'tables', 'beer beer pretzel beer cocktail beer', 'beer', '🍺'],
  ['LAMPS & LIGHT', 'LAMPS', SANS, 0x22262b, 0xffd98a, 0x3a3f46, 0x55483a, 'hanging', 'bulb lantern shade tablelamp globe lantern snakeplant', null, '💡'],
  ['BUTCHER', 'MEAT', SLIM, 0x8e1418, 0xffffff, 0xf3ece2, 0xf1e3da, 'hanging', 'steak ham sausages steak roast ham', null, '🥩'],
  ['PLANT JUNGLE', 'PLANTS', ROUND, 0x1f5b3b, 0xd8f2a0, 0x4b3420, 0xa9c79a, 'garden', 'monstera cactus fern snakeplant palm succulent orchid plant bonsai', 'cactus', '🪴'],
  ['PARTY STORE', 'PARTY', ROUND, 0xff5a36, 0xffffff, 0x4b36c9, 0xffe89a, 'hanging', 'balloon blueballoon mask goldballoon pinata partyhat', null, '🎈'],
  ['CAMERAS', 'PHOTO', TYPE, 0x202226, 0xf3f3f0, 0xc23a2b, 0x8f979c, 'shelves', 'camera browncamera film succulent camera telescope', null, '📷'],
  ['NEIGHBORHOOD DELI', 'DELI', SANS, 0x173a6b, 0xffe27a, 0x9c1c1c, 0xd8c8a0, 'shelves', 'tin sandwich juice cookies beans milk popcorn', null, '🥪'],
  ['All Night Diner', 'DINER', SCRIPT, 0xc9d2d8, 0xc4161c, 0xb8c2c8, 0x7fc4c0, 'tables', 'pancakes coffee burger pie egg drink', 'cup', '🥞'],
  ['Jazz Club', 'JAZZ', SCRIPT, 0x14101f, 0x6fb4ff, 0x2a1838, 0x4a2350, 'pieces', 'piano trumpet sax drum', 'sax', '🎷'],
  ['PAWN SHOP', 'PAWN', SLIM, 0x1c1c1e, 0xffc62e, 0x7a1214, 0x8d7a55, 'shelves', 'ring guitar watch television trumpet coins camera', 'pawn', '💰'],
  ['BAGELS & LOX', 'BAGELS', ROUND, 0xe9d3a4, 0x3a2312, 0x1f3a5c, 0xe6cfa0, 'counter', 'bagel bagel redfish bagel coffee bagel', 'bagel', '🥯'],
  ['BODEGA 24 HOURS', 'BODEGA', SLIM, 0xf2c417, 0xc4161c, 0x1b6a3c, 0xe3d9b0, 'crates', 'banana soda chocolate rolls eggs orange potato bagel juice popcorn', null, '🛒'],
  ['HOT DOGS', 'HOT DOGS', WIDE, 0x1f3f94, 0xffd23c, 0xc4161c, 0xf4d58a, 'counter', 'hotdog hotdog pretzel hotdog drink hotdog', 'hotdog', '🌭'],
  ['99 CENT STORE', '99 CENT', SLIM, 0xe0231f, 0xffee3a, 0x1f49b0, 0xf3efe2, 'crates', 'sponge teddy bucket gift sock candle toothbrush rolls umbrella blueballoon', null, '🏷️'],
  ['STEAKHOUSE', 'STEAKS', SERIF, 0x2a0f0d, 0xe6b566, 0x3a1a12, 0x6a3426, 'tables', 'steak wineglass steak cocktail potato redwine', null, '🥩'],
  ['WINE BAR', 'WINE BAR', SCRIPT, 0x35101f, 0xf3dcae, 0x4a2a18, 0x6b2b35, 'tables', 'wineglass redwine cheese wineglass whitewine grapes', null, '🍷'],
  // From here on only where the tourists come
  ['BIG APPLE GIFTS', 'SOUVENIRS', SLIM, 0xd8202a, 0xffffff, 0x1f49b0, 0xf4f0e4, 'crates', 'statue snowglobe citytee mug yellowcab statue teddy snowglobe cap citytee', 'statue', '🗽'],
  ['SOUVENIR CITY', 'GIFTS', WIDE, 0x1c56b8, 0xffe14a, 0xd8202a, 0xf1ead2, 'hanging', 'citytee statue citytee snowglobe mug yellowcab', 'statue', '🎁'],
  ['STARDUST THEATRE', 'THEATRE', SERIF, 0x5c0f1e, 0xf4cf73, 0x2a0b12, 0x7a1c28, 'posters', 'mask playbill gown tophat mask playbill', 'star', '🎭'],
  ['SHOW TICKETS', 'TICKETS', WIDE, 0xc8102e, 0xffffff, 0x1c1d22, 0xf0d9c8, 'posters', 'ticket playbill mask ticket popcorn', 'star', '🎟️'],
  ['SNEAKER TEMPLE', 'FLAGSHIP', WIDE, 0xf4f5f3, 0x111215, 0x111215, 0xdadfe4, 'treats', 'sneaker whitesneaker bluesneaker sneaker boot', null, '👟'],
  ['CANDY PALACE', 'CANDY', ROUND, 0xff4f9a, 0xfff6c8, 0x3aa6c9, 0xffd9ea, 'treats', 'lollipop sweets gumballs chocolate lollipop cupcake', 'lollipop', '🍭'],
  ['MEGA TOYS', 'TOYS', ROUND, 0x1f8fd6, 0xffffff, 0xf0b81c, 0xcfe9f7, 'crates', 'robot teddy dino rocket train kite blocks robot', 'blocks', '🤖'],
  ['FASHION HOUSE', 'FASHION', SERIF, 0x141416, 0xf3f1ec, 0x141416, 0xe9e4dc, 'pieces', 'dress gown jacket shades', null, '👗']
].map(([name, blade, font, sign, ink, wood, wall, layout, goods, shape, icon]) =>
  ({ name, blade, font, sign, ink, wood, wall, layout, goods: goods.split(' '), shape, icon }));

// At most 64: their signs share one picture of 8192 px high
const SWATCHES = ['sign', 'ink', 'wood', 'wall'];
const kindOf = (pick) => Math.floor(pick * SHOP_KINDS.length);
const USUAL = SHOP_KINDS.length - 8, FOR_TOURISTS = 0.55; // share of the shops at the famous places
// The namePick of a shop. pick, luck: 0..1; famous: among the tourists
function kindPick(pick, luck, famous) {
  const kind = famous && luck < FOR_TOURISTS ? USUAL + Math.floor(luck / FOR_TOURISTS * 8) : Math.floor(pick * USUAL);
  return (kind + 0.5) / SHOP_KINDS.length;
}

// Which end of its front a shop has its door, and (0..1) what its frames are made of, from its seed (whole, 0..999).
// The shader works out the same: over a prime no seed comes near a boundary, where float maths could differ
const DOOR_SPACE = 1.42; // m a door takes at its end
const DOOR_STEP = 619 / 1009, FRAME_STEP = 757 / 1009;
const doorRight = (seed) => (seed * DOOR_STEP) % 1 >= 0.5;
const frameStyle = (seed) => (seed * FRAME_STEP) % 1;

export { SHOP_KINDS, SWATCHES, kindOf, kindPick, DOOR_SPACE, DOOR_STEP, FRAME_STEP, doorRight, frameStyle };
