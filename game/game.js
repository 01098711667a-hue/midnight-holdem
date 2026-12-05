const $ = (id) => document.getElementById(id);
const format = new Intl.NumberFormat("ko-KR");
const number = (value) => format.format(value);
const names = ["나", "루나"];
const suits = ["♠", "♥", "♣", "♦"];
const suitNames = ["스페이드", "하트", "클로버", "다이아몬드"];
const labels = { small: "스몰 블라인드", big: "빅 블라인드", bet: "베팅", raise: "레이즈", call: "콜", check: "체크", fold: "폴드", refund: "반환" };
const rankNames = { 11: "J", 12: "Q", 13: "K", 14: "A" };
const seats = ["player", "opponent"];
let match = new Poker.Match();
let lastHand = null;
let timer;

function span(text, className) {
  const element = document.createElement("span");
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function drawCards(id, cards, count, hidden = false) {
  const group = $(id);
  for (let i = 0; i < count; i++) {
    const card = cards[i];
    const key = hidden ? "back" : String(card?.id ?? "empty");
    if (group.children[i]?.dataset.card === key) continue;
    const tile = document.createElement("div");
    tile.dataset.card = key;
    tile.className = "card";
    if (hidden) {
      tile.classList.add("back");
      tile.append(span("☾"));
      tile.setAttribute("role", "img");
      tile.setAttribute("aria-label", "뒤집힌 카드");
      tile.firstChild.setAttribute("aria-hidden", "true");
    } else if (card) {
      tile.classList.add("reveal");
      if (card.suit % 2) tile.classList.add("red");
      const rank = rankNames[card.rank] ?? card.rank;
      tile.setAttribute("role", "img");
      tile.setAttribute("aria-label", `${suitNames[card.suit]} ${rank}`);
      tile.append(span(rank, "corner"), span(suits[card.suit], "pip"));
      for (const child of tile.children) child.setAttribute("aria-hidden", "true");
    } else {
      tile.classList.add("empty");
      tile.setAttribute("aria-hidden", "true");
      tile.append(span("✧"));
    }
    if (group.children[i]) group.children[i].replaceWith(tile);
    else group.append(tile);
  }
}

function renderSeats() {
  const { stacks, bets, actor, result, button, runout } = match;
  for (const [seat, id] of seats.entries()) {
    $(`${id}-stack`).textContent = `${number(stacks[seat])} 칩`;
    $(`${id}-dealer`).hidden = seat !== button;
    $(`${id}-seat`).classList.toggle("active", actor === seat);
    $(`${id}-seat`).classList.toggle("winner", result?.winner === seat);
    $(`${id}-wager`).textContent = bets[seat] && !result ? `${number(bets[seat])} 베팅` : "";
  }
  drawCards("player-cards", match.holes[0], 2);
  drawCards("opponent-cards", match.holes[1], 2, !(runout || result?.showdown));
}

function renderHistory() {
  $("last-hand").hidden = !lastHand;
  if (lastHand) {
    $("last-hand-title").textContent = `직전 핸드 · ${lastHand.summary}`;
    $("last-hand-detail").textContent = lastHand.detail;
  }
  const rows = match.history.map((entry) => {
    const row = document.createElement("li");
    if (entry.type === "street") {
      row.className = "round";
      row.append(span(Poker.STREETS[entry.street]));
    } else {
      const amount = entry.type === "raise" ? entry.total : entry.amount;
      row.append(span(names[entry.seat]), span(`${labels[entry.type]}${amount ? ` ${number(amount)}` : ""}`));
    }
    return row;
  });
  const history = $("history");
  history.replaceChildren(...rows.reverse());
  history.scrollTop = 0;
}

function renderTable() {
  const { handNumber, bigBlind, street, board, wins, ties, result, pot, committed, stacks } = match;
  $("hand").textContent = `핸드 ${String(handNumber).padStart(2, "0")}`;
  $("blind").textContent = `블라인드 ${number(Math.floor(bigBlind / 2))} / ${number(bigBlind)}`;
  $("pot").textContent = number(result?.pot ?? pot);
  drawCards("board", board, 5);
  Array.from($("streets").children).forEach((item, index) => {
    if (index === street) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  });
  $("player-wins").textContent = wins[0];
  $("opponent-wins").textContent = wins[1];
  const playerTotal = stacks[0] + (result ? 0 : committed[0]);
  const share = Math.round(100 * playerTotal / (Poker.STARTING_STACK * 2));
  $("meter").firstElementChild.style.width = `${share}%`;
  $("meter").setAttribute("aria-valuenow", share);
  const blindNote = handNumber >= 43 ? "최종 블라인드" : `블라인드 인상까지 ${6 - (handNumber - 1) % 6}핸드`;
  $("match-note").textContent = ties ? `${blindNote} · 무승부 ${ties}` : blindNote;
  renderSeats();
  renderHistory();
}

function describeResult(result) {
  const { winner, showdown, ranks, pot } = result;
  const summary = winner === null ? "팟 분할" : winner === 0 ? "내 승리" : "루나 승리";
  const detail = showdown
    ? `나 ${Poker.HANDS[ranks[0][0]]} · 루나 ${Poker.HANDS[ranks[1][0]]}`
    : `${winner === 0 ? "루나가" : "내가"} 폴드했습니다.`;
  return { summary: `${summary} · 팟 ${number(pot)}칩`, detail };
}

function renderActions() {
  const { result, actor, runout, street, board } = match;
  const legal = actor === 0 ? match.legal() : null;
  const slider = $("raise-size");
  $("action-buttons").hidden = Boolean(result);
  $("rematch").hidden = !result;
  $("fold").disabled = !legal?.call;
  $("pass").disabled = !legal;
  $("pass").textContent = legal?.call ? `콜 ${number(legal.call)}` : "체크";
  $("raise").disabled = !legal?.canRaise;
  $("raise").textContent = "레이즈";
  $("bet-controls").hidden = !legal?.canRaise;

  if (legal?.canRaise) {
    slider.min = legal.min;
    slider.max = legal.max;
    slider.value = legal.min;
    $("maximum").textContent = legal.max === legal.ownLimit ? "올인" : "최대";
    updateRaiseLabel();
  }

  let message = "내 차례";
  let hint = legal?.call ? `콜에 ${number(legal.call)}칩이 필요합니다.` : "체크하거나 베팅할 수 있습니다.";
  if (result) {
    message = result.winner === 0 ? "매치 승리" : "루나가 매치에서 이겼습니다";
    const { summary, detail } = describeResult(result);
    hint = `${summary} · ${detail}`;
  } else if (runout) {
    message = "올인 · 카드 공개 중";
    hint = Poker.STREETS[street];
  } else if (actor === 1) {
    message = "루나의 차례";
    hint = "루나가 다음 액션을 고르고 있습니다.";
  } else if (board.length) {
    const rank = Poker.rankHand([...match.holes[0], ...board])[0];
    hint += ` 내 패 · ${Poker.HANDS[rank]}`;
  }
  $("message").textContent = message;
  $("hint").textContent = hint;
}

function updateRaiseLabel() {
  const legal = match.actor === 0 ? match.legal() : null;
  if (!legal?.canRaise) return;
  const value = Number($("raise-size").value);
  const action = value === legal.ownLimit ? "올인" : legal.opening ? "베팅" : "레이즈";
  $("raise").textContent = `${action} ${number(value)}`;
  $("raise-size").setAttribute("aria-valuetext", `${number(value)}칩`);
}

function setRaise(preset) {
  const legal = match.actor === 0 ? match.legal() : null;
  if (!legal?.canRaise) return;
  const half = match.bets[0] + legal.call + Math.round((match.pot + legal.call) / 2);
  $("raise-size").value = preset === "half" ? Math.max(legal.min, Math.min(legal.max, half)) : legal[preset];
  updateRaiseLabel();
}

function refresh() {
  clearTimeout(timer);
  if (match.result && !match.finished) {
    lastHand = describeResult(match.result);
    match.deal();
  }
  renderTable();
  renderActions();
  if (match.actor === 1) {
    timer = setTimeout(() => {
      const action = Poker.chooseAI(match.aiView());
      match.act(action.type, action.total);
      refresh();
    }, 480 + Math.random() * 360);
  } else if (match.runout) {
    timer = setTimeout(() => {
      match.advanceRunout();
      refresh();
    }, 560);
  }
}

function playerAct(type) {
  if (match.actor === 0 && match.act(type, Number($("raise-size").value))) refresh();
}

function newMatch() {
  match = new Poker.Match();
  lastHand = null;
  $("reset-dialog").returnValue = "";
  refresh();
}

$("fold").addEventListener("click", () => playerAct("fold"));
$("pass").addEventListener("click", () => playerAct("pass"));
$("raise").addEventListener("click", () => playerAct("raise"));
$("raise-size").addEventListener("input", updateRaiseLabel);
$("minimum").addEventListener("click", () => setRaise("min"));
$("half").addEventListener("click", () => setRaise("half"));
$("maximum").addEventListener("click", () => setRaise("max"));
$("rematch").addEventListener("click", newMatch);
$("help").addEventListener("click", () => $("help-dialog").showModal());
$("reset").addEventListener("click", () => $("reset-dialog").showModal());
$("reset-dialog").addEventListener("close", () => {
  if ($("reset-dialog").returnValue === "reset") newMatch();
});

refresh();
