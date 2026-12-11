import type { RoomType } from "./types";

export interface CatalogItem {
  label: string;
  w: number;
  d: number;
  h: number;
  placement: "wall" | "center" | "corner";
  rooms: RoomType[];
  color: string;
}

export const CATALOG = {
  sofa: { label: "Sofa", w: 220, d: 95, h: 85, placement: "wall", rooms: ["living", "kitchen_living", "study"], color: "#8fa3c8" },
  armchair: { label: "Armchair", w: 85, d: 85, h: 85, placement: "center", rooms: ["living", "kitchen_living", "bedroom", "study"], color: "#a7b6d3" },
  coffee_table: { label: "Coffee table", w: 110, d: 60, h: 42, placement: "center", rooms: ["living", "kitchen_living"], color: "#d8c3a5" },
  tv_unit: { label: "TV unit", w: 180, d: 45, h: 55, placement: "wall", rooms: ["living", "kitchen_living", "bedroom"], color: "#5b6475" },
  dining_set_4: { label: "Dining table for 4", w: 140, d: 190, h: 75, placement: "center", rooms: ["kitchen", "kitchen_living", "living"], color: "#cfae86" },
  dining_set_6: { label: "Dining table for 6", w: 200, d: 190, h: 75, placement: "center", rooms: ["kitchen_living", "living"], color: "#cfae86" },
  bed_double: { label: "Double bed", w: 170, d: 215, h: 50, placement: "wall", rooms: ["bedroom"], color: "#b9c4dc" },
  bed_single: { label: "Single bed", w: 95, d: 205, h: 50, placement: "wall", rooms: ["bedroom", "study"], color: "#b9c4dc" },
  nightstand: { label: "Nightstand", w: 45, d: 40, h: 50, placement: "wall", rooms: ["bedroom"], color: "#d8c3a5" },
  wardrobe: { label: "Wardrobe", w: 200, d: 60, h: 220, placement: "wall", rooms: ["bedroom", "hallway", "study", "storage"], color: "#e3d9cb" },
  desk: { label: "Desk", w: 140, d: 70, h: 75, placement: "wall", rooms: ["study", "bedroom", "living", "kitchen_living"], color: "#d8c3a5" },
  office_chair: { label: "Office chair", w: 60, d: 60, h: 100, placement: "center", rooms: ["study", "bedroom", "living", "kitchen_living"], color: "#5b6475" },
  bookshelf: { label: "Bookshelf", w: 100, d: 35, h: 200, placement: "wall", rooms: ["living", "kitchen_living", "study", "bedroom", "hallway"], color: "#e3d9cb" },
  kitchen_counter: { label: "Kitchen counter", w: 260, d: 62, h: 90, placement: "wall", rooms: ["kitchen", "kitchen_living"], color: "#eef1f6" },
  fridge: { label: "Fridge", w: 65, d: 66, h: 200, placement: "wall", rooms: ["kitchen", "kitchen_living"], color: "#e8ecf3" },
  bathtub: { label: "Bathtub", w: 170, d: 75, h: 58, placement: "wall", rooms: ["bathroom"], color: "#f4f7fb" },
  shower: { label: "Shower", w: 90, d: 90, h: 200, placement: "corner", rooms: ["bathroom"], color: "#f4f7fb" },
  toilet: { label: "Toilet", w: 40, d: 65, h: 75, placement: "wall", rooms: ["bathroom"], color: "#f4f7fb" },
  washbasin: { label: "Washbasin", w: 60, d: 46, h: 85, placement: "wall", rooms: ["bathroom"], color: "#f4f7fb" },
  washing_machine: { label: "Washing machine", w: 60, d: 60, h: 85, placement: "wall", rooms: ["bathroom", "kitchen", "kitchen_living", "storage"], color: "#e8ecf3" },
  shoe_cabinet: { label: "Shoe cabinet", w: 120, d: 35, h: 100, placement: "wall", rooms: ["hallway"], color: "#e3d9cb" },
  plant: { label: "Plant", w: 45, d: 45, h: 120, placement: "corner", rooms: ["living", "kitchen_living", "bedroom", "study", "hallway"], color: "#7fbf9a" },
} satisfies Record<string, CatalogItem>;

export type ItemType = keyof typeof CATALOG;

export const ITEM_TYPES = Object.keys(CATALOG) as ItemType[];

export const isItemType = (t: string): t is ItemType => t in CATALOG;

export const ROOM_TYPES = ["living", "kitchen", "kitchen_living", "bedroom", "bathroom", "hallway", "study", "storage"] as const;

export const ROOM_RULES: Record<RoomType, { label: string; minArea: number; minWidth: number }> = {
  living: { label: "Living room", minArea: 12, minWidth: 280 },
  kitchen: { label: "Kitchen", minArea: 5, minWidth: 170 },
  kitchen_living: { label: "Kitchen-living room", minArea: 16, minWidth: 280 },
  bedroom: { label: "Bedroom", minArea: 8, minWidth: 220 },
  bathroom: { label: "Bathroom", minArea: 3, minWidth: 150 },
  hallway: { label: "Hallway", minArea: 2.5, minWidth: 100 },
  study: { label: "Study", minArea: 6, minWidth: 200 },
  storage: { label: "Storage", minArea: 1, minWidth: 80 },
};

export const DOOR_LIMITS = {
  door: { min: 70, max: 120 },
  entrance: { min: 90, max: 120 },
  window: { min: 60, max: 300 },
  bathroomDoorMin: 60,
};

export const WALL_THICKNESS = { exterior: 25, loadBearing: 20, partition: 10 };
