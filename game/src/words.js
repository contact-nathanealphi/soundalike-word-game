// words.js — the homophone sets SOUNDALIKE plays with. Every set is
// words that sound the same but are spelled differently and mean
// different things. Each word carries a short meaning clue and a
// sentence with a blank, so a round can ask for exactly one spelling.
// Each set also carries a difficulty tier (1 easy, 2 medium, 3
// tricky) so a game can ramp up instead of dealing at random.
// Written for this game; homophone pairs are plain English facts,
// checked to sound identical in common accents (near-misses whose
// stress or vowels differ, like desert/dessert, are left out, as
// are dialect-dependent spellings like check/cheque, where both
// spellings are right somewhere, and pairs only some accents
// merge, like root/route). Every sentence is written so
// only its own spelling can fill the blank — in the sentence-only
// rounds the sentence alone must decide.

"use strict";

// Classic script (no modules): index.html loads words.js, then
// engine.js, then ui.js, so the game also plays opened straight
// from disk (file://), where ES module imports are blocked
// (round-14 audit: the module build showed a dead placeholder
// page from disk while main.ts promised it plays offline).
const SETS = [
  // ---- tier 1: everyday pairs most players have met ----
  { sound: "SEA", tier: 1, words: [
    { w: "sea", clue: "the salt water that covers the earth", sentence: "The ship sailed across the ___." },
    { w: "see", clue: "to look with your eyes", sentence: "I can ___ the mountains from here." },
  ] },
  { sound: "SUN", tier: 1, words: [
    { w: "sun", clue: "the star that lights our days", sentence: "The ___ rises in the east." },
    { w: "son", clue: "a boy child of his parents", sentence: "Their ___ just turned ten." },
  ] },
  { sound: "BEE", tier: 1, words: [
    { w: "bee", clue: "an insect that makes honey", sentence: "A ___ buzzed around the hive." },
    { w: "be", clue: "to exist or happen", sentence: "Let it ___." },
  ] },
  { sound: "EYE", tier: 1, words: [
    { w: "eye", clue: "the part of the body you see with", sentence: "Dust got in her ___." },
    { w: "I", clue: "the word you use for yourself", sentence: "___ am ready when you are." },
    { w: "aye", clue: "a yes vote", sentence: "The motion passed: the ___ votes beat the nays." },
  ] },
  { sound: "TOO", tier: 1, words: [
    { w: "to", clue: "toward a place or person", sentence: "We walked ___ the park." },
    { w: "too", clue: "also, or more than enough", sentence: "The soup is ___ hot for lunch." },
    { w: "two", clue: "the number after one", sentence: "She has ___ cats." },
  ] },
  { sound: "BY", tier: 1, words: [
    { w: "by", clue: "next to, or done through someone", sentence: "The cat sat ___ the fire." },
    { w: "bye", clue: "a short word for goodbye", sentence: "She waved and said ___." },
    { w: "buy", clue: "to get something in exchange for money", sentence: "I need to ___ milk today." },
  ] },
  { sound: "WEEK", tier: 1, words: [
    { w: "week", clue: "seven days in a row", sentence: "We leave in one ___." },
    { w: "weak", clue: "not strong", sentence: "His arms felt ___ after the climb." },
  ] },
  { sound: "WON", tier: 1, words: [
    { w: "won", clue: "came first, in the past", sentence: "Our team ___ the match." },
    { w: "one", clue: "the first number", sentence: "Only ___ ticket is left." },
  ] },
  { sound: "FOR", tier: 1, words: [
    { w: "for", clue: "intended to belong to someone", sentence: "This gift is ___ you." },
    { w: "four", clue: "the number after three", sentence: "The table has ___ legs." },
    { w: "fore", clue: "a golfer's shout of warning", sentence: "The golfer shouted ___ as his ball flew toward us." },
  ] },
  { sound: "HAIR", tier: 1, words: [
    { w: "hair", clue: "what grows on your head", sentence: "She tied her ___ in a braid." },
    { w: "hare", clue: "a fast animal like a big rabbit", sentence: "The ___ darted across the field." },
  ] },
  { sound: "MEET", tier: 1, words: [
    { w: "meet", clue: "to come together with someone", sentence: "Let us ___ at the gate at noon." },
    { w: "meat", clue: "food that comes from animals", sentence: "The dog begged for a piece of ___." },
  ] },
  { sound: "DEER", tier: 1, words: [
    { w: "deer", clue: "a forest animal with antlers", sentence: "A ___ stepped onto the path." },
    { w: "dear", clue: "loved, or a kind way to address someone", sentence: "She wrote 'My ___ Mother' at the top of the letter." },
  ] },
  { sound: "TAIL", tier: 1, words: [
    { w: "tail", clue: "the part at the back of an animal", sentence: "The dog wagged its ___." },
    { w: "tale", clue: "a story that someone tells", sentence: "Grandpa told a ___ of pirates." },
  ] },
  { sound: "NO", tier: 1, words: [
    { w: "know", clue: "to have something in your mind as fact", sentence: "I ___ the way home." },
    { w: "no", clue: "the opposite of yes", sentence: "She said ___ to a second helping." },
  ] },
  { sound: "WAITE", tier: 1, words: [
    { w: "wait", clue: "to stay until something happens", sentence: "Please ___ for me at the gate." },
    { w: "weight", clue: "how heavy something is", sentence: "The ___ of the box surprised him." },
  ] },
  { sound: "ATE", tier: 1, words: [
    { w: "ate", clue: "had food, in the past", sentence: "We ___ lunch under the tree." },
    { w: "eight", clue: "the number after seven", sentence: "The spider has ___ legs." },
  ] },
  { sound: "BLOO", tier: 1, words: [
    { w: "blew", clue: "pushed air, in the past", sentence: "The wind ___ the leaves away." },
    { w: "blue", clue: "the color of a clear sky", sentence: "She wore a ___ dress." },
  ] },
  { sound: "NOT", tier: 1, words: [
    { w: "knot", clue: "a loop tied in rope or string", sentence: "Tie a tight ___ in the rope." },
    { w: "not", clue: "a word that makes a sentence negative", sentence: "I am ___ ready yet." },
  ] },
  { sound: "MAIL", tier: 1, words: [
    { w: "mail", clue: "letters and parcels that get delivered", sentence: "The ___ arrived at noon, full of letters." },
    { w: "male", clue: "of the sex that is not female", sentence: "The ___ lion has a mane." },
  ] },
  { sound: "SEEN", tier: 1, words: [
    { w: "scene", clue: "a part of a play, or a place where something happens", sentence: "The first ___ opens in a forest." },
    { w: "seen", clue: "looked at, in the past", sentence: "Have you ___ my keys?" },
  ] },
  { sound: "SOLE", tier: 1, words: [
    { w: "sole", clue: "the bottom of a shoe, or the only one", sentence: "The ___ of his shoe was worn thin." },
    { w: "soul", clue: "the spirit inside a person", sentence: "Music feeds the ___." },
  ] },
  { sound: "TOW", tier: 1, words: [
    { w: "toe", clue: "one of the five small parts on your foot", sentence: "He stubbed his ___ on the step." },
    { w: "tow", clue: "to pull something behind you", sentence: "The truck will ___ the car away." },
  ] },
  { sound: "WOOD", tier: 1, words: [
    { w: "wood", clue: "the hard material trees are made of", sentence: "The table is made of ___." },
    { w: "would", clue: "a word for what might happen if", sentence: "I ___ help if I could." },
  ] },
  { sound: "YOR", tier: 1, words: [
    { w: "your", clue: "belonging to you", sentence: "Is this ___ coat?" },
    { w: "you're", clue: "short for 'you are'", sentence: "___ going to love this." },
  ] },
  { sound: "HOLE", tier: 1, words: [
    { w: "hole", clue: "an opening or gap in something", sentence: "There is a ___ in my sock." },
    { w: "whole", clue: "complete, with nothing missing", sentence: "He ate the ___ pizza." },
  ] },
  { sound: "BITE", tier: 1, words: [
    { w: "bite", clue: "to cut into something with your teeth", sentence: "Take a ___ of the apple." },
    { w: "byte", clue: "a unit of computer data, eight bits", sentence: "A ___ is eight bits of data." },
  ] },
  { sound: "THAIR", tier: 1, words: [
    { w: "their", clue: "belonging to them", sentence: "___ house is at the end of the street." },
    { w: "there", clue: "in that place, over yonder", sentence: "Put the box over ___." },
    { w: "they're", clue: "short for 'they are'", sentence: "___ coming to dinner tonight." },
  ] },
  { sound: "SUM", tier: 1, words: [
    { w: "some", clue: "a part of a larger amount", sentence: "May I have ___ water?" },
    { w: "sum", clue: "the total when numbers are added", sentence: "The ___ of two and three is five." },
  ] },
  { sound: "TEE", tier: 1, words: [
    { w: "tea", clue: "a hot drink made from leaves", sentence: "She poured a cup of ___." },
    { w: "tee", clue: "the small peg a golf ball sits on", sentence: "He placed the ball on the ___." },
  ] },

  { sound: "FEET", tier: 1, words: [
    { w: "feat", clue: "a brave or difficult act", sentence: "Climbing the cliff was quite a ___." },
    { w: "feet", clue: "the parts of the body you stand on", sentence: "Her ___ ached after the long walk." },
  ] },
  { sound: "FLEE", tier: 1, words: [
    { w: "flea", clue: "a tiny jumping insect", sentence: "The dog scratched at a ___." },
    { w: "flee", clue: "to run away from danger", sentence: "They had to ___ the burning house." },
  ] },
  { sound: "GRATE", tier: 1, words: [
    { w: "grate", clue: "a metal frame over a drain", sentence: "Leaves blocked the ___ in the street." },
    { w: "great", clue: "very good, or very big", sentence: "We had a ___ time at the fair." },
  ] },
  { sound: "PALE", tier: 1, words: [
    { w: "pail", clue: "a bucket", sentence: "She filled the ___ with water." },
    { w: "pale", clue: "light in color", sentence: "His face went ___ with fear." },
  ] },
  { sound: "RING", tier: 1, words: [
    { w: "ring", clue: "a circle of metal worn on a finger", sentence: "She wore a gold ___." },
    { w: "wring", clue: "to twist and squeeze out water", sentence: "Please ___ the wet towel." },
  ] },
  { sound: "SEAM", tier: 1, words: [
    { w: "seam", clue: "the line where two pieces of cloth join", sentence: "The ___ of his shirt split." },
    { w: "seem", clue: "to appear to be", sentence: "You ___ tired today." },
  ] },
  { sound: "SOAR", tier: 1, words: [
    { w: "soar", clue: "to fly high in the sky", sentence: "Eagles ___ above the cliffs." },
    { w: "sore", clue: "painful", sentence: "My legs are ___ after the run." },
  ] },
  { sound: "WHINE", tier: 1, words: [
    { w: "whine", clue: "a long, high complaining sound", sentence: "The puppy let out a ___." },
    { w: "wine", clue: "a drink made from grapes", sentence: "They poured red ___ into the glass." },
  ] },
  { sound: "HEER", tier: 1, words: [
    { w: "hear", clue: "to notice sounds with your ears", sentence: "I can ___ the birds outside." },
    { w: "here", clue: "in this place", sentence: "Come over ___ and sit down." },
  ] },
  { sound: "OW-ER", tier: 1, words: [
    { w: "hour", clue: "sixty minutes of time", sentence: "The bus leaves in one ___." },
    { w: "our", clue: "belonging to us", sentence: "We painted ___ house blue." },
  ] },
  { sound: "WHOSE", tier: 1, words: [
    { w: "who's", clue: "who is, written short", sentence: "Tell me ___ coming to dinner." },
    { w: "whose", clue: "belonging to whom", sentence: "She asked ___ coat was on the chair." },
  ] },
  { sound: "HAY", tier: 1, words: [
    { w: "hay", clue: "dried grass fed to farm animals", sentence: "The horses ate the ___ in the barn." },
    { w: "hey", clue: "a word used to greet someone", sentence: "She waved and called, ___!" },
  ] },
  { sound: "HI", tier: 1, words: [
    { w: "hi", clue: "a short greeting", sentence: "He smiled and said ___ to us." },
    { w: "high", clue: "far up, or tall", sentence: "The kite flew ___ above the trees." },
  ] },
  { sound: "IN", tier: 1, words: [
    { w: "inn", clue: "a small hotel for travelers", sentence: "The travelers rested at the ___." },
    { w: "in", clue: "inside a place", sentence: "Put the book ___ the box." },
  ] },
  { sound: "BEET", tier: 1, words: [
    { w: "beet", clue: "a dark red root vegetable", sentence: "She sliced the ___ for the salad." },
    { w: "beat", clue: "to hit again and again", sentence: "The drummer will ___ the drum loudly." },
  ] },
  { sound: "MAYN", tier: 1, words: [
    { w: "main", clue: "most important", sentence: "The ___ road leads to the city." },
    { w: "mane", clue: "long hair on a horse's neck", sentence: "The horse shook its long ___." },
  ] },
  // ---- tier 2: familiar traps that still catch careful readers ----
  { sound: "NITE", tier: 2, words: [
    { w: "knight", clue: "a soldier in armor with a sword", sentence: "The ___ rode to the castle at dawn." },
    { w: "night", clue: "the dark hours after sunset", sentence: "Stars come out at ___." },
  ] },
  { sound: "FLAU-ER", tier: 2, words: [
    { w: "flour", clue: "powder ground from wheat, for baking", sentence: "She sifted the ___ into the bowl." },
    { w: "flower", clue: "the colorful part of a plant", sentence: "A bee landed on the ___." },
  ] },
  { sound: "BRAKE", tier: 2, words: [
    { w: "brake", clue: "the pedal that stops a car", sentence: "Press the ___ before the corner." },
    { w: "break", clue: "to snap something into pieces", sentence: "Careful, you might ___ the glass." },
  ] },
  { sound: "STEEL", tier: 2, words: [
    { w: "steel", clue: "a strong metal made from iron", sentence: "The bridge is built of ___." },
    { w: "steal", clue: "to take something that is not yours", sentence: "Never ___ from a friend." },
  ] },
  { sound: "KNEW", tier: 2, words: [
    { w: "knew", clue: "was aware of, in the past", sentence: "She ___ the answer all along." },
    { w: "new", clue: "fresh, not used before", sentence: "He wore his ___ shoes." },
    { w: "gnu", clue: "a large African antelope with a beard", sentence: "The ___ grazed beside the zebras on the savanna." },
  ] },
  { sound: "PLANE", tier: 2, words: [
    { w: "plane", clue: "a machine that flies", sentence: "The ___ landed safely." },
    { w: "plain", clue: "simple, with nothing fancy", sentence: "She wore a ___ white dress." },
  ] },
  { sound: "SALE", tier: 2, words: [
    { w: "sale", clue: "selling something, often cheaper", sentence: "The shop held a winter ___." },
    { w: "sail", clue: "the cloth that catches wind on a boat", sentence: "Raise the ___ and catch the breeze." },
  ] },
  { sound: "WAIST", tier: 2, words: [
    { w: "waist", clue: "the middle part of your body", sentence: "The belt sat at her ___." },
    { w: "waste", clue: "to use something carelessly, or rubbish", sentence: "Do not ___ water." },
  ] },
  { sound: "CELL", tier: 2, words: [
    { w: "cell", clue: "a tiny room, or the smallest unit of life", sentence: "The smallest building block of a plant is a ___." },
    { w: "sell", clue: "to give something in exchange for money", sentence: "They ___ fruit at the market." },
  ] },
  { sound: "BERRY", tier: 2, words: [
    { w: "berry", clue: "a small soft fruit", sentence: "She picked a ripe ___." },
    { w: "bury", clue: "to put something under the ground", sentence: "The dog will ___ its bone." },
  ] },
  { sound: "PRAY", tier: 2, words: [
    { w: "pray", clue: "to speak to a god", sentence: "They ___ for rain." },
    { w: "prey", clue: "an animal hunted by another", sentence: "The owl swooped on its ___." },
  ] },
  { sound: "STAIR", tier: 2, words: [
    { w: "stair", clue: "one step of a staircase", sentence: "He tripped on the top ___." },
    { w: "stare", clue: "to look at something for a long time", sentence: "Do not ___ at strangers." },
  ] },
  { sound: "BORD", tier: 2, words: [
    { w: "board", clue: "a flat piece of wood", sentence: "Nail the ___ across the gap." },
    { w: "bored", clue: "feeling dull and uninterested", sentence: "The long wait made him ___." },
  ] },
  { sound: "MAYD", tier: 2, words: [
    { w: "made", clue: "built or created, in the past", sentence: "She ___ a cake from scratch." },
    { w: "maid", clue: "a person hired to clean a house", sentence: "The ___ polished the silver." },
  ] },
  { sound: "KASH", tier: 2, words: [
    { w: "cache", clue: "a hidden store of things, or stored computer data", sentence: "The browser cleared its ___." },
    { w: "cash", clue: "money in coins and notes", sentence: "He paid in ___." },
  ] },
  { sound: "BARE", tier: 2, words: [
    { w: "bare", clue: "without covering, naked", sentence: "He walked with ___ feet." },
    { w: "bear", clue: "a large strong animal", sentence: "A ___ slept in the cave." },
  ] },
  { sound: "PEACE", tier: 2, words: [
    { w: "peace", clue: "calm, with no war or fighting", sentence: "The treaty brought ___." },
    { w: "piece", clue: "a part cut from a whole", sentence: "May I have a ___ of cake?" },
  ] },
  { sound: "FAIR", tier: 2, words: [
    { w: "fair", clue: "just and equal, or a carnival", sentence: "That is not ___!" },
    { w: "fare", clue: "the price of a ride", sentence: "The bus ___ went up." },
  ] },
  { sound: "WAIR", tier: 2, words: [
    { w: "wear", clue: "to have clothes on your body", sentence: "___ a coat, it is cold." },
    { w: "where", clue: "asking about a place", sentence: "___ did you put the keys?" },
    { w: "ware", clue: "goods made for selling", sentence: "The potter sold his ___ at the market." },
  ] },
  { sound: "BRIDAL", tier: 2, words: [
    { w: "bridal", clue: "to do with a wedding", sentence: "The ___ shop sold dresses for weddings." },
    { w: "bridle", clue: "the straps used to guide a horse", sentence: "She slipped the ___ over the horse's head." },
  ] },
  { sound: "EYE-UL", tier: 2, words: [
    { w: "aisle", clue: "a passage between rows of seats or shelves", sentence: "The bride walked down the ___." },
    { w: "isle", clue: "a small island", sentence: "They sailed to a tiny ___." },
    { w: "I'll", clue: "short for 'I will'", sentence: "___ meet you at the door." },
  ] },
  { sound: "SITE", tier: 2, words: [
    { w: "cite", clue: "to quote a source as evidence", sentence: "___ your sources in the essay." },
    { w: "sight", clue: "the sense of seeing, or something seen", sentence: "Her ___ returned after the operation." },
    { w: "site", clue: "a place where something is built or happens", sentence: "The ___ of the new school is empty land." },
  ] },
  { sound: "SENT", tier: 2, words: [
    { w: "cent", clue: "one hundredth of a dollar", sentence: "Fifty times one ___ makes half a dollar." },
    { w: "scent", clue: "a smell, pleasant or not", sentence: "The ___ of roses filled the room." },
    { w: "sent", clue: "caused something to go, in the past", sentence: "She ___ the letter yesterday." },
  ] },
  { sound: "RAZE", tier: 2, words: [
    { w: "raise", clue: "to lift something up", sentence: "___ your hand if you know." },
    { w: "rays", clue: "beams of light", sentence: "The sun's ___ warmed the stones." },
    { w: "raze", clue: "to knock a building completely down", sentence: "They will ___ the old barn." },
  ] },
  { sound: "SO", tier: 2, words: [
    { w: "sew", clue: "to join cloth with needle and thread", sentence: "She will ___ the torn sleeve." },
    { w: "so", clue: "therefore, or to such a degree", sentence: "It rained, ___ we stayed home." },
    { w: "sow", clue: "to plant seeds in the ground", sentence: "Farmers ___ wheat in autumn." },
  ] },
  { sound: "VANE", tier: 2, words: [
    { w: "vain", clue: "proud of your looks, or useless", sentence: "He is too ___ to wear glasses." },
    { w: "vane", clue: "a flat blade that turns in the wind", sentence: "The weather ___ spun on the roof." },
    { w: "vein", clue: "a tube that carries blood to the heart", sentence: "A blue ___ showed on his hand." },
  ] },
  { sound: "OR", tier: 2, words: [
    { w: "oar", clue: "a pole with a flat end for rowing a boat", sentence: "Pull the ___ through the water." },
    { w: "or", clue: "a word offering a choice", sentence: "Tea ___ coffee?" },
    { w: "ore", clue: "rock that contains metal", sentence: "The mine digs iron ___." },
  ] },
  { sound: "RODE", tier: 2, words: [
    { w: "road", clue: "a hard surface for cars to travel on", sentence: "The ___ winds through the hills." },
    { w: "rode", clue: "traveled on a horse or bike, in the past", sentence: "She ___ to town at dawn." },
    { w: "rowed", clue: "moved a boat with oars, in the past", sentence: "They ___ across the lake." },
  ] },
  { sound: "TIME", tier: 2, words: [
    { w: "thyme", clue: "a herb used in cooking", sentence: "Add a sprig of ___ to the soup." },
    { w: "time", clue: "the hours and minutes passing by", sentence: "What ___ does the train leave?" },
  ] },
  { sound: "PAIN", tier: 2, words: [
    { w: "pain", clue: "a hurting feeling in the body", sentence: "He felt a sharp ___ in his knee." },
    { w: "pane", clue: "a sheet of glass in a window", sentence: "Rain ran down the window ___." },
  ] },
  { sound: "REEL", tier: 2, words: [
    { w: "real", clue: "actually existing, not imagined", sentence: "Is that a ___ diamond?" },
    { w: "reel", clue: "a spool for thread, or a film spool", sentence: "Wind the thread onto the ___." },
  ] },
  { sound: "SHOO", tier: 2, words: [
    { w: "shoe", clue: "what you wear on your foot", sentence: "Tie your ___ before you run." },
    { w: "shoo", clue: "to drive something away with a wave", sentence: "___ the cat off the table." },
  ] },
  { sound: "WAY", tier: 2, words: [
    { w: "way", clue: "a route or method of doing something", sentence: "Show me the ___ home." },
    { w: "weigh", clue: "to measure how heavy something is", sentence: "___ the flour before mixing." },
    { w: "whey", clue: "the watery liquid left when milk curdles", sentence: "The ___ drained from the cheese curds." },
  ] },
  { sound: "PAST", tier: 2, words: [
    { w: "passed", clue: "went by, or succeeded on a test", sentence: "The bus ___ without stopping." },
    { w: "past", clue: "the time before now", sentence: "In the ___, letters took weeks." },
  ] },
  { sound: "NONE", tier: 2, words: [
    { w: "none", clue: "not any, not one", sentence: "___ of the answers were right." },
    { w: "nun", clue: "a woman who lives in a religious community", sentence: "The ___ rang the chapel bell." },
  ] },
  { sound: "STAKE", tier: 2, words: [
    { w: "steak", clue: "a thick slice of beef", sentence: "He ordered a rare ___." },
    { w: "stake", clue: "a pointed post driven into the ground", sentence: "Drive a ___ to hold the tent." },
  ] },
  { sound: "SWEET", tier: 2, words: [
    { w: "suite", clue: "a set of connected rooms", sentence: "They booked the honeymoon ___." },
    { w: "sweet", clue: "tasting of sugar", sentence: "The melon was ___ and ripe." },
  ] },
  { sound: "TIDE", tier: 2, words: [
    { w: "tide", clue: "the daily rise and fall of the sea", sentence: "The ___ came in at six." },
    { w: "tied", clue: "fastened with a knot, in the past", sentence: "She ___ the boat to the post." },
  ] },
  { sound: "YOLK", tier: 2, words: [
    { w: "yolk", clue: "the yellow center of an egg", sentence: "The ___ broke in the pan." },
    { w: "yoke", clue: "a wooden bar joining two oxen", sentence: "The oxen pulled under the ___." },
  ] },
  { sound: "AIR", tier: 2, words: [
    { w: "air", clue: "the invisible gas we breathe", sentence: "Fresh ___ filled the room." },
    { w: "heir", clue: "a person who inherits property", sentence: "The ___ received the house." },
  ] },
  { sound: "BASE", tier: 2, words: [
    { w: "base", clue: "the bottom part something stands on", sentence: "The lamp has a heavy ___." },
    { w: "bass", clue: "the low-pitched guitar or voice part", sentence: "He plays ___ in the band." },
  ] },
  { sound: "BRED", tier: 2, words: [
    { w: "bread", clue: "food baked from flour and water", sentence: "She sliced the ___." },
    { w: "bred", clue: "raised animals or plants, in the past", sentence: "They ___ horses on the farm." },
  ] },

  { sound: "CUE", tier: 2, words: [
    { w: "cue", clue: "a signal to begin", sentence: "Wait for your ___ to speak." },
    { w: "queue", clue: "a line of people waiting", sentence: "The ___ for tickets stretched around the block." },
  ] },
  { sound: "EARN", tier: 2, words: [
    { w: "earn", clue: "to get money for work", sentence: "She works hard to ___ a living." },
    { w: "urn", clue: "a tall vase, often for ashes", sentence: "The ___ stood on the mantelpiece." },
  ] },
  { sound: "IDLE", tier: 2, words: [
    { w: "idle", clue: "not working or moving", sentence: "The factory stood ___ all winter." },
    { w: "idol", clue: "a statue worshipped as a god", sentence: "They bowed before the golden ___." },
  ] },
  { sound: "LEEK", tier: 2, words: [
    { w: "leak", clue: "a hole that lets liquid escape", sentence: "A ___ in the roof dripped all night." },
    { w: "leek", clue: "a long green vegetable like an onion", sentence: "She chopped a ___ for the soup." },
  ] },
  { sound: "PIER", tier: 2, words: [
    { w: "peer", clue: "to look closely", sentence: "He had to ___ through the fog." },
    { w: "pier", clue: "a platform built out over water", sentence: "Boats were tied along the ___." },
  ] },
  { sound: "PROFIT", tier: 2, words: [
    { w: "profit", clue: "money gained from selling", sentence: "The shop made a ___ this year." },
    { w: "prophet", clue: "a person who predicts the future", sentence: "The ___ warned of a coming drought." },
  ] },
  { sound: "DYE", tier: 2, words: [
    { w: "dye", clue: "coloring liquid for cloth or hair", sentence: "She used red ___ on the shirt." },
    { w: "die", clue: "to stop living", sentence: "Plants ___ without water." },
  ] },
  { sound: "SLAY", tier: 2, words: [
    { w: "slay", clue: "to kill, in old stories", sentence: "The knight rode out to ___ the dragon." },
    { w: "sleigh", clue: "a sled pulled over snow", sentence: "The ___ glided across the frozen lake." },
  ] },
  { sound: "TEEM", tier: 2, words: [
    { w: "team", clue: "a group playing or working together", sentence: "Our ___ won the game." },
    { w: "teem", clue: "to be full of moving life", sentence: "The pond will ___ with tadpoles in spring." },
  ] },
  { sound: "FLU", tier: 2, words: [
    { w: "flu", clue: "an illness with fever and aches", sentence: "Half the class stayed home with the ___." },
    { w: "flue", clue: "the pipe that carries smoke from a fire", sentence: "Smoke rose through the ___." },
    { w: "flew", clue: "traveled through the air, in the past", sentence: "The bird ___ over the roof." },
  ] },
  { sound: "HEEL", tier: 2, words: [
    { w: "heal", clue: "to get better after being hurt or sick", sentence: "The cut on his hand will ___ in a week." },
    { w: "heel", clue: "the back part of your foot", sentence: "Her shoe rubbed a blister on her ___." },
    { w: "he'll", clue: "he will, said quickly", sentence: "___ be home before dinner, he promised." },
  ] },
  { sound: "HOLY", tier: 2, words: [
    { w: "holy", clue: "sacred, connected with a god or religion", sentence: "The monks prayed over the ___ book at the altar." },
    { w: "wholly", clue: "completely, in every way", sentence: "I ___ agree with your plan." },
    { w: "holey", clue: "full of holes", sentence: "His socks were so ___ that his toes poked out." },
  ] },
  { sound: "DOO", tier: 2, words: [
    { w: "do", clue: "to perform an action", sentence: "I will ___ my homework tonight." },
    { w: "dew", clue: "tiny drops of water on grass", sentence: "The ___ covered the grass at dawn." },
    { w: "due", clue: "expected or owed at a set time", sentence: "The rent is ___ on Friday." },
  ] },
  { sound: "HAWL", tier: 2, words: [
    { w: "haul", clue: "to pull or carry something heavy", sentence: "The truck will ___ the logs away." },
    { w: "hall", clue: "a large room or passage", sentence: "The students gathered in the ___." },
  ] },
  { sound: "RAP", tier: 2, words: [
    { w: "wrap", clue: "to cover something with paper", sentence: "Please ___ the gift before the party." },
    { w: "rap", clue: "to knock quickly, or a music style", sentence: "He gave the door a quick ___." },
  ] },
  { sound: "WITCH", tier: 2, words: [
    { w: "witch", clue: "a woman in stories who casts spells", sentence: "The ___ flew over the moon." },
    { w: "which", clue: "asking about a choice", sentence: "Tell me ___ color you like best." },
  ] },
  { sound: "AIL", tier: 2, words: [
    { w: "ale", clue: "a kind of beer", sentence: "The inn served ___ in big mugs." },
    { w: "ail", clue: "to be sick or troubled", sentence: "The old dog began to ___." },
  ] },
  { sound: "BAIL", tier: 2, words: [
    { w: "bale", clue: "a big bundle of hay", sentence: "The farmer stacked each ___ in the field." },
    { w: "bail", clue: "money paid to leave jail early", sentence: "His family paid his ___." },
  ] },
  { sound: "BAWL", tier: 2, words: [
    { w: "bawl", clue: "to cry loudly", sentence: "The baby began to ___." },
    { w: "ball", clue: "a round object used in games", sentence: "She kicked the ___ over the fence." },
  ] },
  { sound: "BOR", tier: 2, words: [
    { w: "boar", clue: "a wild pig", sentence: "The ___ charged through the forest." },
    { w: "bore", clue: "to drill a deep hole", sentence: "They will ___ through the rock." },
  ] },
  { sound: "CHIL-EE", tier: 2, words: [
    { w: "chilly", clue: "a little cold", sentence: "The evening air felt ___." },
    { w: "chili", clue: "a spicy dish with beans", sentence: "We ate ___ with rice for dinner." },
  ] },
  { sound: "KREEK", tier: 2, words: [
    { w: "creek", clue: "a small stream", sentence: "The ___ ran beside the trail." },
    { w: "creak", clue: "to make a squeaking sound", sentence: "The old stairs began to ___." },
  ] },
  { sound: "DOE", tier: 2, words: [
    { w: "dough", clue: "soft flour mix for bread", sentence: "She kneaded the ___ on the table." },
    { w: "doe", clue: "a female deer", sentence: "The ___ hid with her fawn." },
  ] },
  { sound: "FUR", tier: 2, words: [
    { w: "fur", clue: "soft hair on an animal", sentence: "The cat's ___ felt warm." },
    { w: "fir", clue: "a tall evergreen tree", sentence: "The ___ stayed green all winter." },
  ] },
  { sound: "FOWL", tier: 2, words: [
    { w: "fowl", clue: "a bird kept for eggs or meat", sentence: "The farmer fed each ___ at dawn." },
    { w: "foul", clue: "dirty, or against the rules", sentence: "The referee called a ___." },
  ] },
  // ---- tier 3: the sneaky ones — three-way sets and spelling traps ----
  { sound: "PAIR", tier: 3, words: [
    { w: "pair", clue: "two of something that go together", sentence: "He bought a ___ of shoes." },
    { w: "pear", clue: "a sweet green fruit", sentence: "The ___ was ripe and juicy." },
    { w: "pare", clue: "to trim or peel with a knife", sentence: "___ the apple before you eat it." },
  ] },
  { sound: "RITE", tier: 3, words: [
    { w: "right", clue: "correct, or the opposite of left", sentence: "You got the ___ answer." },
    { w: "write", clue: "to put words on paper", sentence: "Please ___ your name here." },
    { w: "rite", clue: "a ceremony or ritual", sentence: "The ___ of spring welcomes the rain." },
  ] },
  { sound: "RAIN", tier: 3, words: [
    { w: "rain", clue: "water falling from clouds", sentence: "The ___ drummed on the roof." },
    { w: "rein", clue: "the strap a rider uses to guide a horse", sentence: "Pull the ___ to slow the horse." },
    { w: "reign", clue: "the time a king or queen rules", sentence: "During her ___, the kingdom prospered." },
  ] },
  { sound: "ALLOWED", tier: 3, words: [
    { w: "allowed", clue: "permitted to do something", sentence: "Swimming is ___ in the lake." },
    { w: "aloud", clue: "out loud, so others can hear", sentence: "Read the poem ___." },
  ] },
  { sound: "PRINCIPAL", tier: 3, words: [
    { w: "principal", clue: "the head of a school", sentence: "The ___ welcomed the students." },
    { w: "principle", clue: "a basic rule or belief", sentence: "Honesty is her first ___." },
  ] },
  { sound: "STATIONARY", tier: 3, words: [
    { w: "stationary", clue: "not moving at all", sentence: "The car stayed ___." },
    { w: "stationery", clue: "paper and envelopes for writing", sentence: "She bought new ___ for her letters." },
  ] },
  { sound: "COARSE", tier: 3, words: [
    { w: "coarse", clue: "rough in texture", sentence: "The ___ sand hurt his feet." },
    { w: "course", clue: "a path, or a set of lessons", sentence: "She took a ___ in cooking." },
  ] },
  { sound: "LED", tier: 3, words: [
    { w: "led", clue: "guided someone, in the past", sentence: "She ___ the team to victory." },
    { w: "lead", clue: "a heavy gray metal", sentence: "The pipe was made of ___." },
  ] },
  { sound: "PASTE", tier: 3, words: [
    { w: "paste", clue: "a thick soft mixture, like glue", sentence: "Spread ___ on the paper." },
    { w: "paced", clue: "walked back and forth", sentence: "He ___ the room, thinking." },
  ] },
  { sound: "WEATHER", tier: 3, words: [
    { w: "weather", clue: "rain, sun, wind and temperature outside", sentence: "The ___ turned cold overnight." },
    { w: "whether", clue: "asking if one thing or another", sentence: "I do not know ___ to go." },
    { w: "wether", clue: "a castrated male sheep", sentence: "The ___ grazed quietly with the flock." },
  ] },
  { sound: "MORNING", tier: 3, words: [
    { w: "morning", clue: "the early part of the day", sentence: "We leave in the ___." },
    { w: "mourning", clue: "grieving for someone who died", sentence: "The village was in ___." },
  ] },
  { sound: "KERN-UL", tier: 3, words: [
    { w: "kernel", clue: "the seed inside a nut or grain", sentence: "Each ___ of corn popped." },
    { w: "colonel", clue: "a senior army officer", sentence: "The ___ inspected the troops." },
  ] },
  { sound: "GER-IL-A", tier: 3, words: [
    { w: "gorilla", clue: "a very large strong ape", sentence: "The ___ beat its chest at the zoo." },
    { w: "guerrilla", clue: "a fighter in a small unofficial army", sentence: "The ___ unit ambushed the patrol from the hills." },
  ] },
  { sound: "PAL-UT", tier: 3, words: [
    { w: "palate", clue: "the roof of the mouth, or sense of taste", sentence: "The spice pleased her ___." },
    { w: "palette", clue: "a board an artist mixes colors on", sentence: "He cleaned his ___ after painting." },
    { w: "pallet", clue: "a flat wooden platform for goods", sentence: "The boxes sat on a ___." },
  ] },
  { sound: "PEEK", tier: 3, words: [
    { w: "peak", clue: "the pointed top of a mountain", sentence: "Snow covered the ___." },
    { w: "peek", clue: "to look quickly or secretly", sentence: "Do not ___ at your presents." },
    { w: "pique", clue: "to stir up interest or curiosity", sentence: "The riddle will ___ your interest." },
  ] },
  { sound: "CAP-I-TUL", tier: 3, words: [
    { w: "capital", clue: "the main city of a country", sentence: "Paris is the ___ of France." },
    { w: "capitol", clue: "the building where lawmakers meet", sentence: "The dome tops the ___." },
  ] },
  { sound: "CAR-UT", tier: 3, words: [
    { w: "carat", clue: "a unit for the weight of gems", sentence: "The gemstone weighs exactly one ___." },
    { w: "caret", clue: "a mark showing where to insert text", sentence: "Put a ___ between the words." },
    { w: "carrot", clue: "an orange root vegetable", sentence: "The rabbit nibbled a ___." },
  ] },
  { sound: "DIS-KREET", tier: 3, words: [
    { w: "discreet", clue: "careful not to attract attention", sentence: "Be ___ about the surprise." },
    { w: "discrete", clue: "separate and distinct from others", sentence: "The data falls into ___ groups." },
  ] },
  { sound: "EL-IS-IT", tier: 3, words: [
    { w: "elicit", clue: "to draw out a response", sentence: "The joke will ___ a laugh." },
    { w: "illicit", clue: "not allowed by law or rules", sentence: "They traded in ___ goods." },
  ] },
  { sound: "THROWN", tier: 3, words: [
    { w: "throne", clue: "the special chair of a king or queen", sentence: "The queen sat on her ___." },
    { w: "thrown", clue: "hurled through the air, in the past", sentence: "The ball was ___ over the fence." },
  ] },
  { sound: "VALE", tier: 3, words: [
    { w: "vale", clue: "a valley", sentence: "The river runs through the ___." },
    { w: "veil", clue: "a cloth worn over the face", sentence: "The bride lifted her ___." },
  ] },
  { sound: "WAIVE", tier: 3, words: [
    { w: "waive", clue: "to give up a right or claim", sentence: "The bank will ___ the fee, so she pays nothing." },
    { w: "wave", clue: "a moving ridge of water, or a hand greeting", sentence: "A ___ crashed on the shore." },
  ] },
  { sound: "ALTAR", tier: 3, words: [
    { w: "altar", clue: "the table used in religious ceremonies", sentence: "Candles burned on the ___." },
    { w: "alter", clue: "to change something", sentence: "We may ___ the plan tomorrow." },
  ] },
  { sound: "BAZAAR", tier: 3, words: [
    { w: "bazaar", clue: "a market with many small stalls", sentence: "Spices filled the air of the ___." },
    { w: "bizarre", clue: "very strange", sentence: "He told a ___ story about a talking fish." },
  ] },
  { sound: "BERTH", tier: 3, words: [
    { w: "berth", clue: "a bed on a ship or train", sentence: "He slept in the lower ___." },
    { w: "birth", clue: "the moment a baby is born", sentence: "The ___ of the foal happened at dawn." },
  ] },
  { sound: "CEREAL", tier: 3, words: [
    { w: "cereal", clue: "grain food eaten with milk", sentence: "She poured ___ into the bowl." },
    { w: "serial", clue: "happening in a series, one after another", sentence: "The ___ novel ran for a year in the paper." },
  ] },
  { sound: "COUNSEL", tier: 3, words: [
    { w: "council", clue: "a group chosen to govern or advise", sentence: "The town ___ voted on the new road." },
    { w: "counsel", clue: "advice, or a lawyer", sentence: "She sought ___ from her lawyer before signing." },
  ] },
  { sound: "GAMBLE", tier: 3, words: [
    { w: "gamble", clue: "to risk money on a chance", sentence: "He refused to ___ away his savings." },
    { w: "gambol", clue: "to skip and play happily", sentence: "Lambs ___ in the spring field, kicking their heels." },
  ] },
  { sound: "NAVAL", tier: 3, words: [
    { w: "naval", clue: "to do with warships and the sea", sentence: "The ___ base guarded the harbor." },
    { w: "navel", clue: "the small hollow in the middle of the belly", sentence: "The baby's ___ healed in a week." },
  ] },
  { sound: "PEDAL", tier: 3, words: [
    { w: "pedal", clue: "a lever pressed with the foot", sentence: "She pressed the ___ and the bike rolled." },
    { w: "peddle", clue: "to sell goods by traveling around", sentence: "He used to ___ pots from village to village." },
    { w: "petal", clue: "one of the colored parts of a flower", sentence: "A ___ fell from the rose." },
  ] },
  { sound: "PRAISE", tier: 3, words: [
    { w: "praise", clue: "words that say someone did well", sentence: "The teacher gave ___ for the essay." },
    { w: "prays", clue: "speaks to a god", sentence: "She ___ every night before sleep." },
    { w: "preys", clue: "hunts other animals for food", sentence: "The owl ___ on mice at dusk." },
  ] },
  { sound: "CENSER", tier: 3, words: [
    { w: "censer", clue: "a vessel for burning incense", sentence: "The priest swung the ___ and incense smoke curled upward." },
    { w: "censor", clue: "an official who cuts forbidden material", sentence: "The ___ removed two scenes from the film." },
    { w: "sensor", clue: "a device that detects movement or light", sentence: "A motion ___ switched on the porch light." },
  ] },
  { sound: "EWE", tier: 3, words: [
    { w: "ewe", clue: "a female sheep", sentence: "The ___ nursed her lamb in the pen." },
    { w: "yew", clue: "an evergreen tree with red berries", sentence: "A ___ tree shaded the old churchyard." },
    { w: "you", clue: "the person being spoken to", sentence: "___ are the winner of the raffle." },
  ] },
  { sound: "SEAS", tier: 3, words: [
    { w: "seas", clue: "oceans and large bodies of salt water", sentence: "The ship crossed rough ___ for nine days." },
    { w: "sees", clue: "notices with the eyes", sentence: "She ___ the mountain from her kitchen window." },
    { w: "seize", clue: "to grab suddenly", sentence: "___ the rope before it slips away." },
  ] },
  { sound: "WAIL", tier: 3, words: [
    { w: "wail", clue: "to cry out loudly in pain or grief", sentence: "We heard the baby ___ all night long." },
    { w: "whale", clue: "the largest sea animal, a mammal", sentence: "A blue ___ surfaced beside our boat." },
    { w: "wale", clue: "a raised ridge in woven cloth", sentence: "In corduroy, the raised lines run in neat ridges — each line is a ___." },
  ] },
  { sound: "SEAR", tier: 3, words: [
    { w: "sear", clue: "to burn the surface quickly with fierce heat", sentence: "___ the steak for one minute on each side." },
    { w: "seer", clue: "a person who claims to foresee the future", sentence: "The ___ warned the king of a coming storm." },
    { w: "sere", clue: "dry and withered, like autumn leaves", sentence: "The ___ leaves crackled under our boots." },
  ] },
  { sound: "ROOD", tier: 3, words: [
    { w: "rude", clue: "not polite, showing bad manners", sentence: "It is ___ to interrupt someone mid-sentence." },
    { w: "rued", clue: "regretted bitterly, in the past", sentence: "He ___ the day he sold the family farm." },
    { w: "rood", clue: "a carved cross or crucifix in a church", sentence: "A carved wooden ___ hung above the church door." },
  ] },
  { sound: "TOAD", tier: 3, words: [
    { w: "toad", clue: "a rough-skinned jumping animal", sentence: "The ___ hopped across the garden path." },
    { w: "towed", clue: "pulled behind a vehicle", sentence: "The truck ___ the broken car away." },
    { w: "toed", clue: "having a stated number of toes", sentence: "The three-___ sloth hung from the branch." },
  ] },
  { sound: "KORD", tier: 3, words: [
    { w: "cord", clue: "a thick string or rope", sentence: "He tied the box with a ___." },
    { w: "chord", clue: "notes played together in music", sentence: "She played a soft ___ on the piano." },
    { w: "cored", clue: "with the center removed", sentence: "She ___ the apples for the pie." },
  ] },
  { sound: "NEED", tier: 3, words: [
    { w: "need", clue: "to require something", sentence: "We ___ more time to finish." },
    { w: "knead", clue: "to work dough with the hands", sentence: "Please ___ the dough for ten minutes." },
    { w: "kneed", clue: "worked dough with the hands, in the past", sentence: "She ___ the dough until it was smooth." },
  ] },
  { sound: "RED", tier: 3, words: [
    { w: "red", clue: "the color of ripe tomatoes", sentence: "She wore a ___ dress to the party." },
    { w: "read", clue: "looked at written words, in the past", sentence: "He ___ the whole book last night." },
  ] },
  { sound: "KAN-UN", tier: 3, words: [
    { w: "cannon", clue: "a large gun that fires shells", sentence: "The old ___ stood by the fort wall." },
    { w: "canon", clue: "the accepted works of an author", sentence: "Shakespeare's plays are part of the literary ___." },
  ] },
  { sound: "KOMPLIMENT", tier: 3, words: [
    { w: "compliment", clue: "a kind remark of praise", sentence: "She gave him a ___ on his work." },
    { w: "complement", clue: "something that completes another", sentence: "The sauce was the perfect ___ to the dish." },
  ] },
  { sound: "KUR-UNT", tier: 3, words: [
    { w: "current", clue: "a flow of water or air", sentence: "The river's ___ carried the boat downstream." },
    { w: "currant", clue: "a small dried grape-like fruit", sentence: "She added each ___ to the cake mix." },
  ] },
  { sound: "GILT", tier: 3, words: [
    { w: "guilt", clue: "the feeling of having done wrong", sentence: "His ___ kept him awake at night." },
    { w: "gilt", clue: "covered with a thin layer of gold", sentence: "The frame was ___ and shining." },
  ] },
  { sound: "MAR-SHUL", tier: 3, words: [
    { w: "martial", clue: "related to war or soldiers", sentence: "The ___ arts teach discipline." },
    { w: "marshal", clue: "an officer who keeps order", sentence: "The ___ led the parade." },
  ] },
  { sound: "ROTE", tier: 3, words: [
    { w: "wrote", clue: "put words on paper, in the past", sentence: "She ___ a letter to her friend." },
    { w: "rote", clue: "learning by repeating from memory", sentence: "He learned the poem by ___." },
  ] },
  { sound: "RUNG", tier: 3, words: [
    { w: "wrung", clue: "twisted and squeezed, in the past", sentence: "She ___ the wet towel dry." },
    { w: "rung", clue: "a step of a ladder", sentence: "His foot slipped off the ___." },
  ] },

];
