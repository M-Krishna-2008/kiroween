// ============================================================================
// Classic 19x17 Symmetric Crypt Maze Grid + BFS Reachability Verifier
// '#' = wall, '.' = pellet, 'o' = power potion, ' ' = corridor/tunnel,
// 'H' = ghost house, 'D' = spider-web door, 'C' = cherry spawn, 'S' = player
// ============================================================================
export const MAZE_COLS = 19;
export const MAZE_ROWS = 17;
export const WRAP_TUNNEL_ROW = 8;

export const RAW_MAZE_TEMPLATE: readonly string[] = [
  '###################', // 0
  '#o.......#.......o#', // 1
  '#.##.###.#.###.##.#', // 2
  '#.................#', // 3
  '#.##.#.#####.#.##.#', // 4
  '#....#...#...#....#', // 5
  '#.##.#.......#.##.#', // 6
  '#....# ##D## #....#', // 7
  '     ..#HHH#..     ', // 8 (side wrap tunnel row)
  '#....#.#####.#....#', // 9
  '#.##.#...C...#.##.#', // 10
  '#.................#', // 11
  '#.##.###.S.###.##.#', // 12
  '#...#.........#...#', // 13
  '#.#.#.##.#.##.#.#.#', // 14
  '#o...............o#', // 15
  '###################', // 16
] as const;

export type MazeTile = '#' | '.' | 'o' | ' ' | 'H' | 'D' | 'C' | 'S';

export interface GridCoord {
  readonly col: number;
  readonly row: number;
}

export function findTileCoord(target: MazeTile): GridCoord {
  for (let r = 0; r < MAZE_ROWS; r++) {
    const idx = RAW_MAZE_TEMPLATE[r].indexOf(target);
    if (idx !== -1) return { col: idx, row: r };
  }
  return { col: 9, row: 12 };
}

export const PLAYER_SPAWN: GridCoord = findTileCoord('S');
export const CHERRY_SPAWN: GridCoord = findTileCoord('C');
export const GHOST_DOOR_TILE: GridCoord = findTileCoord('D');
export const GHOST_EXIT_TILE: GridCoord = {
  col: GHOST_DOOR_TILE.col,
  row: GHOST_DOOR_TILE.row - 1,
};

export const GHOST_HOUSE_SPAWNS: readonly GridCoord[] = [
  { col: 8, row: 8 },
  { col: 9, row: 8 },
  { col: 10, row: 8 },
];

export function isWallTile(ch: string): boolean {
  return ch === '#';
}

export function isWalkableForPlayer(ch: string): boolean {
  return ch !== '#' && ch !== 'D' && ch !== 'H';
}

export function isWalkableForGhost(ch: string, allowHouse: boolean): boolean {
  if (ch === '#') return false;
  if (!allowHouse && (ch === 'D' || ch === 'H')) return false;
  return true;
}

/** Dev-only BFS check ensuring every pellet and power potion is reachable from player spawn */
export function verifyMazeReachability(): boolean {
  if (RAW_MAZE_TEMPLATE.length !== MAZE_ROWS) return false;
  for (const rowStr of RAW_MAZE_TEMPLATE) {
    if (rowStr.length !== MAZE_COLS) return false;
  }

  const visited = new Uint8Array(MAZE_COLS * MAZE_ROWS);
  const queue: GridCoord[] = [PLAYER_SPAWN];
  visited[PLAYER_SPAWN.row * MAZE_COLS + PLAYER_SPAWN.col] = 1;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const neighbors: GridCoord[] = [
      { col: (cur.col + MAZE_COLS - 1) % MAZE_COLS, row: cur.row },
      { col: (cur.col + 1) % MAZE_COLS, row: cur.row },
      { col: cur.col, row: cur.row - 1 },
      { col: cur.col, row: cur.row + 1 },
    ];
    for (const next of neighbors) {
      if (next.row < 0 || next.row >= MAZE_ROWS) continue;
      // Only allow wrap on open tunnel edges
      if (
        (cur.col === 0 && next.col === MAZE_COLS - 1) ||
        (cur.col === MAZE_COLS - 1 && next.col === 0)
      ) {
        if (cur.row !== WRAP_TUNNEL_ROW) continue;
      }
      const idx = next.row * MAZE_COLS + next.col;
      if (visited[idx]) continue;
      const ch = RAW_MAZE_TEMPLATE[next.row][next.col];
      if (!isWalkableForPlayer(ch)) continue;
      visited[idx] = 1;
      queue.push(next);
    }
  }

  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const ch = RAW_MAZE_TEMPLATE[r][c];
      if ((ch === '.' || ch === 'o' || ch === 'C') && !visited[r * MAZE_COLS + c]) {
        return false;
      }
    }
  }
  return true;
}
