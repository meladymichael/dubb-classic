/* FAKE DEMO DATA for the live-scoring prototype. Real golfer names (Sean D excluded); handicaps, courses, pars and stroke indexes are invented. */
window.DUBB_DEMO = {
  label: "Demo data",
  golfers: [
    {name:"Melady", handicap:6.4}, {name:"Brown", handicap:9.2}, {name:"Ange", handicap:12.7}, {name:"Wicker", handicap:15.3},
    {name:"Homza", handicap:18.6}, {name:"Gurgee", handicap:21.8}, {name:"Greg", handicap:24.1}, {name:"Metzger", handicap:28.4}
  ],
  // par and stroke index (1 = hardest) for holes 1..18; fake layouts
  courses: {
    "Walnut Lane":  {par:[4,3,4,3,3,3,4,3,4, 4,3,4,3,3,4,3,3,4], si:[11,9,15,3,1,17,5,13,7, 4,12,2,16,14,8,18,10,6]}, // par: GolfLink, stroke index: GolfPass; not yet checked against the course card
    "Ravens Claw":  {par:[4,5,3,4,4,4,3,5,4, 4,4,3,5,4,4,3,4,5], si:[5,3,17,9,11,1,15,7,13, 6,10,18,2,12,8,16,14,4]},
    "Turtle Creek": {par:[5,4,3,4,4,3,5,4,4, 4,4,5,3,4,4,3,5,4], si:[3,9,15,5,1,17,7,11,13, 10,4,2,18,8,12,16,6,14]},
    "Riverwinds":   {par:[4,4,4,3,5,4,3,4,5, 4,3,5,4,4,3,4,5,4], si:[9,3,7,17,1,11,15,5,13, 6,18,2,8,12,16,10,4,14]}
  },
  rounds: [
    {id:"R1", day:"Friday", course:"Walnut Lane", title:"Round 1 · Scramble and four-ball"},
    {id:"R2", day:"Saturday morning", course:"Ravens Claw", title:"Round 2 · Net points"},
    {id:"R3", day:"Saturday afternoon", course:"Turtle Creek", title:"Round 3 · Moving Day match play"},
    {id:"R4", day:"Sunday", course:"Riverwinds", title:"Round 4 · Championship round"}
  ],
  // Friday groups are random foursomes; each scramble team plays in the same group. Fake draw:
  r1Groups: {A:[0,2], B:[1,3]}, // indexes into the scramble teams (best+worst handicap, 2nd best+2nd worst, ...)
  // Saturday morning: random foursomes (fake draw)
  r2Groups: {A:["Melady","Brown","Homza","Metzger"], B:["Ange","Wicker","Gurgee","Greg"]},
  // Sunday groups by Moving Day seed (Final pairings = seeds 1-4, Others = seeds 5-8). Change here if the draw works differently.
  r4GroupSeeds: {A:[1,2,3,4], B:[5,6,7,8]},   // A = Final pairings, B = Others
  r4PlayoffHole: 17,   // tied for first after 18: replay this hole (0-based index, 17 = hole 18), net. Assumed; change if the playoff hole is different.
  placementTable: [15,10,5,3],
  placementTableR2: [40,35,30,25,20,15,10,5]
};
