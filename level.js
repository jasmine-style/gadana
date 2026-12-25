// رعب الجدانة — level data for chapter 1 (the abandoned house)
// All coordinates in meters. x = east, z = south. Floor at y=0, walls 3m tall.

export const WALL_H = 3.0;
export const WALL_T = 0.3;

export const ROOMS = [
  { id: 'hall',     name: 'البهو',        rect: [8, 22, 24, 28] },
  { id: 'corridor', name: 'الممر',        rect: [14, 6, 18, 22] },
  { id: 'living',   name: 'غرفة الجلوس',  rect: [1, 14, 14, 21] },
  { id: 'kitchen',  name: 'المطبخ',       rect: [18, 14, 30, 21] },
  { id: 'bedroom',  name: 'غرفة النوم',   rect: [1, 1, 14, 10] },
  { id: 'study',    name: 'المكتب',       rect: [18, 1, 30, 10] },
  { id: 'storage',  name: 'المخزن',       rect: [14, 1, 18, 6] },
  { id: 'bath',     name: 'الحمام',       rect: [24, 22, 30, 28] },
];

// o:'h' = wall running along x at z=at ; o:'v' = wall running along z at x=at
export const OPENINGS = [
  { o: 'h', at: 22, from: 15.0, to: 17.0 },   // hall -> corridor
  { o: 'h', at: 6,  from: 15.0, to: 17.0 },   // corridor -> storage
  { o: 'v', at: 14, from: 16.0, to: 18.0 },   // living <-> corridor
  { o: 'v', at: 18, from: 16.0, to: 18.0 },   // kitchen <-> corridor
  { o: 'v', at: 14, from: 7.0,  to: 9.0  },   // bedroom <-> corridor
  { o: 'v', at: 18, from: 7.0,  to: 9.0  },   // study <-> corridor (locked door)
  { o: 'v', at: 24, from: 24.0, to: 26.0 },   // bath <-> hall
  { o: 'h', at: 28, from: 15.0, to: 17.0 },   // front door (locked)
];

