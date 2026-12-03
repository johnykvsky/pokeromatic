import type { BetPreset, ValidActionsInfo } from '@pokeromatic/shared';

export interface BettingCalculationInput {
  seatCurrentBet: number;
  seatStack: number;
  hasActedThisStreet: boolean;
  tableCurrentBet: number;
  minRaiseIncrement: number;
  potTotal: number;
  bigBlind: number;
  otherActivePlayersCount: number;
}

export function computeValidActions(input: BettingCalculationInput): ValidActionsInfo {
  const {
    seatCurrentBet: myBet,
    seatStack: myStack,
    hasActedThisStreet,
    tableCurrentBet: currentBet,
    minRaiseIncrement,
    potTotal,
    bigBlind,
    otherActivePlayersCount,
  } = input;

  const maxBetTo = myBet + myStack;
  const toCall = Math.max(0, currentBet - myBet);
  const canCheck = toCall === 0;
  const callAmount = Math.min(toCall, myStack);
  const canFold = true;

  const canReopenBetting = !hasActedThisStreet;
  const canBetOrRaise =
    myStack > toCall &&
    otherActivePlayersCount >= 1 &&
    (currentBet === 0 || canReopenBetting);

  const isRaise = currentBet > 0;
  const minBetTo =
    currentBet === 0
      ? Math.min(bigBlind, maxBetTo)
      : Math.min(currentBet + Math.max(minRaiseIncrement, bigBlind), maxBetTo);

  const base = currentBet > 0 ? currentBet : bigBlind;
  const x2Raw = base * 2;
  const x3Raw = base * 3;
  const potRaw = currentBet + potTotal + callAmount;

  const presets: BetPreset[] = [
    {
      id: 'min',
      label: isRaise ? 'Min Raise' : 'Min Bet',
      amount: minBetTo,
      disabled: !canBetOrRaise,
    },
    {
      id: 'x2',
      label: '2x',
      amount: x2Raw,
      disabled: !canBetOrRaise || x2Raw < minBetTo || x2Raw > maxBetTo,
    },
    {
      id: 'x3',
      label: '3x',
      amount: x3Raw,
      disabled: !canBetOrRaise || x3Raw < minBetTo || x3Raw > maxBetTo,
    },
    {
      id: 'pot',
      label: 'Pot',
      amount: potRaw,
      disabled: !canBetOrRaise || potRaw < minBetTo || potRaw > maxBetTo,
    },
    {
      id: 'allIn',
      label: 'All-In',
      amount: maxBetTo,
      disabled: !canBetOrRaise,
    },
  ];

  return {
    canFold,
    canCheck,
    callAmount,
    canBetOrRaise,
    isRaise,
    minBetTo,
    maxBetTo,
    presets,
  };
}
