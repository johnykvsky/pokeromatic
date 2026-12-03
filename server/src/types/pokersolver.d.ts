declare module 'pokersolver' {
  export class Hand {
    descr: string;
    name: string;
    cards: { value: string; suit: string }[];
    static solve(cards: string[]): Hand;
    static winners(hands: Hand[]): Hand[];
  }
  const pokersolver: { Hand: typeof Hand };
  export default pokersolver;
}
