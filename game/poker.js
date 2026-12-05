const Poker = (() => {
  const STARTING_STACK = 2000;
  const BLINDS = [20, 30, 40, 60, 100, 160, 240, 400];
  const STREETS = ["프리플롭", "플롭", "턴", "리버"];
  const HANDS = ["하이 카드", "원 페어", "투 페어", "트리플", "스트레이트", "플러시", "풀 하우스", "포카드", "스트레이트 플러시"];
  const DECK = Array.from({ length: 52 }, (_, id) => ({ id, rank: 2 + id % 13, suit: Math.floor(id / 13) }));

  function straight(ranks) {
    const values = new Set(ranks);
    if (values.has(14)) values.add(1);
    for (let high = 14; high >= 5; high--) {
      if ([0, 1, 2, 3, 4].every((offset) => values.has(high - offset))) return high;
    }
    return 0;
  }

  function rankHand(cards) {
    const suits = [[], [], [], []];
    const counts = Array(15).fill(0);
    for (const { rank, suit } of cards) {
      counts[rank]++;
      suits[suit].push(rank);
    }
    const ranks = [];
    for (let rank = 14; rank >= 2; rank--) if (counts[rank]) ranks.push(rank);
    const flush = suits.find((suit) => suit.length >= 5);
    const straightFlush = flush && straight(flush);
    if (straightFlush) return [8, straightFlush];
    const quads = ranks.find((rank) => counts[rank] === 4);
    if (quads) return [7, quads, ranks.find((rank) => rank !== quads)];
    const trips = ranks.find((rank) => counts[rank] === 3);
    const pairs = ranks.filter((rank) => counts[rank] >= 2 && rank !== trips);
    if (trips && pairs.length) return [6, trips, pairs[0]];
    if (flush) return [5, ...flush.sort((a, b) => b - a).slice(0, 5)];
    const sequence = straight(ranks);
    if (sequence) return [4, sequence];
    if (trips) return [3, trips, ...ranks.filter((rank) => rank !== trips).slice(0, 2)];
    if (pairs.length >= 2) return [2, ...pairs.slice(0, 2), ranks.find((rank) => !pairs.slice(0, 2).includes(rank))];
    if (pairs.length) return [1, pairs[0], ...ranks.filter((rank) => rank !== pairs[0]).slice(0, 3)];
    return [0, ...ranks.slice(0, 5)];
  }

  function compare(left, right) {
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
      const difference = (left[i] ?? 0) - (right[i] ?? 0);
      if (difference) return Math.sign(difference);
    }
    return 0;
  }

  function swapWithRandom(cards, index, random) {
    const other = index + Math.floor(random() * (cards.length - index));
    [cards[index], cards[other]] = [cards[other], cards[index]];
  }

  class Match {
    constructor(random = Math.random) {
      this.random = random;
      this.stacks = [STARTING_STACK, STARTING_STACK];
      this.button = 1 - Math.floor(random() * 2);
      this.handNumber = 0;
      this.wins = [0, 0];
      this.ties = 0;
      this.result = null;
      this.deal();
    }

    get finished() {
      return Boolean(this.result && this.stacks.includes(0));
    }

    deal() {
      if (this.handNumber && (!this.result || this.finished)) return false;
      this.handNumber++;
      this.button = 1 - this.button;
      this.bigBlind = BLINDS[Math.min(BLINDS.length - 1, Math.floor((this.handNumber - 1) / 6))];
      this.street = 0;
      this.actor = this.button;
      this.runout = false;
      this.board = [];
      this.holes = [[], []];
      this.bets = [0, 0];
      this.committed = [0, 0];
      this.pot = 0;
      this.minRaise = this.bigBlind;
      this.result = null;
      this.history = [];
      this.pending = new Set([0, 1]);
      this.deck = [...DECK];
      for (let i = 0; i < this.deck.length - 1; i++) swapWithRandom(this.deck, i, this.random);
      for (let i = 0; i < 2; i++) {
        this.holes[this.button].push(this.deck.pop());
        this.holes[1 - this.button].push(this.deck.pop());
      }
      this.pay(this.button, Math.floor(this.bigBlind / 2), "small");
      this.pay(1 - this.button, this.bigBlind, "big");
      this.resolveTurn();
      return true;
    }

    pay(seat, requested, type) {
      const amount = Math.min(this.stacks[seat], requested);
      this.stacks[seat] -= amount;
      this.bets[seat] += amount;
      this.committed[seat] += amount;
      this.pot += amount;
      this.history.push({ type, seat, amount, total: this.bets[seat] });
    }

    legal() {
      if (this.actor === null || this.result || this.runout) return null;
      const seat = this.actor;
      const other = 1 - seat;
      const high = Math.max(...this.bets);
      const max = Math.min(this.bets[seat] + this.stacks[seat], this.bets[other] + this.stacks[other]);
      const min = high ? high + this.minRaise : this.bigBlind;
      return {
        call: Math.min(this.stacks[seat], high - this.bets[seat]),
        min: Math.min(min, max),
        max,
        canRaise: this.stacks[other] > 0 && max > high,
        opening: high === 0,
        ownLimit: this.bets[seat] + this.stacks[seat],
      };
    }

    act(type, total) {
      const legal = this.legal();
      if (!legal) return false;
      const seat = this.actor;
      const other = 1 - seat;
      const high = Math.max(...this.bets);
      if (type === "fold" && legal.call) {
        this.history.push({ type, seat });
        this.settle(other, false);
        return true;
      }
      if (type === "raise" && legal.canRaise && Number.isInteger(total) && total >= legal.min && total <= legal.max) {
        this.pay(seat, total - this.bets[seat], legal.opening ? "bet" : "raise");
        this.minRaise = Math.max(this.minRaise, total - high);
        this.pending = new Set([other]);
      } else if (type === "pass") {
        if (legal.call) this.pay(seat, legal.call, "call");
        else this.history.push({ type: "check", seat });
        this.pending.delete(seat);
      } else {
        return false;
      }
      this.actor = other;
      this.resolveTurn();
      return true;
    }

    resolveTurn() {
      if (this.stacks.includes(0)) {
        const owing = this.bets[0] < this.bets[1] ? 0 : 1;
        if (this.bets[0] !== this.bets[1] && this.stacks[owing] > 0) {
          this.actor = owing;
          return;
        }
        this.refundUncalled();
        this.actor = null;
        this.runout = true;
        if (this.street === 3) this.showdown();
        return;
      }
      if (this.pending.size) return;
      if (this.street === 3) {
        this.showdown();
      } else {
        this.reveal();
        this.actor = 1 - this.button;
        this.pending = new Set([0, 1]);
      }
    }

    refundUncalled() {
      const amount = Math.abs(this.bets[0] - this.bets[1]);
      if (!amount) return;
      const seat = this.bets[0] > this.bets[1] ? 0 : 1;
      this.bets[seat] -= amount;
      this.committed[seat] -= amount;
      this.stacks[seat] += amount;
      this.pot -= amount;
      this.history.push({ type: "refund", seat, amount });
    }

    reveal() {
      this.street++;
      this.bets = [0, 0];
      this.minRaise = this.bigBlind;
      this.deck.pop();
      const count = this.street === 1 ? 3 : 1;
      for (let i = 0; i < count; i++) this.board.push(this.deck.pop());
      this.history.push({ type: "street", street: this.street });
    }

    advanceRunout() {
      if (!this.runout) return false;
      if (this.street === 3) this.showdown();
      else this.reveal();
      return true;
    }

    showdown() {
      const ranks = this.holes.map((hole) => rankHand([...hole, ...this.board]));
      const outcome = compare(...ranks);
      this.settle(outcome === 0 ? null : outcome === 1 ? 0 : 1, true, ranks);
    }

    settle(winner, showdown, ranks = []) {
      this.refundUncalled();
      const pot = this.pot;
      if (winner === null) {
        this.stacks[0] += pot / 2;
        this.stacks[1] += pot / 2;
        this.ties++;
      } else {
        this.stacks[winner] += pot;
        this.wins[winner]++;
      }
      this.result = { winner, showdown, ranks, pot };
      this.pot = 0;
      this.actor = null;
      this.runout = false;
    }

    aiView() {
      const legal = this.legal();
      if (this.actor !== 1 || !legal) return null;
      return {
        hole: this.holes[1], board: this.board, pot: this.pot, street: this.street,
        bet: this.bets[1], bigBlind: this.bigBlind, inPosition: this.button === 1, legal,
      };
    }
  }

  function equity(hole, board, random) {
    const known = new Set([...hole, ...board].map((card) => card.id));
    const unseen = DECK.filter((card) => !known.has(card.id));
    const draws = 7 - board.length;
    const riverRank = board.length === 5 ? rankHand([...hole, ...board]) : null;
    const trials = 144;
    let score = 0;
    for (let i = 0; i < trials; i++) {
      for (let j = 0; j < draws; j++) swapWithRandom(unseen, j, random);
      const community = [...board, ...unseen.slice(2, draws)];
      const outcome = compare(riverRank ?? rankHand([...hole, ...community]), rankHand([unseen[0], unseen[1], ...community]));
      score += (outcome + 1) / 2;
    }
    return score / trials;
  }

  function chooseAI(view, random = Math.random) {
    const { hole, board, pot, bet, bigBlind, street, inPosition, legal } = view;
    const chance = equity(hole, board, random);
    const variance = (random() - 0.5) * 0.12;
    const strength = chance + variance + (inPosition ? 0.025 : 0);
    const draw = random();
    const odds = legal.call / (pot + legal.call);
    const pressure = legal.call / (legal.ownLimit - bet);
    const callThreshold = Math.max(street ? 0.35 : 0.39, odds + 0.055) + pressure * 0.18;
    const valueRaise = strength > (legal.call ? 0.69 + pressure * 0.23 : 0.59);
    const bluff = strength < 0.49 && draw < (legal.call ? 0.035 : 0.11) && pressure < 0.2;
    if (legal.canRaise && (valueRaise || bluff)) {
      const fraction = bluff ? 0.48 : 0.42 + draw * 0.32;
      const desired = street === 0 && legal.max <= 4 * bigBlind + legal.min
        ? legal.min
        : bet + legal.call + Math.round((pot + legal.call) * fraction);
      return { type: "raise", total: Math.max(legal.min, Math.min(legal.max, desired)) };
    }
    return { type: legal.call && strength < callThreshold ? "fold" : "pass" };
  }

  return { Match, DECK, HANDS, STREETS, STARTING_STACK, compare, rankHand, chooseAI };
})();

if (typeof module !== "undefined") module.exports = Poker;
