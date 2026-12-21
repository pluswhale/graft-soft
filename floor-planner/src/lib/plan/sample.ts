import type { Plan } from "./types";

export const SAMPLE_PLAN: Plan = {
  version: 1,
  name: "Two-room apartment, 77 m²",
  width: 1040,
  height: 740,
  seq: 100,
  rooms: [
    { id: "bedroom", name: "Bedroom", type: "bedroom", polygon: [[0, 0], [360, 0], [360, 500], [0, 500]] },
    { id: "bathroom", name: "Bathroom", type: "bathroom", polygon: [[0, 500], [360, 500], [360, 740], [0, 740]] },
    { id: "hallway", name: "Hallway", type: "hallway", polygon: [[360, 0], [580, 0], [580, 740], [360, 740]] },
    { id: "living", name: "Living room", type: "living", polygon: [[580, 0], [1040, 0], [1040, 440], [580, 440]] },
    { id: "kitchen", name: "Kitchen", type: "kitchen", polygon: [[580, 440], [1040, 440], [1040, 740], [580, 740]] },
  ],
  loadBearing: [
    { a: [360, 500], b: [360, 740] },
    { a: [580, 0], b: [580, 740] },
  ],
  openings: [
    { id: "entrance", type: "entrance", axis: "h", x: 470, y: 740, width: 100 },
    { id: "d1", type: "door", axis: "v", x: 360, y: 430, width: 80 },
    { id: "d2", type: "door", axis: "v", x: 360, y: 600, width: 70 },
    { id: "d3", type: "door", axis: "v", x: 580, y: 330, width: 90 },
    { id: "d4", type: "door", axis: "v", x: 580, y: 560, width: 80 },
    { id: "win1", type: "window", axis: "h", x: 180, y: 0, width: 140 },
    { id: "win2", type: "window", axis: "h", x: 810, y: 0, width: 180 },
    { id: "win3", type: "window", axis: "v", x: 1040, y: 220, width: 150 },
    { id: "win4", type: "window", axis: "v", x: 1040, y: 590, width: 120 },
  ],
  furniture: [
    { id: "f1", type: "bed_double", x: 121, y: 250, rotation: 270 },
    { id: "f2", type: "nightstand", x: 34, y: 140, rotation: 270 },
    { id: "f3", type: "nightstand", x: 34, y: 360, rotation: 270 },
    { id: "f4", type: "wardrobe", x: 145, y: 464, rotation: 180 },
    { id: "f5", type: "bathtub", x: 51, y: 616, rotation: 270 },
    { id: "f6", type: "toilet", x: 200, y: 694, rotation: 180 },
    { id: "f7", type: "washbasin", x: 210, y: 529, rotation: 0 },
    { id: "f8", type: "washing_machine", x: 130, y: 536, rotation: 0 },
    { id: "f9", type: "kitchen_counter", x: 860, y: 695, rotation: 180 },
    { id: "f10", type: "fridge", x: 690, y: 694, rotation: 180 },
    { id: "f11", type: "shoe_cabinet", x: 550, y: 665, rotation: 90 },
  ],
};