// furniture: solid boxes; a few carry a `tag` used by the game
export const PROPS = [
  // ---- hall ----
  { id: 'hall_cabinet', x: 9.4,  z: 27.0, w: 1.6, d: 0.7, h: 2.2, color: 0x3b2c22 },
  { id: 'hall_table',   x: 20.5, z: 25.4, w: 1.4, d: 1.4, h: 0.8, color: 0x2e2620 },
  { id: 'hall_chair',   x: 19.0, z: 26.7, w: 0.55, d: 0.55, h: 0.95, color: 0x2a231d },
  { id: 'hall_crate',   x: 22.7, z: 22.9, w: 0.95, d: 0.95, h: 0.95, color: 0x35291f },
  { id: 'hall_coat',    x: 11.4, z: 22.6, w: 0.4, d: 0.4, h: 1.9, color: 0x241d18 },
  { id: 'hall_crate2',  x: 12.9, z: 27.2, w: 0.8, d: 0.8, h: 0.7, color: 0x32261d },

  // ---- living ----
  { id: 'liv_sofa',     x: 4.5,  z: 19.6, w: 2.8, d: 0.95, h: 0.85, color: 0x2b2320 },
  { id: 'liv_coffee',   x: 4.5,  z: 17.6, w: 1.7, d: 0.9,  h: 0.45, color: 0x342a22 },
  { id: 'liv_tv',       x: 11.6, z: 15.1, w: 1.8, d: 0.5,  h: 0.6,  color: 0x241f1b },
  { id: 'liv_shelf',    x: 1.5,  z: 17.5, w: 0.55, d: 2.4, h: 2.2,  color: 0x2f261e },
  { id: 'liv_chair',    x: 8.4,  z: 16.2, w: 0.6, d: 0.6,  h: 0.95, color: 0x2a231d },

  // ---- kitchen ----
  { id: 'kit_counter',  x: 24.0, z: 14.45, w: 7.0, d: 0.75, h: 0.95, color: 0x33302a },
  { id: 'kit_fridge',   x: 29.2, z: 18.5, w: 0.95, d: 0.95, h: 1.95, color: 0x3d3d40 },
  { id: 'kit_table',    x: 21.8, z: 18.2, w: 1.6, d: 1.2, h: 0.8, color: 0x30281f },
  { id: 'kit_chair1',   x: 20.3, z: 18.2, w: 0.5, d: 0.5, h: 0.9, color: 0x271f19 },
  { id: 'kit_chair2',   x: 23.3, z: 18.2, w: 0.5, d: 0.5, h: 0.9, color: 0x271f19 },

  // ---- bedroom ----
  { id: 'bed',          x: 4.0,  z: 3.6, w: 2.2, d: 3.4, h: 0.55, color: 0x33292a },
  { id: 'wardrobe',     x: 11.6, z: 2.2, w: 1.7, d: 0.85, h: 2.2, color: 0x38291f },
  { id: 'nightstand',   x: 6.2,  z: 2.4, w: 0.6, d: 0.6, h: 0.6, color: 0x2c231c },
  { id: 'dresser',      x: 8.5,  z: 9.2, w: 1.5, d: 0.55, h: 0.95, color: 0x2f251d },

  // ---- study ----
  { id: 'desk',         x: 24.0, z: 4.2, w: 2.9, d: 1.2, h: 0.8, color: 0x3a2c21 },
  { id: 'study_chair',  x: 24.0, z: 5.6, w: 0.6, d: 0.6, h: 1.0, color: 0x2a221c },
  { id: 'safe',         x: 29.35, z: 8.2, w: 0.9, d: 0.75, h: 1.05, color: 0x5b6268 },
  { id: 'shelf_a',      x: 20.2, z: 1.45, w: 2.6, d: 0.5, h: 2.3, color: 0x2e261e },
  { id: 'shelf_b',      x: 27.2, z: 1.45, w: 2.6, d: 0.5, h: 2.3, color: 0x2e261e },

  // ---- storage ----
  { id: 'st_shelf_a',   x: 14.6, z: 3.2, w: 0.5, d: 2.6, h: 2.2, color: 0x2c241d },
  { id: 'st_shelf_b',   x: 17.4, z: 3.2, w: 0.5, d: 2.6, h: 2.2, color: 0x2c241d },
  { id: 'st_box1',      x: 15.6, z: 1.5, w: 0.8, d: 0.8, h: 0.8, color: 0x3a2d21 },
  { id: 'st_box2',      x: 16.6, z: 2.3, w: 0.7, d: 0.7, h: 1.1, color: 0x33271d },
  { id: 'st_box3',      x: 15.2, z: 4.9, w: 0.9, d: 0.7, h: 0.6, color: 0x372a1f },
  { id: 'hide_crate',   x: 16.9, z: 5.35, w: 0.95, d: 0.85, h: 1.5, color: 0x3d2f22 },

  // ---- bath ----
  { id: 'tub',          x: 28.5, z: 25.0, w: 1.7, d: 2.4, h: 0.6, color: 0x33383a },
  { id: 'sink',         x: 25.2, z: 27.3, w: 1.0, d: 0.5, h: 0.9, color: 0x33383a },
  { id: 'fusebox_mesh', x: 14.3, z: 4.6, w: 0.16, d: 0.85, h: 0.95, color: 0x2f343a },
];

// wall decorations: pictures / mirrors / clocks / windows. No collision.
// face: which way the front of the object looks ('n','s','e','w')
export const DECOR = [
  { id: 'sym_painting', kind: 'painting', x: 7.5,  y: 1.75, z: 14.35, w: 1.1, h: 0.85, face: 's', color: 0x6b4a2a },
  { id: 'sym_mirror',   kind: 'mirror',   x: 1.35, y: 1.65, z: 7.0,   w: 0.9, h: 1.4,  face: 'e', color: 0x8fa0a8 },
  { id: 'sym_clock',    kind: 'clock',    x: 27.5, y: 2.05, z: 14.35, w: 0.7, h: 0.7,  face: 's', color: 0x6a5330 },
  { id: 'bath_mirror',  kind: 'mirror',   x: 24.2, y: 1.6,  z: 24.6,  w: 0.8, h: 1.1,  face: 'e', color: 0x6d7d84 },
  { id: 'study_pic',    kind: 'painting', x: 26.0, y: 1.8,  z: 1.75,  w: 1.2, h: 0.9,  face: 's', color: 0x4a3b2a },
  { id: 'win_hall',     kind: 'window',   x: 10.5, y: 1.85, z: 27.85, w: 1.3, h: 1.1,  face: 'n' },
  { id: 'win_living',   kind: 'window',   x: 1.15, y: 1.85, z: 18.0,  w: 1.3, h: 1.1,  face: 'e' },
  { id: 'win_kitchen',  kind: 'window',   x: 29.85, y: 1.85, z: 17.5, w: 1.3, h: 1.1,  face: 'w' },
  { id: 'win_bedroom',  kind: 'window',   x: 6.0,  y: 1.85, z: 1.15,  w: 1.3, h: 1.1,  face: 's' },
];

