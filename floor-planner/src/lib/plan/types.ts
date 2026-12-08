export type Point = [number, number];

export type RoomType =
  | "living"
  | "kitchen"
  | "kitchen_living"
  | "bedroom"
  | "bathroom"
  | "hallway"
  | "study"
  | "storage";

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  polygon: Point[];
}

export interface Segment {
  a: Point;
  b: Point;
}

export type OpeningType = "door" | "window" | "entrance";

export interface Opening {
  id: string;
  type: OpeningType;
  axis: "h" | "v";
  x: number;
  y: number;
  width: number;
}

export type Rotation = 0 | 90 | 180 | 270;

export interface FurnitureItem {
  id: string;
  type: string;
  x: number;
  y: number;
  rotation: Rotation;
}

export interface Plan {
  version: 1;
  name: string;
  width: number;
  height: number;
  rooms: Room[];
  loadBearing: Segment[];
  openings: Opening[];
  furniture: FurnitureItem[];
  seq: number;
}

export interface Wall {
  id: string;
  axis: "h" | "v";
  line: number;
  start: number;
  end: number;
  a: string;
  b: string | null;
  loadBearing: boolean;
  exterior: boolean;
  thickness: number;
}

export interface Vertex {
  id: string;
  x: number;
  y: number;
}

export interface RoomInfo {
  id: string;
  name: string;
  type: RoomType;
  area: number;
  grossArea: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
  minWidth: number;
  wallIds: string[];
  centroid: Point;
}

export interface OpeningInfo extends Opening {
  wallId: string | null;
  rooms: string[];
}

export interface FurnitureInfo extends FurnitureItem {
  roomId: string | null;
  rect: { x0: number; y0: number; x1: number; y1: number };
  label: string;
}

export interface DerivedPlan {
  plan: Plan;
  walls: Wall[];
  vertices: Vertex[];
  rooms: RoomInfo[];
  openings: OpeningInfo[];
  furniture: FurnitureInfo[];
  totalArea: number;
}

export type ViolationCode =
  | "load_bearing"
  | "min_area"
  | "min_width"
  | "not_found"
  | "not_adjacent"
  | "out_of_room"
  | "opening_invalid"
  | "door_width"
  | "unreachable"
  | "furniture_collision"
  | "furniture_blocks_door"
  | "no_space"
  | "invalid_argument"
  | "geometry";

export interface Violation {
  code: ViolationCode;
  message: string;
  hint?: string;
}
