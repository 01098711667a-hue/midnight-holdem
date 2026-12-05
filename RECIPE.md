# Recipe

How this game was made. A deploy fills the recipe field with this file when it has changed since your last deploy, so update it when your prompts change.

## Tools and models

- 도구는 Codex 데스크톱과 Git을 사용했습니다. Chromium에서 플레이 화면을 확인하고 FFmpeg로 플레이 영상을 인코딩했습니다.
- 모델은 GPT-6을 사용했습니다.

## Prompts

Write the prompts you used, in order. Add a line each time you change the game.

1. Start from the Star Catcher starter template.
2. 스타터를 받아 AI 상대와 하는 싱글 텍사스 홀덤을 만들고 시작 칩, 베팅 금액, 밸런스를 정해 달라는 요청.
3. 작업을 새 공개 GitHub 저장소에 커밋하고, Midnight Hold’em 이름에 맞춰 게임 분위기를 꾸며 달라는 요청.
4. README와 RECIPE를 채우고, `video/`에 16:9 커버와 약 10초 분량의 5MB 이하 플레이 영상을 넣어 달라는 요청.
5. 매치를 다시 시작하는 대신, 다음 핸드 버튼을 없애고 현재 핸드가 끝나는 즉시 다음 핸드를 시작해 달라는 요청.

## 구현

- 스타터의 정적 웹 게임 구조를 유지하며, 카드 셔플부터 블라인드, 레이즈, 올인, 쇼다운까지 JavaScript로 구현했습니다.
- 루나는 자기 카드와 커뮤니티 카드만 사용합니다. 보이지 않는 카드에서 가상의 상대 패와 남은 보드를 여러 번 뽑아 승률을 추정합니다.
- 남색 펠트, 금색 UI, 초승달 카드 뒷면으로 Midnight 테마를 구성했습니다. 커버와 데모 영상은 실제 게임을 플레이한 화면에서 만들었습니다.