// things the player can act on: [id, label, position, radius]
export const SPOTS = [
  { id: 'cabinet',      label: 'خزانة البهو',        pos: [9.4, 1.1, 26.6],  r: 2.6 },
  { id: 'sym_painting', label: 'اللوحة القديمة',     pos: [7.5, 1.6, 14.6],  r: 2.8 },
  { id: 'sym_mirror',   label: 'المرآة المكسورة',    pos: [1.7, 1.5, 7.0],   r: 2.8 },
  { id: 'sym_clock',    label: 'ساعة الحيط',         pos: [27.5, 1.9, 14.6], r: 2.8 },
  { id: 'sym_doll',     label: 'عروسة قديمة',        pos: [16.0, 0.5, 1.6],  r: 2.6 },
  { id: 'ev_photo',     label: 'صورة قديمة',         pos: [4.5, 0.5, 17.6],  r: 2.4 },
  { id: 'ev_note',      label: 'ورقة على الرخامة',   pos: [22.0, 0.95, 14.7], r: 2.6 },
  { id: 'ev_tape',      label: 'شريط كاسيت',         pos: [4.0, 0.6, 4.6],   r: 2.4 },
  { id: 'ev_notebook',  label: 'دفتر قديم',          pos: [15.3, 0.45, 1.9], r: 2.1 },
  { id: 'study_door',   label: 'باب المكتب',         pos: [17.9, 1.1, 8.0],  r: 3.0 },
  { id: 'gramophone',   label: 'الجرامافون',         pos: [23.2, 0.95, 4.2], r: 2.6 },
  { id: 'safe',         label: 'الخزنة',             pos: [29.1, 1.0, 8.2],  r: 2.6 },
  { id: 'hide_wardrobe',label: 'الدولاب',            pos: [11.6, 1.0, 2.7],  r: 2.0 },
  { id: 'wardrobe_doors',label: 'باب الدولاب المتسمّر', pos: [10.3, 1.1, 2.2], r: 1.7 },
  { id: 'wire',         label: 'لفة سلك نحاسي',      pos: [17.6, 0.9, 5.5],  r: 2.0 },
  { id: 'hide_bed',     label: 'تحت السرير',         pos: [4.0, 0.3, 3.6],   r: 2.4 },
  { id: 'hide_crate',   label: 'الصندوق الكبير',     pos: [16.9, 0.8, 5.35], r: 2.4 },
  { id: 'front_door',   label: 'الباب الأمامي',      pos: [16.0, 1.2, 27.7], r: 2.8 },
  { id: 'fuse',         label: 'درج الرخامة',        pos: [25.5, 0.95, 14.9], r: 2.6 },
  { id: 'fusebox',      label: 'لوحة الكهربا',       pos: [14.75, 1.3, 4.6], r: 2.6 },
];

// hiding spot definitions: where the camera goes, and where the player comes out
export const HIDES = {
  hide_wardrobe: { cam: [11.6, 1.25, 2.25], out: [10.6, 0, 3.6], look: [10.4, 1.2, 3.6] },
  hide_bed:      { cam: [4.0, 0.32, 3.6],   out: [6.0, 0, 3.6],  look: [6.4, 1.0, 3.6] },
  hide_crate:    { cam: [16.9, 0.95, 5.35], out: [15.9, 0, 4.4], look: [15.6, 1.0, 4.2] },
};

export const SYMBOLS = {
  moon: { glyph: '☾', name: 'القمر' },
  sun:  { glyph: '☀', name: 'الشمس' },
  hand: { glyph: '✋', name: 'اليد' },
  eye:  { glyph: '👁', name: 'العين' },
};
export const DIAL_ANSWER = ['moon', 'sun', 'hand', 'eye'];

export const START_POS = [16, 0, 25.6];
export const START_YAW = 0;

export const CREATURE_SPAWN = [16, 0, 3.0];
export const PATROL_NODES = [
  [16, 3], [8, 24], [20, 25], [7, 17.5], [24, 17.5], [7, 5], [24, 5], [16, 14], [27, 25], [16, 8],
];

// checkpoints: id -> spawn position + yaw
export const CHECKPOINTS = {
  cp0: { pos: [16, 0, 25.6], yaw: 0,          name: 'البهو' },
  cp1: { pos: [16, 0, 20.0], yaw: 0,          name: 'الممر' },
  cp2: { pos: [10.6, 0, 26.2], yaw: Math.PI,  name: 'خزانة البهو' },
  cp3: { pos: [19.6, 0, 8.0], yaw: -Math.PI / 2, name: 'باب المكتب' },
  cp4: { pos: [27.6, 0, 8.2], yaw: -Math.PI / 2, name: 'الخزنة' },
};
