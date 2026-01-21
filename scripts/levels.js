const tankWidth = 40; // Match the tank width from Tank class

const levels = [
  {
    obstacles: [
      // Left-side rectangle
      {
        x: tankWidth * 2, // Two tank widths from the left edge
        y: tankWidth * 2, // Two tank widths from the top edge
        width: tankWidth, // One tank width wide
        height: 600 - tankWidth * 4, // Occupies most of the height
      },
      // Right-side rectangle
      {
        x: 1000 - tankWidth * 3, // Two tank widths from the right edge
        y: tankWidth * 2, // Two tank widths from the top edge
        width: tankWidth, // One tank width wide
        height: 600 - tankWidth * 4, // Occupies most of the height
      },
    ],
  },
];

export default levels;
