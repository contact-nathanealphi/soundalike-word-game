// words.js — the homophone sets SOUNDALIKE plays with. Every set is
// words that sound the same but are spelled differently and mean
// different things. Each word carries a short meaning clue and a
// sentence with a blank, so a round can ask for exactly one spelling.
// Written for this game; homophone pairs are plain English facts.

export const SETS = [
  { sound: "NITE", words: [
    { w: "knight", clue: "a soldier in armor with a sword", sentence: "The ___ rode to the castle at dawn." },
    { w: "night", clue: "the dark hours after sunset", sentence: "Stars come out at ___." },
  ] },
  { sound: "FLAU-ER", words: [
    { w: "flour", clue: "powder ground from wheat, for baking", sentence: "She sifted the ___ into the bowl." },
    { w: "flower", clue: "the colorful part of a plant", sentence: "A bee landed on the ___." },
  ] },
  { sound: "PAIR", words: [
    { w: "pair", clue: "two of something that go together", sentence: "He bought a ___ of shoes." },
    { w: "pear", clue: "a sweet green fruit", sentence: "The ___ was ripe and juicy." },
    { w: "pare", clue: "to trim or peel with a knife", sentence: "___ the apple before you eat it." },
  ] },
  { sound: "BRAKE", words: [
    { w: "brake", clue: "the pedal that stops a car", sentence: "Press the ___ before the corner." },
    { w: "break", clue: "to snap something into pieces", sentence: "Careful, you might ___ the glass." },
  ] },
  { sound: "STEEL", words: [
    { w: "steel", clue: "a strong metal made from iron", sentence: "The bridge is built of ___." },
    { w: "steal", clue: "to take something that is not yours", sentence: "Never ___ from a friend." },
  ] },
  { sound: "THAIR", words: [
    { w: "their", clue: "belonging to them", sentence: "___ house is at the end of the street." },
    { w: "there", clue: "in that place, over yonder", sentence: "Put the box over ___." },
    { w: "they're", clue: "short for 'they are'", sentence: "___ coming to dinner tonight." },
  ] },
  { sound: "TOO", words: [
    { w: "to", clue: "toward a place or person", sentence: "We walked ___ the park." },
    { w: "too", clue: "also, or more than enough", sentence: "The soup is ___ hot to eat." },
    { w: "two", clue: "the number after one", sentence: "She has ___ cats." },
  ] },
  { sound: "RITE", words: [
    { w: "right", clue: "correct, or the opposite of left", sentence: "You got the ___ answer." },
    { w: "write", clue: "to put words on paper", sentence: "Please ___ your name here." },
    { w: "rite", clue: "a ceremony or ritual", sentence: "The ___ of spring welcomes the rain." },
  ] },
  { sound: "RAIN", words: [
    { w: "rain", clue: "water falling from clouds", sentence: "The ___ drummed on the roof." },
    { w: "rein", clue: "the strap a rider uses to guide a horse", sentence: "Pull the ___ to slow the horse." },
    { w: "reign", clue: "the time a king or queen rules", sentence: "During her ___, the kingdom prospered." },
  ] },
  { sound: "BY", words: [
    { w: "by", clue: "next to, or done through someone", sentence: "The cat sat ___ the fire." },
    { w: "bye", clue: "a short word for goodbye", sentence: "She waved and said ___." },
    { w: "buy", clue: "to get something by paying", sentence: "I need to ___ milk today." },
  ] },
  { sound: "WEEK", words: [
    { w: "week", clue: "seven days in a row", sentence: "We leave in one ___." },
    { w: "weak", clue: "not strong", sentence: "His arms felt ___ after the climb." },
  ] },
  { sound: "SEA", words: [
    { w: "sea", clue: "the salt water that covers the earth", sentence: "The ship sailed across the ___." },
    { w: "see", clue: "to look with your eyes", sentence: "I can ___ the mountains from here." },
  ] },
  { sound: "SUN", words: [
    { w: "sun", clue: "the star that lights our days", sentence: "The ___ rises in the east." },
    { w: "son", clue: "a boy child of his parents", sentence: "Their ___ just turned ten." },
  ] },
  { sound: "HAIR", words: [
    { w: "hair", clue: "what grows on your head", sentence: "She tied her ___ in a braid." },
    { w: "hare", clue: "a fast animal like a big rabbit", sentence: "The ___ darted across the field." },
  ] },
  { sound: "WAIR", words: [
    { w: "wear", clue: "to have clothes on your body", sentence: "___ a coat, it is cold." },
    { w: "where", clue: "asking about a place", sentence: "___ did you put the keys?" },
  ] },
  { sound: "MEET", words: [
    { w: "meet", clue: "to come together with someone", sentence: "Let us ___ at the gate at noon." },
    { w: "meat", clue: "food that comes from animals", sentence: "The dog begged for a piece of ___." },
  ] },
  { sound: "KNEW", words: [
    { w: "knew", clue: "was aware of, in the past", sentence: "She ___ the answer all along." },
    { w: "new", clue: "fresh, not used before", sentence: "He wore his ___ shoes." },
  ] },
  { sound: "DEER", words: [
    { w: "deer", clue: "a forest animal with antlers", sentence: "A ___ stepped onto the path." },
    { w: "dear", clue: "loved, or a kind way to address someone", sentence: "My ___ friend, thank you." },
  ] },
  { sound: "PLANE", words: [
    { w: "plane", clue: "a machine that flies", sentence: "The ___ landed safely." },
    { w: "plain", clue: "simple, with nothing fancy", sentence: "She wore a ___ white dress." },
  ] },
  { sound: "TAIL", words: [
    { w: "tail", clue: "the part at the back of an animal", sentence: "The dog wagged its ___." },
    { w: "tale", clue: "a story that someone tells", sentence: "Grandpa told a ___ of pirates." },
  ] },
  { sound: "SALE", words: [
    { w: "sale", clue: "selling something, often cheaper", sentence: "The shop held a winter ___." },
    { w: "sail", clue: "the cloth that catches wind on a boat", sentence: "Raise the ___ and catch the breeze." },
  ] },
  { sound: "WAIST", words: [
    { w: "waist", clue: "the middle part of your body", sentence: "The belt sat at her ___." },
    { w: "waste", clue: "to use something carelessly, or rubbish", sentence: "Do not ___ water." },
  ] },
  { sound: "CELL", words: [
    { w: "cell", clue: "a tiny room, or the smallest unit of life", sentence: "Every plant is made of ___s." },
    { w: "sell", clue: "to give something in exchange for money", sentence: "They ___ fruit at the market." },
  ] },
  { sound: "BERRY", words: [
    { w: "berry", clue: "a small soft fruit", sentence: "She picked a ripe ___." },
    { w: "bury", clue: "to put something under the ground", sentence: "The dog will ___ its bone." },
  ] },
  { sound: "PRAY", words: [
    { w: "pray", clue: "to speak to a god", sentence: "They ___ for rain." },
    { w: "prey", clue: "an animal hunted by another", sentence: "The owl swooped on its ___." },
  ] },
  { sound: "STAIR", words: [
    { w: "stair", clue: "one step of a staircase", sentence: "He tripped on the top ___." },
    { w: "stare", clue: "to look at something for a long time", sentence: "Do not ___ at strangers." },
  ] },
  { sound: "BORD", words: [
    { w: "board", clue: "a flat piece of wood", sentence: "Nail the ___ across the gap." },
    { w: "bored", clue: "feeling dull and uninterested", sentence: "The long wait made him ___." },
  ] },
  { sound: "MAYD", words: [
    { w: "made", clue: "built or created, in the past", sentence: "She ___ a cake from scratch." },
    { w: "maid", clue: "a person hired to clean a house", sentence: "The ___ polished the silver." },
  ] },
  { sound: "HOLE", words: [
    { w: "hole", clue: "an opening or gap in something", sentence: "There is a ___ in my sock." },
    { w: "whole", clue: "complete, with nothing missing", sentence: "He ate the ___ pizza." },
  ] },
  { sound: "WON", words: [
    { w: "won", clue: "came first, in the past", sentence: "Our team ___ the match." },
    { w: "one", clue: "the first number", sentence: "Only ___ ticket is left." },
  ] },
  { sound: "FOR", words: [
    { w: "for", clue: "intended to belong to someone", sentence: "This gift is ___ you." },
    { w: "four", clue: "the number after three", sentence: "The table has ___ legs." },
  ] },
  { sound: "EYE", words: [
    { w: "eye", clue: "the part of the body you see with", sentence: "Dust got in her ___." },
    { w: "I", clue: "the word you use for yourself", sentence: "___ am ready when you are." },
  ] },
  { sound: "BEE", words: [
    { w: "bee", clue: "an insect that makes honey", sentence: "A ___ buzzed around the hive." },
    { w: "be", clue: "to exist or happen", sentence: "Let it ___." },
  ] },
  { sound: "BARE", words: [
    { w: "bare", clue: "without covering, naked", sentence: "He walked with ___ feet." },
    { w: "bear", clue: "a large strong animal", sentence: "A ___ slept in the cave." },
  ] },
  { sound: "PEACE", words: [
    { w: "peace", clue: "calm, with no war or fighting", sentence: "The treaty brought ___." },
    { w: "piece", clue: "a part cut from a whole", sentence: "May I have a ___ of cake?" },
  ] },
  { sound: "ALLOWED", words: [
    { w: "allowed", clue: "permitted to do something", sentence: "Swimming is ___ in the lake." },
    { w: "aloud", clue: "out loud, so others can hear", sentence: "Read the poem ___." },
  ] },
  { sound: "DESERT", words: [
    { w: "desert", clue: "a dry land with little rain", sentence: "Camels cross the ___." },
    { w: "dessert", clue: "the sweet course after a meal", sentence: "Ice cream is my favorite ___." },
  ] },
  { sound: "PRINCIPAL", words: [
    { w: "principal", clue: "the head of a school", sentence: "The ___ welcomed the students." },
    { w: "principle", clue: "a basic rule or belief", sentence: "Honesty is her first ___." },
  ] },
  { sound: "STATIONARY", words: [
    { w: "stationary", clue: "not moving at all", sentence: "The car stayed ___." },
    { w: "stationery", clue: "paper and envelopes for writing", sentence: "She bought new ___ for her letters." },
  ] },
  { sound: "COARSE", words: [
    { w: "coarse", clue: "rough in texture", sentence: "The ___ sand hurt his feet." },
    { w: "course", clue: "a path, or a set of lessons", sentence: "She took a ___ in cooking." },
  ] },
  { sound: "FAIR", words: [
    { w: "fair", clue: "just and equal, or a carnival", sentence: "That is not ___!" },
    { w: "fare", clue: "the price of a ride", sentence: "The bus ___ went up." },
  ] },
  { sound: "LED", words: [
    { w: "led", clue: "guided someone, in the past", sentence: "She ___ the team to victory." },
    { w: "lead", clue: "a heavy gray metal", sentence: "The pipe was made of ___." },
  ] },
  { sound: "PASTE", words: [
    { w: "paste", clue: "a thick soft mixture, like glue", sentence: "Spread ___ on the paper." },
    { w: "paced", clue: "walked back and forth", sentence: "He ___ the room, thinking." },
  ] },
  { sound: "WEATHER", words: [
    { w: "weather", clue: "rain, sun, wind and temperature outside", sentence: "The ___ turned cold overnight." },
    { w: "whether", clue: "asking if one thing or another", sentence: "I do not know ___ to go." },
  ] },
  { sound: "CHEEK", words: [
    { w: "cheek", clue: "the side of your face", sentence: "She kissed his ___." },
    { w: "cheque", clue: "a paper order to pay money from a bank", sentence: "He paid by ___." },
  ] },
  { sound: "MORNING", words: [
    { w: "morning", clue: "the early part of the day", sentence: "We leave in the ___." },
    { w: "mourning", clue: "grieving for someone who died", sentence: "The village was in ___." },
  ] },
];
