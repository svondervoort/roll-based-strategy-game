export type Position = {
  x: number; // Column, counted from the left
  y: number; // Row, counted from the top
};

// playerId -> position on the board
export type PositionsType = Record<string, Position>;
